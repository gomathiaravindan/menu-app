import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import {
  api,
  chargedByCount,
  Counts,
  GROUPS,
  groupLabel,
  MEAL_ICON,
  MEAL_LABEL,
  mealTotal,
  MenuItem,
  missingCounts,
  MyDay,
  MyMeal,
  prettyDate,
  rupees,
} from '../api';
import { syncVoteReminders } from '../notifications';
import { mealColor, styles } from '../styles';

const MAX_COUNT = 50;

export function MenuScreen({ onError }: { onError: (e: unknown) => void }) {
  const [days, setDays] = useState<MyDay[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const loaded = await api.menus();
      setDays(loaded);
      void syncVoteReminders(loaded);
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const vote = async (meal: MyMeal, yes: boolean, counts: Counts) => {
    try {
      const updated = await api.vote(meal.menu.id, yes, counts);
      setDays((list) => {
        const next = list.map((d) => ({
          ...d,
          meals: d.meals.map((m) =>
            m.menu.id === updated.menu.id ? { ...m, myVote: updated.myVote, myCounts: updated.myCounts } : m,
          ),
        }));
        void syncVoteReminders(next);
        return next;
      });
    } catch (e) {
      onError(e);
    }
  };

  return (
    <FlatList
      data={days}
      keyExtractor={(d) => d.date}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListEmptyComponent={<Text style={styles.muted}>No menu posted yet. Pull down to refresh.</Text>}
      renderItem={({ item: day }) => (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{prettyDate(day.date)}</Text>
          {day.meals.map((m) => (
            <MealCard key={m.menu.id} meal={m} open={m.votingOpen ?? day.votingOpen} onVote={vote} />
          ))}
          <Text style={styles.muted}>
            {!day.votingOpen
              ? 'Answers for this day have closed.'
              : 'Breakfast and lunch can be answered until 10 PM the night before; dinner until 6 PM on the day.'}
          </Text>
        </View>
      )}
    />
  );
}

function MealCard({
  meal,
  open,
  onVote,
}: {
  meal: MyMeal;
  open: boolean;
  onVote: (meal: MyMeal, yes: boolean, counts: Counts) => Promise<void>;
}) {
  // Counts start blank (or at what the customer saved) so nobody orders by accident.
  const savedKey = JSON.stringify(meal.myCounts);
  const [counts, setCounts] = useState<Counts>(meal.myCounts);
  useEffect(() => setCounts(meal.myCounts), [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const counted = meal.items.some((i) => i.countEnabled);
  const missing = missingCounts(meal.items, counts);
  const changed = JSON.stringify(counts) !== savedKey;
  const total = mealTotal(meal.items, counts, meal.menu.price);
  const hasPerPiece = meal.items.some((i) => chargedByCount(i.pricing));

  const pick = (item: MenuItem, wants: boolean) => setCounts((c) => ({ ...c, [item.id]: wants ? 1 : 0 }));

  const step = (item: MenuItem, by: number) =>
    setCounts((c) => {
      const current = c[item.id];
      const next = current === undefined ? Math.max(0, by) : Math.min(MAX_COUNT, Math.max(0, current + by));
      return { ...c, [item.id]: next };
    });

  return (
    <View style={[styles.meal, { borderLeftColor: mealColor[meal.menu.meal] }]}>
      <View style={styles.mealHeader}>
        <Text style={styles.mealName}>
          {MEAL_ICON[meal.menu.meal]} {MEAL_LABEL[meal.menu.meal]}
        </Text>
        {!open && <Text style={styles.closedBadge}>🔒 Closed</Text>}
        <Text style={styles.price}>
          {hasPerPiece && missing.length > 0 ? `${rupees(total)}+` : rupees(total)}
        </Text>
      </View>

      {meal.items.length === 0 ? (
        <Text style={styles.body}>{meal.menu.items}</Text>
      ) : (
        GROUPS[meal.menu.meal].map((group) => {
          const items = meal.items.filter((i) => i.group === group);
          if (items.length === 0) return null;
          return (
            <View key={group}>
              <Text style={styles.groupTitle}>{groupLabel(meal.menu.meal, group)}</Text>
              {items.map((item) => (
                <View key={item.id} style={styles.dishRow}>
                  <Text style={styles.dishName}>
                    {item.name}
                    {item.pricing === 'per_set' && (
                      <Text style={styles.muted}> · set of {item.setSize ?? 2}</Text>
                    )}
                    {item.pricing === 'fixed' && item.group !== 'side' && <Text style={styles.muted}> {rupees(item.price)}</Text>}
                  </Text>
                  {item.choice ? (
                    <View style={styles.sidePills}>
                      {([true, false] as const).map((wants) => {
                        const on = counts[item.id] === (wants ? 1 : 0);
                        return (
                          <Pressable
                            key={String(wants)}
                            style={[styles.sidePill, on && (wants ? styles.sidePillYes : styles.sidePillNo)]}
                            disabled={!open}
                            onPress={() => pick(item, wants)}
                          >
                            <Text style={[styles.sidePillText, on && styles.sidePillTextOn]}>{wants ? 'Yes' : 'No'}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : item.countEnabled && (
                    <View style={styles.stepper}>
                      <Pressable style={styles.stepBtn} disabled={!open} onPress={() => step(item, -1)}>
                        <Text style={styles.stepBtnText}>−</Text>
                      </Pressable>
                      <Text style={[styles.stepValue, counts[item.id] === undefined && styles.stepBlank]}>
                        {counts[item.id] ?? '?'}
                      </Text>
                      <Pressable style={styles.stepBtn} disabled={!open} onPress={() => step(item, 1)}>
                        <Text style={styles.stepBtnText}>+</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))}
            </View>
          );
        })
      )}

      {open && counted && missing.length > 0 && (
        <Text style={styles.warn}>Please answer: {missing.join(', ')}</Text>
      )}

      <View style={styles.row}>
        <Pressable
          style={[
            styles.choice,
            meal.myVote === true && styles.choiceYes,
            (!open || missing.length > 0) && meal.myVote !== true && styles.choiceDisabled,
          ]}
          disabled={!open || missing.length > 0}
          onPress={() => onVote(meal, true, counts)}
        >
          <Text style={[styles.choiceText, meal.myVote === true && styles.choiceTextOn]}>Yes</Text>
        </Pressable>
        <Pressable
          style={[styles.choice, meal.myVote === false && styles.choiceNo, !open && meal.myVote !== false && styles.choiceDisabled]}
          disabled={!open}
          onPress={() => onVote(meal, false, {})}
        >
          <Text style={[styles.choiceText, meal.myVote === false && styles.choiceTextOn]}>No</Text>
        </Pressable>
      </View>

      {!open && (
        <Text style={styles.muted}>
          {meal.myVote === null
            ? `Voting closed at ${meal.closesAt ?? '10:00 PM the night before'}. You did not answer this meal.`
            : `Voting closed. You said ${meal.myVote ? 'yes' : 'no'}.`}
        </Text>
      )}

      {open && meal.myVote === true && changed && missing.length === 0 && (
        <Pressable style={styles.saveCounts} onPress={() => onVote(meal, true, counts)}>
          <Text style={styles.buttonText}>Save changes</Text>
        </Pressable>
      )}
    </View>
  );
}
