import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { api, Bill, BillDetails, currentMonthIST, MEAL_ICON, MEAL_LABEL, prettyDate, prettyMonth, rupees } from '../api';
import { styles } from '../styles';

const monthName = (month: string): string =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long' });

const thanks = (month: string): string =>
  `Thank you for eating with us in ${monthName(month)}! We hope you enjoyed every meal, and we look forward to cooking for you next month.`;

export function BillsScreen({ onError }: { onError: (e: unknown) => void }) {
  const [bills, setBills] = useState<Bill[]>([]);
  const [running, setRunning] = useState<BillDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const month = currentMonthIST();
  const currentIsFinal = bills.some((b) => b.month === month);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, soFar] = await Promise.all([api.bills(), api.billDetails(currentMonthIST())]);
      setBills(list);
      setRunning(soFar);
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  if (open) {
    return (
      <BillDetailsView
        month={open}
        final={bills.some((b) => b.month === open)}
        onBack={() => setOpen(null)}
        onError={onError}
      />
    );
  }

  return (
    <FlatList
      data={bills}
      keyExtractor={(b) => b.month}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={
        <View style={styles.list0}>
          {running && !currentIsFinal && (
            <Pressable style={styles.card} onPress={() => setOpen(month)}>
              <Text style={styles.cardTitle}>{monthName(month)} so far</Text>
              <Text style={styles.big}>{rupees(running.amount)}</Text>
              <Text style={styles.muted}>
                {running.meals} meals · updated every day · tap for details
              </Text>
              <Text style={styles.muted}>Your final bill and summary arrive on the last day of the month at 6 PM.</Text>
            </Pressable>
          )}
          {bills.length > 0 && <Text style={styles.sectionTitle}>Monthly bills</Text>}
        </View>
      }
      ListEmptyComponent={running ? undefined : <Text style={styles.muted}>No bills yet.</Text>}
      renderItem={({ item }) => (
        <Pressable style={styles.card} onPress={() => setOpen(item.month)}>
          <Text style={styles.cardTitle}>{prettyMonth(item.month)}</Text>
          <Text style={styles.big}>{rupees(item.amount)}</Text>
          <Text style={styles.muted}>{item.meals} meals · tap for details</Text>
          <Text style={styles.thanks}>{thanks(item.month)}</Text>
        </Pressable>
      )}
    />
  );
}

function BillDetailsView(props: { month: string; final: boolean; onBack: () => void; onError: (e: unknown) => void }) {
  const { month, final, onBack, onError } = props;
  const [details, setDetails] = useState<BillDetails | null>(null);

  useEffect(() => {
    api.billDetails(month).then(setDetails).catch(onError);
  }, [month, onError]);

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <Pressable onPress={onBack}>
        <Text style={styles.link}>‹ All bills</Text>
      </Pressable>
      <View style={[styles.card, final && styles.summaryCard]}>
        <Text style={styles.cardTitle}>
          {final ? `${prettyMonth(month)} · final bill` : `${prettyMonth(month)} · so far`}
        </Text>
        {details ? (
          <>
            <Text style={styles.big}>{rupees(details.amount)}</Text>
            <Text style={styles.muted}>
              {details.meals} meals on {details.days.length} days
            </Text>
            {final ? (
              <Text style={styles.thanks}>🙏 {thanks(month)}</Text>
            ) : (
              <Text style={styles.muted}>This grows each day you eat. It becomes final on the last day at 6 PM.</Text>
            )}
          </>
        ) : (
          <Text style={styles.muted}>Loading…</Text>
        )}
      </View>
      {details && details.days.length === 0 && <Text style={styles.muted}>No meals yet this month.</Text>}
      {details?.days.map((day) => (
        <View key={day.date} style={styles.card}>
          <View style={styles.mealHeader}>
            <Text style={styles.cardTitle}>{prettyDate(day.date)}</Text>
            <Text style={styles.cardTitle}>{rupees(day.total)}</Text>
          </View>
          {day.meals.map((m) => (
            <View key={m.meal}>
              <View style={styles.mealHeader}>
                <Text style={styles.body}>
                  {MEAL_ICON[m.meal]} {MEAL_LABEL[m.meal]}
                </Text>
                <Text style={styles.body}>{rupees(m.price)}</Text>
              </View>
              {m.lines.map((l, i) => (
                <View key={i} style={[styles.mealHeader, styles.subLine]}>
                  <Text style={styles.muted}>
                    {l.name}
                    {l.count !== null ? ` · ${l.count} × ${rupees(l.unitPrice)}` : ''}
                  </Text>
                  <Text style={styles.muted}>{rupees(l.amount)}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
