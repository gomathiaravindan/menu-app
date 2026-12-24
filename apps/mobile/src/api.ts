import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

/**
 * Where the backend is. A build sets EXPO_PUBLIC_API_URL. While testing with Expo Go it is left
 * unset, and the app uses the same computer that served the app (port 3000), so it keeps working
 * when the Mac's Wi-Fi address changes.
 */
function backendUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  const devHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return devHost ? `http://${devHost}:3000` : 'http://localhost:3000';
}

const BASE_URL = backendUrl();
const TOKEN_KEY = 'menu-token';

export type Meal = 'breakfast' | 'lunch' | 'dinner';
export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
export const MEAL_ICON: Record<Meal, string> = { breakfast: '☕', lunch: '🍛', dinner: '🍲' };

export interface Menu {
  id: string;
  date: string;
  meal: Meal;
  items: string;
  price: number;
}
export type DishGroup = 'main' | 'curry' | 'side';
export type Pricing = 'per_piece' | 'per_set' | 'fixed';
/** Per-piece and per-set dishes are charged price × the count the customer enters. */
export const chargedByCount = (p: Pricing): boolean => p === 'per_piece' || p === 'per_set';
export const GROUPS: Record<Meal, DishGroup[]> = {
  breakfast: ['main', 'side'],
  lunch: ['main', 'curry', 'side'],
  dinner: ['main', 'side'],
};
export function groupLabel(meal: Meal, group: DishGroup): string {
  if (group === 'main') return meal === 'lunch' ? 'Main dish (rice)' : 'Main dish';
  return group === 'curry' ? 'Curry' : 'Side dish';
}
export interface MenuItem {
  id: string;
  dishId: string | null;
  name: string;
  group: DishGroup;
  price: number;
  pricing: Pricing;
  /** Pieces in a set, for per_set dishes */
  setSize: number | null;
  /** Needs an answer on yes: a count, or 1/0 for a yes/no side dish */
  countEnabled: boolean;
  /** Lunch side dish answered yes (1) or no (0); no takes its price off. Missing on older servers. */
  choice?: boolean;
}
/** menuItemId -> how many */
export type Counts = Record<string, number>;
export interface MyMeal {
  menu: Menu;
  items: MenuItem[];
  myVote: boolean | null;
  myCounts: Counts;
  votingOpen: boolean;
  /** "10:00 PM the night before" or "6:00 PM on the day" */
  closesAt: string;
}
/** What a meal costs with these counts: fixed dishes once, per-piece dishes × count, minus side dishes said no to. */
export function mealTotal(items: MenuItem[], counts: Counts, fallback: number): number {
  if (items.length === 0) return fallback;
  return items.reduce((sum, i) => {
    if (chargedByCount(i.pricing)) return sum + i.price * (counts[i.id] ?? 0);
    return i.choice && counts[i.id] === 0 ? sum : sum + i.price;
  }, 0);
}
/** Names of counted dishes with no number yet. */
export function missingCounts(items: MenuItem[], counts: Counts): string[] {
  return items.filter((i) => i.countEnabled && counts[i.id] === undefined).map((i) => i.name);
}
export interface MyDay {
  date: string;
  votingOpen: boolean;
  meals: MyMeal[];
}
export interface BillDetails {
  month: string;
  meals: number;
  amount: number;
  days: {
    date: string;
    total: number;
    meals: {
      meal: Meal;
      items: string;
      price: number;
      lines: { name: string; count: number | null; unitPrice: number; amount: number }[];
    }[];
  }[];
}
export interface Bill {
  month: string;
  meals: number;
  amount: number;
  publishedAt: string;
}
export interface Reminder {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
export interface Profile {
  name: string;
  phone: string;
  memberSince: string;
  /** Meals I subscribe to: only these appear on my Menu tab */
  meals: Meal[];
}
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner'];
export interface LoginResult {
  accessToken: string;
  user: { id: string; name: string; role: 'admin' | 'customer' };
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

let token: string | null = null;

export async function loadToken(): Promise<string | null> {
  token = await AsyncStorage.getItem(TOKEN_KEY);
  return token;
}

export async function saveToken(next: string | null): Promise<void> {
  token = next;
  if (next) await AsyncStorage.setItem(TOKEN_KEY, next);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    const message = Array.isArray(data.message) ? data.message.join(', ') : (data.message ?? 'Something went wrong');
    throw new ApiError(res.status, message);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const api = {
  login: (phone: string, password: string) => request<LoginResult>('POST', '/auth/login', { phone, password }),
  menus: () => request<MyDay[]>('GET', '/me/menus'),
  vote: (menuId: string, yes: boolean, counts?: Counts) =>
    request<MyMeal>('PUT', `/me/menus/${menuId}/vote`, yes ? { yes, counts: counts ?? {} } : { yes }),
  profile: () => request<Profile>('GET', '/me/profile'),
  setMeals: (meals: Meal[]) => request<{ meals: Meal[] }>('PUT', '/me/meals', { meals }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<void>('POST', '/auth/change-password', { currentPassword, newPassword }),
  bills: () => request<Bill[]>('GET', '/me/bills'),
  billDetails: (month: string) => request<BillDetails>('GET', `/me/bills/${month}/details`),
  reminders: () => request<Reminder[]>('GET', '/notifications'),
  markRead: (id: string) => request<void>('POST', `/notifications/${id}/read`),
  setPushToken: (pushToken: string | null) => request<void>('PUT', '/notifications/push-token', { pushToken }),
};

export const rupees = (n: number): string => `₹${n.toLocaleString('en-IN')}`;

export function prettyDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
}

export function prettyMonth(month: string): string {
  return new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

/** The current month (YYYY-MM) in India. */
export function currentMonthIST(): string {
  // India is UTC+5:30 all year (no daylight saving).
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 7);
}
