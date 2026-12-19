import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { api, saveToken } from '../api';
import { colors, styles } from '../styles';

export function LoginScreen({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await api.login(phone.trim(), password);
      await saveToken(result.accessToken);
      onLoggedIn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, styles.center]}>
      <Text style={styles.hero}>👩‍🍳</Text>
      <Text style={[styles.title, { textAlign: 'center' }]}>Parvathi's Kitchen</Text>
      <Text style={[styles.muted, { textAlign: 'center', marginBottom: 12 }]}>
        Home-cooked meals, every weekday. Log in with the phone number you gave the kitchen.
      </Text>
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.muted}
        placeholder="Phone number"
        keyboardType="number-pad"
        value={phone}
        onChangeText={setPhone}
      />
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.muted}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={styles.button} onPress={submit} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log in</Text>}
      </Pressable>
    </View>
  );
}
