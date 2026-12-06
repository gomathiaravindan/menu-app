import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, Text, View } from 'react-native';
import { api, Bill, prettyMonth, rupees } from '../api';
import { styles } from '../styles';

export function BillsScreen({ onError }: { onError: (e: unknown) => void }) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setBills(await api.bills());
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
    <FlatList
      data={bills}
      keyExtractor={(b) => b.month}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={<Text style={styles.muted}>Your bill for each month appears on its last day at 6 PM.</Text>}
      ListEmptyComponent={<Text style={styles.muted}>No bills yet.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{prettyMonth(item.month)}</Text>
          <Text style={styles.big}>{rupees(item.amount)}</Text>
          <Text style={styles.muted}>{item.meals} meals</Text>
        </View>
      )}
    />
  );
}
