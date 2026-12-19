import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api, MyDay } from './api';

/** Older versions used 'daily-vote-reminder' and weekly 'vote-reminder-<weekday>' ids; all start with these. */
const OLD_DAILY_ID = 'daily-vote-reminder';
const REMINDER_PREFIX = 'vote-reminder-';
/** The on-phone reminder goes off at 9 PM the evening before a meal day. */
const REMINDER_HOUR = 21;
const CHANNEL_ID = 'default';
/** How many evenings ahead to plan. Re-planned every time the menu loads or the customer votes. */
const EVENINGS_AHEAD = 7;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Asks for permission (the 9 PM reminders themselves are planned by syncVoteReminders),
 * and registers for server pushes (final bill, menu reminders) when an EAS project id is configured.
 */
export async function setUpReminders(): Promise<void> {
  // Reminders are a nice-to-have: a failure in the phone's notification system must never
  // reach the customer as an error, so every native step is guarded.
  try {
    if (!Device.isDevice) return;
    if (Platform.OS === 'android') await createAndroidChannel();
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;
  } catch (e) {
    console.warn('Reminders are off on this phone:', e);
    return;
  }
  // The menu may have loaded before permission was granted; plan the evening reminders now too.
  await api.menus().then(syncVoteReminders).catch(() => undefined);

  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  const projectId = extra?.eas?.projectId;
  if (!projectId) return;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.setPushToken(data);
  } catch {
    // Push is optional: in-app reminders and the on-phone evening reminder still work.
  }
}

/** Android needs a channel before it shows notifications; every field is set so nothing native gets a null. */
async function createAndroidChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Reminders',
    description: 'Meal and bill reminders from the kitchen',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#D35F13',
    showBadge: false,
  });
}

export async function stopReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
  await api.setPushToken(null).catch(() => undefined);
}

const localDate = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** True when the customer has answered every posted meal of that day. */
const allAnswered = (day: MyDay | undefined): boolean =>
  day !== undefined && day.meals.length > 0 && day.meals.every(
    (m) => m.myVote === false || (m.myVote === true && m.items.every((i) => !i.countEnabled || m.myCounts[i.id] !== undefined)),
  );

let syncing: Promise<void> = Promise.resolve();

/**
 * Plans the on-phone 9 PM reminders for the coming evenings. An evening is skipped when the next day
 * is a weekend, or when its meals are posted and the customer has already said yes or no to every one.
 * Call it whenever the menu loads and after every vote; calls run one after another.
 */
export function syncVoteReminders(days: MyDay[]): Promise<void> {
  syncing = syncing
    .then(() => plan(days))
    .catch((e) => console.warn('Could not plan the evening reminders:', e));
  return syncing;
}

async function plan(days: MyDay[]): Promise<void> {
  if (!Device.isDevice) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.identifier === OLD_DAILY_ID || n.identifier.startsWith(REMINDER_PREFIX)) {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }

  const now = new Date();
  for (let i = 0; i < EVENINGS_AHEAD; i++) {
    const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, REMINDER_HOUR, 0, 0);
    if (evening <= now) continue;
    const mealDay = new Date(evening.getFullYear(), evening.getMonth(), evening.getDate() + 1);
    if (mealDay.getDay() === 0 || mealDay.getDay() === 6) continue;
    const date = localDate(mealDay);
    if (allAnswered(days.find((d) => d.date === date))) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${REMINDER_PREFIX}${date}`,
      content: {
        title: 'Are you eating tomorrow?',
        body: "Mark yes or no for tomorrow's meals before 10 PM.",
        data: { date },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: evening, channelId: CHANNEL_ID },
    });
  }
}
