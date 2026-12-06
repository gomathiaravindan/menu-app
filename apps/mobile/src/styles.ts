import { StyleSheet } from 'react-native';

const green = '#2f6b4f';

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f5f2' },
  center: { justifyContent: 'center', padding: 24, gap: 12 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: { fontSize: 26, fontWeight: '700', color: '#222' },
  list: { padding: 16, gap: 12 },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 16, gap: 8, borderWidth: 1, borderColor: '#e5e2dc' },
  cardRead: { opacity: 0.6 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: '#222' },
  body: { fontSize: 15, color: '#333' },
  big: { fontSize: 28, fontWeight: '700', color: '#222' },
  muted: { fontSize: 13, color: '#888' },
  error: { color: '#c0392b' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  button: { backgroundColor: green, borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  link: { color: green, fontSize: 15 },
  row: { flexDirection: 'row', gap: 12 },
  choice: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingVertical: 12, alignItems: 'center' },
  choiceYes: { backgroundColor: green, borderColor: green },
  choiceNo: { backgroundColor: '#c0392b', borderColor: '#c0392b' },
  choiceText: { fontSize: 16, fontWeight: '600', color: '#333' },
  choiceTextOn: { color: '#fff' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#e5e2dc', backgroundColor: '#fff' },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 15, color: '#888' },
  tabTextActive: { color: green, fontWeight: '700' },
  banner: { backgroundColor: '#fdecea', padding: 10, marginHorizontal: 16, borderRadius: 8 },
});
