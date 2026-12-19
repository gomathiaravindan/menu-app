import { FormEvent, useState } from 'react';
import { api, Customer, Meal, MEAL_ICON, MEAL_LABEL, MEALS } from '../api';
import { useApi } from './useApi';

export function CustomersPage({ onAuthError }: { onAuthError: () => void }) {
  const { data: customers, error, setError, reload } = useApi<Customer[]>(() => api.customers(), [], onAuthError);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [meals, setMeals] = useState<Meal[]>([...MEALS]);
  const [message, setMessage] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.addCustomer(name.trim(), phone.trim(), password, meals);
      setMessage(`${name} can now log in with ${phone} and the password you set.`);
      setName('');
      setPhone('');
      setPassword('');
      setMeals([...MEALS]);
      reload();
    } catch (err) {
      setError(err);
    }
  };

  const toggle = async (c: Customer) => {
    try {
      await api.updateCustomer(c.id, { active: !c.active });
      reload();
    } catch (err) {
      setError(err);
    }
  };

  const changeMeals = async (c: Customer, next: Meal[]) => {
    const dropped = c.meals.filter((m) => !next.includes(m));
    if (
      dropped.length > 0 &&
      !window.confirm(
        `Stop ${dropped.map((m) => MEAL_LABEL[m].toLowerCase()).join(' and ')} for ${c.name}? ` +
          'Their answers for days still open for voting will be removed.',
      )
    )
      return;
    try {
      await api.updateCustomer(c.id, { meals: next });
      reload();
    } catch (err) {
      setError(err);
    }
  };

  const resetPassword = async (c: Customer) => {
    const next = window.prompt(`New password for ${c.name} (at least 6 characters)`);
    if (!next) return;
    try {
      await api.updateCustomer(c.id, { password: next });
      setMessage(`Password for ${c.name} changed.`);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="customers-layout">
      <form className="card onboard-form" onSubmit={add}>
        <h2>Onboard customer</h2>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya" />
        </label>
        <label>
          Phone (10 digits)
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            inputMode="numeric"
            placeholder="9876543210"
          />
        </label>
        <label>
          First password
          <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
        </label>
        <div className="field">
          <span className="field-label">Meals subscribed</span>
          <MealChips meals={meals} onChange={setMeals} />
        </div>
        <button type="submit" disabled={!name.trim() || phone.length !== 10 || password.length < 6}>
          Add customer
        </button>
        {message && <p className="ok">{message}</p>}
        {error && <p className="error">{error}</p>}
      </form>

      <section className="card customers-card">
        <div className="customers-head">
          <h2>Customers</h2>
          <span className="pill">
            {customers?.filter((c) => c.active).length ?? 0} active · {customers?.length ?? 0} total
          </span>
        </div>
        {customers?.length === 0 && <p className="muted">No customers yet. Onboard one on the left.</p>}
        <div className="table-scroll">
        <table className="customers-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Meals</th>
              <th>Status</th>
              <th className="right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {customers?.map((c) => (
              <tr key={c.id} className={c.active ? '' : 'inactive'}>
                <td>
                  <span className="customer-name">
                    <span className="initials">{initials(c.name)}</span>
                    {c.name}
                  </span>
                </td>
                <td className="nowrap">{c.phone}</td>
                <td>
                  <MealChips meals={c.meals} onChange={(next) => changeMeals(c, next)} />
                </td>
                <td>
                  <span className={`status ${c.active ? 'on' : 'off'}`}>{c.active ? 'Active' : 'Inactive'}</span>
                </td>
                <td>
                  <span className="row-buttons">
                  <button className="small-btn" onClick={() => resetPassword(c)}>
                    Reset password
                  </button>
                  <button className={`small-btn ${c.active ? 'danger' : ''}`} onClick={() => toggle(c)}>
                    {c.active ? 'Deactivate' : 'Activate'}
                  </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>
    </div>
  );
}

/** Three toggle chips (breakfast, lunch, dinner). The last one left on cannot be turned off. */
function MealChips({ meals, onChange }: { meals: Meal[]; onChange: (next: Meal[]) => void }) {
  return (
    <span className="meal-chips">
      {MEALS.map((m) => {
        const on = meals.includes(m);
        const last = on && meals.length === 1;
        return (
          <button
            key={m}
            type="button"
            className={`meal-chip ${on ? 'on' : ''}`}
            aria-pressed={on}
            disabled={last}
            title={last ? 'At least one meal is needed' : on ? `Stop ${MEAL_LABEL[m]}` : `Add ${MEAL_LABEL[m]}`}
            onClick={() => onChange(on ? meals.filter((x) => x !== m) : MEALS.filter((x) => x === m || meals.includes(x)))}
          >
            {MEAL_ICON[m]} {MEAL_LABEL[m]}
          </button>
        );
      })}
    </span>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
