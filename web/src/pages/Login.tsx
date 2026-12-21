import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LockKeyhole, ShieldCheck, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { Wordmark } from '../components/Logo';

export function Login({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.login(password);
      setPassword('');
      onSuccess();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-page__glow login-page__glow--one" />
      <div className="login-page__glow login-page__glow--two" />
      <div className="login-card">
        <div className="login-card__brand">
          <Wordmark />
        </div>
        <div className="login-card__heading">
          <span className="eyebrow">PRIVATE SERVER ACCESS</span>
          <h1>Welcome back.</h1>
          <p>Sign in to view your server dashboard.</p>
        </div>

        <form onSubmit={submit} className="login-form">
          <label htmlFor="password">Dashboard password</label>
          <div className="password-field">
            <LockKeyhole size={17} />
            <input
              id="password"
              type={visible ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              autoFocus
              required
              maxLength={200}
            />
            <button
              type="button"
              onClick={() => setVisible((value) => !value)}
              aria-label={visible ? 'Hide password' : 'Show password'}
            >
              {visible ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="primary-button" type="submit" disabled={busy || !password}>
            {busy ? 'Signing in…' : 'Sign in'}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <div className="login-card__footer">
          <ShieldCheck size={16} />
          <span>Session protected · Credentials never stored in the browser</span>
        </div>
      </div>
    </div>
  );
}
