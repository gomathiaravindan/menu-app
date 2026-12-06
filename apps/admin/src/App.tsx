import { useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';
import { BillsPage } from './pages/BillsPage';
import { CustomersPage } from './pages/CustomersPage';
import { LoginPage } from './pages/LoginPage';
import { MenuPage } from './pages/MenuPage';
import { RemindersPage } from './pages/RemindersPage';

const TABS = ['Menu', 'Customers', 'Bills', 'Reminders'] as const;
type Tab = (typeof TABS)[number];

export function App() {
  const [loggedIn, setLoggedIn] = useState<boolean>(getToken() !== null);
  const [tab, setTab] = useState<Tab>('Menu');
  const [unread, setUnread] = useState(0);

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
        <strong>Menu Admin</strong>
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
        {tab === 'Menu' && <MenuPage onAuthError={logout} />}
        {tab === 'Customers' && <CustomersPage onAuthError={logout} />}
        {tab === 'Bills' && <BillsPage onAuthError={logout} />}
        {tab === 'Reminders' && (
          <RemindersPage onAuthError={logout} onRead={() => setUnread((n) => Math.max(0, n - 1))} />
        )}
      </main>
    </div>
  );
}
