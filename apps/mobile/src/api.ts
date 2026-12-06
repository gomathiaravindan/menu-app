import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000';
const TOKEN_KEY = 'menu-token';

export interface Menu {
  id: string;
  date: string;
  items: string;
  price: number;
}
export interface MyMenu {
  menu: Menu;
  votingOpen: boolean;
  myVote: boolean | null;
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
  menus: () => request<MyMenu[]>('GET', '/me/menus'),
  vote: (menuId: string, yes: boolean) => request<MyMenu>('PUT', `/me/menus/${menuId}/vote`, { yes }),
  bills: () => request<Bill[]>('GET', '/me/bills'),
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
