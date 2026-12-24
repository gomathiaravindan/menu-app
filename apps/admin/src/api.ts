const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const TOKEN_KEY = 'menu-admin-token';

export type Meal = 'breakfast' | 'lunch' | 'dinner';
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner'];
export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner' };
export const MEAL_ICON: Record<Meal, string> = { breakfast: '☕', lunch: '🍛', dinner: '🍲' };

export interface Menu {
  id: string;
  date: string;
  meal: Meal;
  items: string;
  price: number;
}
export interface Person {
  id: string;
  name: string;
}
export type DishGroup = 'main' | 'curry' | 'side';
export type Pricing = 'per_piece' | 'per_set' | 'fixed';
/** Per-piece and per-set dishes are charged price × the count the customer enters. */
export const chargedByCount = (p: Pricing): boolean => p === 'per_piece' || p === 'per_set';
export const PRICING_LABEL: Record<Pricing, string> = { per_piece: 'Per piece', per_set: 'Per set', fixed: 'Fixed price' };
export const GROUPS: Record<Meal, DishGroup[]> = {
  breakfast: ['main', 'side'],
  lunch: ['main', 'curry', 'side'],
  dinner: ['main', 'side'],
};
export const groupLabel = (meal: Meal, group: DishGroup): string =>
  group === 'main' ? (meal === 'lunch' ? 'Main dish (rice)' : 'Main dish') : group === 'curry' ? 'Curry' : 'Side dish';
export const priceLabel = (d: { price: number; pricing: Pricing; setSize?: number | null }): string =>
  d.pricing === 'per_piece'
    ? `${rupees(d.price)} / piece`
    : d.pricing === 'per_set'
      ? `${rupees(d.price)} / set of ${d.setSize ?? 2}`
      : rupees(d.price);
/** "Poori 6 sets" / "Dosa 6" for count summaries. */
export const countLabel = (i: { name: string; pricing: Pricing }, n: number): string =>
  `${i.name} ${n}${i.pricing === 'per_set' ? (n === 1 ? ' set' : ' sets') : ''}`;

/** Lunch side dishes that are not charged by count are asked yes or no; a no takes their price off. */
export const isSideChoice = (meal: Meal, d: { group: DishGroup; pricing: Pricing }): boolean =>
  meal === 'lunch' && d.group === 'side' && !chargedByCount(d.pricing);

export interface Dish {
  id: string;
  meal: Meal;
  group: DishGroup;
  name: string;
  price: number;
  pricing: Pricing;
  /** Pieces in a set (per_set only) */
  setSize: number | null;
  countEnabled: boolean;
  active: boolean;
}
export type DishInput = Omit<Dish, 'id' | 'active'>;
export interface MenuItem {
  id: string;
  dishId: string | null;
  name: string;
  group: DishGroup;
  price: number;
  pricing: Pricing;
  setSize: number | null;
  /** Needs an answer on yes: a count, or 1/0 for a yes/no side dish */
  countEnabled: boolean;
  /** Lunch side dish answered yes (1) or no (0) */
  choice: boolean;
}
export interface YesPerson extends Person {
  counts: Record<string, number>;
  missing: boolean;
}
export interface MealSummary {
  menu: Menu;
  votingOpen: boolean;
  /** "10:00 PM the night before" or "6:00 PM on the day" */
  closesAt: string;
  items: (MenuItem & { total: number })[];
  yes: YesPerson[];
  no: Person[];
  notVoted: Person[];
}
export interface DaySummary {
  date: string;
  weekend: boolean;
  /** True while any meal of the day is open */
  votingOpen: boolean;
  /** Per meal, posted or not: can it still be posted, changed and answered? */
  mealsOpen: Record<Meal, boolean>;
  meals: MealSummary[];
}
export interface MonthMeal {
  meal: Meal;
  menuId: string;
  items: string;
  price: number;
  yes: number;
  no: number;
  notVoted: number;
  counts: { name: string; pricing: Pricing; total: number }[];
}
export interface MonthDay {
  date: string;
  weekend: boolean;
  meals: MonthMeal[];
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
export interface Customer {
  id: string;
  name: string;
  phone: string;
  active: boolean;
  /** Meals the customer subscribes to (only these are shown to them) */
  meals: Meal[];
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
  month: (month: string) => request<MonthDay[]>('GET', `/admin/menus/month?month=${month}`),
  saveMeal: (date: string, meal: Meal, dishIds: string[]) =>
    request<Menu>('PUT', `/admin/menus/${date}/${meal}`, { dishIds }),
  dishes: () => request<Dish[]>('GET', '/admin/dishes'),
  addDish: (dish: DishInput) => request<Dish>('POST', '/admin/dishes', dish),
  updateDish: (id: string, changes: Partial<DishInput & { active: boolean }>) =>
    request<Dish>('PATCH', `/admin/dishes/${id}`, changes),
  deleteMeal: (date: string, meal: Meal) => request<void>('DELETE', `/admin/menus/${date}/${meal}`),
  day: (date: string) => request<DaySummary>('GET', `/admin/menus/${date}/votes`),
  remind: (date: string) => request<{ sent: number }>('POST', `/admin/menus/${date}/remind`),
  customers: () => request<Customer[]>('GET', '/admin/customers'),
  addCustomer: (name: string, phone: string, password: string, meals: Meal[]) =>
    request<Customer>('POST', '/admin/customers', { name, phone, password, meals }),
  updateCustomer: (
    id: string,
    changes: Partial<{ name: string; phone: string; password: string; active: boolean; meals: Meal[] }>,
  ) =>
    request<Customer>('PATCH', `/admin/customers/${id}`, changes),
  bills: (month: string) => request<MonthBills>('GET', `/admin/bills?month=${month}`),
  billDetails: (userId: string, month: string) =>
    request<BillDetails>('GET', `/admin/bills/${userId}/details?month=${month}`),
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

/** "2026-12-15" -> "Tue 15 Dec" */
export const shortDate = (date: string): string =>
  new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** True for Saturday and Sunday. No meals on weekends. */
export const isWeekend = (date: string): boolean => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay());
