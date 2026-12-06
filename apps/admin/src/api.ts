const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const TOKEN_KEY = 'menu-admin-token';

export interface Menu {
  id: string;
  date: string;
  items: string;
  price: number;
}
export interface Person {
  id: string;
  name: string;
}
export interface VoteSummary {
  menu: Menu;
  votingOpen: boolean;
  yes: Person[];
  no: Person[];
  notVoted: Person[];
}
export interface Customer {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  createdAt: string;
}
export interface BillLine {
  userId: string;
  name: string;
  phone: string;
  meals: number;
  amount: number;
}
export interface MonthBills {
  month: string;
  published: boolean;
  total: number;
  lines: BillLine[];
}
export interface TopCustomer extends BillLine {
  rank: number;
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

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string | null): void => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getToken();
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
    const message = Array.isArray(data.message) ? data.message.join(', ') : (data.message ?? res.statusText);
    throw new ApiError(res.status, message);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

export const api = {
  login: (phone: string, password: string) => request<LoginResult>('POST', '/auth/login', { phone, password }),
  menus: (from: string, to: string) => request<Menu[]>('GET', `/admin/menus?from=${from}&to=${to}`),
  saveMenu: (date: string, items: string, price: number) =>
    request<Menu>('PUT', `/admin/menus/${date}`, { items, price }),
  deleteMenu: (date: string) => request<void>('DELETE', `/admin/menus/${date}`),
  votes: (date: string) => request<VoteSummary>('GET', `/admin/menus/${date}/votes`),
  customers: () => request<Customer[]>('GET', '/admin/customers'),
  addCustomer: (name: string, phone: string, password: string) =>
    request<Customer>('POST', '/admin/customers', { name, phone, password }),
  updateCustomer: (id: string, changes: Partial<{ name: string; phone: string; password: string; active: boolean }>) =>
    request<Customer>('PATCH', `/admin/customers/${id}`, changes),
  bills: (month: string) => request<MonthBills>('GET', `/admin/bills?month=${month}`),
  topCustomers: (month: string) => request<TopCustomer[]>('GET', `/admin/top-customers?month=${month}`),
  reminders: () => request<Reminder[]>('GET', '/notifications'),
  markRead: (id: string) => request<void>('POST', `/notifications/${id}/read`),
};

/** Today's date (YYYY-MM-DD) in India. */
export function todayIST(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
}

export const rupees = (n: number): string => `₹${n.toLocaleString('en-IN')}`;
