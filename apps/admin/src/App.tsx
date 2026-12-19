import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';
import { Chef } from './Chef';
import { BillsPage } from './pages/BillsPage';
import { DishesPage } from './pages/DishesPage';
import { CustomersPage } from './pages/CustomersPage';
import { LoginPage } from './pages/LoginPage';
import { MenuPage } from './pages/MenuPage';
import { MonthPage } from './pages/MonthPage';
import { RemindersPage } from './pages/RemindersPage';
import { VotesPage } from './pages/VotesPage';

const TABS = ['Menu', 'Dishes', 'Votes', 'Month', 'Customers', 'Bills', 'Reminders'] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const [loggedIn, setLoggedIn] = useState<boolean>(getToken() !== null);
  const [tab, setTab] = useState<Tab>('Menu');
  const [unread, setUnread] = useState(0);
  const [menuDate, setMenuDate] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!loggedIn) return;
    const load = () =>
      api
        .reminders()
        .then((r) => setUnread(r.filter((x) => !x.read).length))
        .catch(() => undefined);
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [loggedIn, tab]);

  if (!loggedIn) {
    return <LoginPage onLoggedIn={() => setLoggedIn(true)} />;
  }

  const logout = () => {
    setToken(null);
    setLoggedIn(false);
  };

  return (
    <div className="app">
      <header>
        <strong className="brand">
          <Chef size={34} />
          Parvathi's Kitchen
        </strong>
        <nav>
          {TABS.map((t) => (
            <button key={t} className={t === tab ? 'tab active' : 'tab'} onClick={() => setTab(t)}>
              {t}
              {t === 'Reminders' && unread > 0 && <span className="badge">{unread}</span>}
            </button>
          ))}
        </nav>
        <button className="link" onClick={logout}>
          Log out
        </button>
      </header>
      <main>
        {tab === 'Menu' && <MenuPage key={menuDate} onAuthError={logout} initialDate={menuDate} />}
        {tab === 'Dishes' && <DishesPage onAuthError={logout} />}
        {tab === 'Votes' && <VotesPage onAuthError={logout} />}
        {tab === 'Month' && (
          <MonthPage
            onAuthError={logout}
            onOpenDay={(date) => {
              setMenuDate(date);
              setTab('Menu');
            }}
          />
        )}
        {tab === 'Customers' && <CustomersPage onAuthError={logout} />}
        {tab === 'Bills' && <BillsPage onAuthError={logout} />}
        {tab === 'Reminders' && (
          <RemindersPage onAuthError={logout} onRead={() => setUnread((n) => Math.max(0, n - 1))} />
        )}
      </main>
    </div>
  );
}
