import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ApiError, loadToken, saveToken } from './src/api';
import { setUpReminders, stopReminders } from './src/notifications';
import { BillsScreen } from './src/screens/BillsScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { MenuScreen } from './src/screens/MenuScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RemindersScreen } from './src/screens/RemindersScreen';
import { colors, styles } from './src/styles';

const TABS = ['Menu', 'Reminders', 'Bills', 'Profile'] as const;
type Tab = (typeof TABS)[number];
const TAB_ICON: Record<Tab, string> = { Menu: '🍛', Reminders: '🔔', Bills: '🧾', Profile: '👤' };

export default function App() {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [tab, setTab] = useState<Tab>('Menu');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadToken().then((token) => {
      setLoggedIn(token !== null);
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (loggedIn) void setUpReminders();
  }, [loggedIn]);

  const logout = useCallback(async () => {
    await stopReminders();
    await saveToken(null);
    setTab('Menu');
    setLoggedIn(false);
  }, []);

  const onError = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) {
        void logout();
        return;
      }
      setError(e instanceof Error ? e.message : String(e));
      setTimeout(() => setError(null), 4000);
    },
    [logout],
  );

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.screen, loggedIn && { backgroundColor: colors.headerFrom }]}
      >
        <StatusBar style={loggedIn ? 'light' : 'dark'} />
        {!loggedIn ? (
          <LoginScreen onLoggedIn={() => setLoggedIn(true)} />
        ) : (
          <>
            <View style={styles.header}>
              <View>
                <Text style={styles.brand}>👩‍🍳 PARVATHI'S KITCHEN</Text>
                <Text style={styles.headerTitle}>{tab}</Text>
              </View>
            </View>
            {error && (
              <View style={styles.banner}>
                <Text style={styles.error}>{error}</Text>
              </View>
            )}
            <View style={styles.screen}>
              {tab === 'Menu' && <MenuScreen onError={onError} />}
              {tab === 'Reminders' && <RemindersScreen onError={onError} />}
              {tab === 'Bills' && <BillsScreen onError={onError} />}
              {tab === 'Profile' && <ProfileScreen onError={onError} onLogout={logout} />}
            </View>
            <SafeAreaView edges={['bottom']} style={styles.tabs}>
              {TABS.map((t) => (
                <Pressable key={t} style={styles.tab} onPress={() => setTab(t)}>
                  <Text style={[styles.tabIcon, t === tab && styles.tabIconActive]}>{TAB_ICON[t]}</Text>
                  <Text style={[styles.tabText, t === tab && styles.tabTextActive]}>{t}</Text>
                </Pressable>
              ))}
            </SafeAreaView>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
