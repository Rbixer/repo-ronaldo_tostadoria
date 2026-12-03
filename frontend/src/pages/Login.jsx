import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../lib/api';

const DEMOS = [
  ['Administrador', 'admin', 'Creativa2026!'],
  ['Operador', 'operador', 'Operador2026!'],
  ['Calidad', 'calidad', 'Calidad2026!'],
  ['Ventas', 'ventas', 'Ventas2026!'],
  ['Contabilidad', 'contabilidad', 'Conta2026!'],
];

export function Login({ user, onLogin }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api.post('/api/auth/login', { username, password });
      onLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="gate">
      <section className="gate-brand">
        <div className="gate-logo-wrap">
          <img className="gate-logo" src="/brand/logo-gold.png" alt="Creativa Coffee Roasters" />
        </div>
        <p className="gate-essence">Somos expertos en el arte del café.</p>
      </section>
      <section className="gate-access">
        <form onSubmit={submit}>
          <h1>Entrar</h1>
          <p className="gate-note">El administrador ve toda la casa. Cada rol entra solo a su área.</p>
          <label className="gate-field">
            <span>Usuario</span>
            <input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required />
          </label>
          <label className="gate-field">
            <span>Contraseña</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error && <p className="gate-error">{error}</p>}
          <button className="gate-submit" disabled={busy} type="submit">{busy ? 'Verificando' : 'Entrar'}</button>
        </form>
        <div className="gate-roles">
          <p>Cuentas de prueba</p>
          <div>
            {DEMOS.map((account) => (
              <button key={account[1]} type="button" onClick={() => { setUsername(account[1]); setPassword(account[2]); setError(''); }}>
                {account[0]}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
