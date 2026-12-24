import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api, MyDay, MyMeal } from './api';

/** Older versions used 'daily-vote-reminder' and weekly 'vote-reminder-<weekday>' ids; all start with these. */
const OLD_DAILY_ID = 'daily-vote-reminder';
const REMINDER_PREFIX = 'vote-reminder-';
const DINNER_PREFIX = 'dinner-reminder-';
/** The on-phone reminder goes off at 9 PM the evening before a meal day (breakfast and lunch). */
const REMINDER_HOUR = 21;
/** Dinner is answered on its own day until 6 PM, so its reminder goes off at 5:30 PM. */
const DINNER_HOUR = 17;
const DINNER_MINUTE = 30;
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

const answered = (m: MyMeal): boolean =>
  m.myVote === false || (m.myVote === true && m.items.every((i) => !i.countEnabled || m.myCounts[i.id] !== undefined));

/**
 * True when the 9 PM reminder is not needed: the day's breakfast and lunch are posted and answered,
 * or only dinner is posted for this customer (dinner has its own 5:30 PM reminder).
 */
const eveningDone = (day: MyDay | undefined): boolean => {
  if (day === undefined || day.meals.length === 0) return false;
  return day.meals.filter((m) => m.menu.meal !== 'dinner').every(answered);
};

let syncing: Promise<void> = Promise.resolve();

/**
 * Plans the on-phone reminders: 9 PM the evening before for breakfast and lunch (skipped before weekends
 * and when those are posted and answered), and 5:30 PM on the day for each posted, unanswered dinner.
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
    if (n.identifier === OLD_DAILY_ID || n.identifier.startsWith(REMINDER_PREFIX) || n.identifier.startsWith(DINNER_PREFIX)) {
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
    if (eveningDone(days.find((d) => d.date === date))) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${REMINDER_PREFIX}${date}`,
      content: {
        title: 'Are you eating tomorrow?',
        body: "Mark yes or no for tomorrow's breakfast and lunch before 10 PM.",
        data: { date },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: evening, channelId: CHANNEL_ID },
    });
  }

  // 5:30 PM on the day for each posted dinner the customer has not answered yet.
  for (const day of days) {
    const dinner = day.meals.find((m) => m.menu.meal === 'dinner');
    if (!dinner || answered(dinner)) continue;
    const [y, mo, d] = day.date.split('-').map(Number);
    const when = new Date(y, mo - 1, d, DINNER_HOUR, DINNER_MINUTE, 0);
    if (when <= now) continue;
    await Notifications.scheduleNotificationAsync({
      identifier: `${DINNER_PREFIX}${day.date}`,
      content: {
        title: 'Eating dinner tonight?',
        body: `Dinner: ${dinner.menu.items}. Mark yes or no before 6 PM.`,
        data: { date: day.date },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL_ID },
    });
  }
}
