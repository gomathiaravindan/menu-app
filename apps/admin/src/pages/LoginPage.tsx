import { FormEvent, useState } from 'react';
import { api, setToken } from '../api';
import chef from '../assets/chef.png';

export function LoginPage({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const result = await api.login(phone, password);
      if (result.user.role !== 'admin') {
        setError('This app is for the admin. Customers use the mobile app.');
        return;
      }
      setToken(result.accessToken);
      onLoggedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <form className="card login" onSubmit={submit}>
      <div className="login-chef">
        <img className="chef-img" src={chef} alt="Parvathi's Kitchen chef" width={200} height={200} />
      </div>
      <h1>Parvathi's Kitchen</h1>
      <p className="eyebrow">Admin</p>
      <p className="muted">Plan today's cooking, see who's eating, and send bills.</p>
      <label>
        Phone
        <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" />
      </label>
      <label>
        Password
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit">Log in</button>
    </form>
  );
}
