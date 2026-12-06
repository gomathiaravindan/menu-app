import { FormEvent, useState } from 'react';
import { api, Customer } from '../api';
import { useApi } from './useApi';

export function CustomersPage({ onAuthError }: { onAuthError: () => void }) {
  const { data: customers, error, setError, reload } = useApi<Customer[]>(() => api.customers(), [], onAuthError);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await api.addCustomer(name.trim(), phone.trim(), password);
      setMessage(`${name} can now log in with ${phone} and the password you set.`);
      setName('');
      setPhone('');
      setPassword('');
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
    <div className="grid">
      <form className="card" onSubmit={add}>
        <h2>Onboard customer</h2>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Phone (10 digits)
          <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" />
        </label>
        <label>
          First password
          <input value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" disabled={!name.trim() || phone.length !== 10 || password.length < 6}>
          Add customer
        </button>
        {message && <p className="ok">{message}</p>}
        {error && <p className="error">{error}</p>}
      </form>

      <section className="card">
        <h2>Customers ({customers?.length ?? 0})</h2>
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {customers?.map((c) => (
              <tr key={c.id} className={c.active ? '' : 'muted'}>
                <td>{c.name}</td>
                <td>{c.phone}</td>
                <td>{c.active ? 'Active' : 'Inactive'}</td>
                <td className="actions">
                  <button className="link" onClick={() => resetPassword(c)}>
                    Reset password
                  </button>
                  <button className="link" onClick={() => toggle(c)}>
                    {c.active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
