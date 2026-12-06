import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text } from 'react-native';
import { api, Reminder } from '../api';
import { styles } from '../styles';

export function RemindersScreen({ onError }: { onError: (e: unknown) => void }) {
  const [items, setItems] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setItems(await api.reminders());
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (r: Reminder) => {
    if (r.read) return;
    setItems((list) => list.map((x) => (x.id === r.id ? { ...x, read: true } : x)));
    await api.markRead(r.id).catch(onError);
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(r) => r.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListEmptyComponent={<Text style={styles.muted}>No reminders yet.</Text>}
      renderItem={({ item }) => (
        <Pressable style={[styles.card, item.read && styles.cardRead]} onPress={() => open(item)}>
          <Text style={styles.cardTitle}>{item.title}</Text>
          <Text style={styles.body}>{item.body}</Text>
          <Text style={styles.muted}>{new Date(item.createdAt).toLocaleString('en-IN')}</Text>
        </Pressable>
      )}
    />
  );
}
