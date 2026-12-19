import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { api, ApiError, Meal, MEAL_ICON, MEAL_LABEL, MEALS, Profile } from '../api';
import { colors, styles } from '../styles';

const MIN_PASSWORD = 6;

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

const prettyPhone = (phone: string): string =>
  /^\d{10}$/.test(phone) ? `+91 ${phone.slice(0, 5)} ${phone.slice(5)}` : phone;

export function ProfileScreen({ onError, onLogout }: { onError: (e: unknown) => void; onLogout: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProfile(await api.profile());
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
    >
      <View style={[styles.card, { alignItems: 'stretch', gap: 10 }]}>
        {profile ? (
          <>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(profile.name) || '🙂'}</Text>
            </View>
            <Text style={styles.profileName}>{profile.name}</Text>
            <View style={styles.infoRow}>
              <Text style={styles.muted}>Phone</Text>
              <Text style={styles.body}>{prettyPhone(profile.phone)}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.muted}>Member since</Text>
              <Text style={styles.body}>
                {new Date(profile.memberSince).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </Text>
            </View>
            <Text style={styles.muted}>To change your name or phone number, please ask the kitchen.</Text>
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>

      {profile && (
        <MyMeals
          meals={profile.meals}
          onSaved={(meals) => setProfile((p) => (p ? { ...p, meals } : p))}
          onError={onError}
        />
      )}

      <ChangePassword onError={onError} />

      <Pressable style={styles.logoutButton} onPress={onLogout}>
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
    </ScrollView>
  );
}

function ChangePassword({ onError }: { onError: (e: unknown) => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const problem =
    next.length > 0 && next.length < MIN_PASSWORD
      ? `The new password needs at least ${MIN_PASSWORD} characters.`
      : confirm.length > 0 && confirm !== next
        ? 'The two new passwords do not match.'
        : null;
  const ready = current.length > 0 && next.length >= MIN_PASSWORD && confirm === next && !busy;

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setMessage({ ok: true, text: 'Password changed. Use the new one next time you log in.' });
    } catch (e) {
      // A wrong current password is answered here, not by logging the customer out.
      if (e instanceof ApiError && e.status === 401 && /current password/i.test(e.message)) setMessage({ ok: false, text: 'Your current password is wrong.' });
      else onError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { gap: 10 }]}>
      <Text style={styles.cardTitle}>Change password</Text>
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.muted}
        placeholder="Current password"
        secureTextEntry
        value={current}
        onChangeText={setCurrent}
      />
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.muted}
        placeholder={`New password (at least ${MIN_PASSWORD} characters)`}
        secureTextEntry
        value={next}
        onChangeText={setNext}
      />
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.muted}
        placeholder="New password again"
        secureTextEntry
        value={confirm}
        onChangeText={setConfirm}
      />
      {problem && <Text style={styles.error}>{problem}</Text>}
      {message && <Text style={message.ok ? styles.ok : styles.error}>{message.text}</Text>}
      <Pressable style={[styles.button, !ready && { opacity: 0.5 }]} disabled={!ready} onPress={save}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Change password</Text>}
      </Pressable>
    </View>
  );
}

function MyMeals({
  meals,
  onSaved,
  onError,
}: {
  meals: Meal[];
  onSaved: (meals: Meal[]) => void;
  onError: (e: unknown) => void;
}) {
  const [busy, setBusy] = useState(false);

  const save = async (next: Meal[]) => {
    setBusy(true);
    try {
      onSaved((await api.setMeals(next)).meals);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (meal: Meal) => {
    if (meals.includes(meal)) {
      const next = meals.filter((m) => m !== meal);
      Alert.alert(
        `Stop ${MEAL_LABEL[meal].toLowerCase()}?`,
        `You won't see ${MEAL_LABEL[meal].toLowerCase()} menus any more. Your answers for days still open for voting will be removed.`,
        [
          { text: 'Keep it', style: 'cancel' },
          { text: 'Stop', style: 'destructive', onPress: () => void save(next) },
        ],
      );
    } else {
      void save(MEALS.filter((m) => m === meal || meals.includes(m)));
    }
  };

  return (
    <View style={[styles.card, { gap: 10 }]}>
      <Text style={styles.cardTitle}>My meals</Text>
      <Text style={styles.muted}>Only these meals appear on your Menu tab. You still say yes or no each day.</Text>
      <View style={styles.row}>
        {MEALS.map((m) => {
          const on = meals.includes(m);
          const last = on && meals.length === 1;
          return (
            <Pressable
              key={m}
              style={[styles.mealToggle, on && styles.mealToggleOn]}
              disabled={busy || last}
              onPress={() => toggle(m)}
              accessibilityRole="switch"
              accessibilityState={{ checked: on, disabled: busy || last }}
            >
              <Text style={[styles.mealToggleIcon, on && { opacity: 1 }]}>{MEAL_ICON[m]}</Text>
              <Text style={[styles.mealToggleText, on && styles.mealToggleTextOn]}>{MEAL_LABEL[m]}</Text>
              <Text style={styles.muted}>{on ? 'On' : 'Off'}</Text>
            </Pressable>
          );
        })}
      </View>
      {meals.length === 1 && <Text style={styles.muted}>You need at least one meal.</Text>}
    </View>
  );
}
