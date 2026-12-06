import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { api, MyMenu, prettyDate, rupees } from '../api';
import { styles } from '../styles';

export function MenuScreen({ onError }: { onError: (e: unknown) => void }) {
  const [menus, setMenus] = useState<MyMenu[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setMenus(await api.menus());
    } catch (e) {
      onError(e);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const vote = async (item: MyMenu, yes: boolean) => {
    try {
      const updated = await api.vote(item.menu.id, yes);
      setMenus((list) => list.map((m) => (m.menu.id === updated.menu.id ? updated : m)));
    } catch (e) {
      onError(e);
    }
  };

  return (
    <FlatList
      data={menus}
      keyExtractor={(m) => m.menu.id}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListEmptyComponent={<Text style={styles.muted}>No menu posted yet. Pull down to refresh.</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{prettyDate(item.menu.date)}</Text>
          <Text style={styles.body}>{item.menu.items}</Text>
          <Text style={styles.muted}>{rupees(item.menu.price)} per meal</Text>
          <View style={styles.row}>
            <Pressable
              style={[styles.choice, item.myVote === true && styles.choiceYes]}
              disabled={!item.votingOpen}
              onPress={() => vote(item, true)}
            >
              <Text style={[styles.choiceText, item.myVote === true && styles.choiceTextOn]}>Yes</Text>
            </Pressable>
            <Pressable
              style={[styles.choice, item.myVote === false && styles.choiceNo]}
              disabled={!item.votingOpen}
              onPress={() => vote(item, false)}
            >
              <Text style={[styles.choiceText, item.myVote === false && styles.choiceTextOn]}>No</Text>
            </Pressable>
          </View>
          <Text style={styles.muted}>
            {item.votingOpen
              ? item.myVote === null
                ? 'Please mark yes or no before 10 PM the night before.'
                : 'You can change your answer until 10 PM the night before.'
              : 'Voting closed.'}
          </Text>
        </View>
      )}
    />
  );
}
