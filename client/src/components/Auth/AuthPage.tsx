import { useState, useCallback } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useAuthStore } from '../../store/useAuthStore';

// ── Keyframe Injection (runs once) ───────────────────────────────────────────

const KEYFRAMES_ID = 'auth-page-keyframes';
if (typeof document !== 'undefined' && !document.getElementById(KEYFRAMES_ID)) {
  const style = document.createElement('style');
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes authGradientShift {
      0%   { background-position: 0% 50%; }
      50%  { background-position: 100% 50%; }
      100% { background-position: 0% 50%; }
    }
    @keyframes authFadeIn {
      from { opacity: 0; transform: translateY(16px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes authSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes authUnderlineSlide {
      from { transform: scaleX(0); }
      to   { transform: scaleX(1); }
    }
  `;
  document.head.appendChild(style);
}

// ── Styles ───────────────────────────────────────────────────────────────────

const s = {
  page: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
    backgroundSize: '400% 400%',
    animation: 'authGradientShift 15s ease infinite',
  } satisfies CSSProperties,

  card: {
    width: '100%',
    maxWidth: 420,
    padding: '40px 36px 36px',
    borderRadius: 20,
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.1)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    boxShadow: '0 24px 80px rgba(0,0,0,0.45)',
    animation: 'authFadeIn 0.6s ease-out',
  } satisfies CSSProperties,

  title: {
    fontSize: 28,
    fontWeight: 700,
    textAlign: 'center',
    marginBottom: 28,
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    letterSpacing: '-0.02em',
  } satisfies CSSProperties,

  tabs: {
    display: 'flex',
    marginBottom: 28,
    borderBottom: '1px solid rgba(255,255,255,0.08)',
    position: 'relative',
  } satisfies CSSProperties,

  tab: (active: boolean): CSSProperties => ({
    flex: 1,
    padding: '10px 0',
    textAlign: 'center',
    fontSize: 14,
    fontWeight: 600,
    letterSpacing: '0.04em',
    cursor: 'pointer',
    color: active ? '#e2e8f0' : '#94a3b8',
    background: 'none',
    border: 'none',
    outline: 'none',
    transition: 'color 0.25s ease',
    position: 'relative',
    fontFamily: 'inherit',
  }),

  tabIndicator: (isLogin: boolean): CSSProperties => ({
    position: 'absolute',
    bottom: -1,
    left: isLogin ? '0%' : '50%',
    width: '50%',
    height: 2,
    background: 'linear-gradient(90deg, #a78bfa, #60a5fa)',
    borderRadius: 1,
    transition: 'left 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  }),

  inputGroup: {
    marginBottom: 18,
    position: 'relative',
  } satisfies CSSProperties,

  label: {
    display: 'block',
    marginBottom: 6,
    fontSize: 13,
    fontWeight: 500,
    color: '#94a3b8',
    letterSpacing: '0.02em',
  } satisfies CSSProperties,

  input: {
    width: '100%',
    padding: '12px 14px',
    fontSize: 15,
    fontFamily: 'inherit',
    color: '#e2e8f0',
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 10,
    outline: 'none',
    transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
    boxSizing: 'border-box',
  } satisfies CSSProperties,

  inputFocus: {
    borderColor: '#a78bfa',
    boxShadow: '0 0 0 3px rgba(167,139,250,0.18)',
  } satisfies CSSProperties,

  button: {
    width: '100%',
    padding: '13px 0',
    marginTop: 8,
    fontSize: 15,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#fff',
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'transform 0.15s ease, box-shadow 0.2s ease',
    boxShadow: '0 4px 20px rgba(167,139,250,0.25)',
    letterSpacing: '0.02em',
    position: 'relative',
    overflow: 'hidden',
  } satisfies CSSProperties,

  buttonHover: {
    transform: 'scale(1.025)',
    boxShadow: '0 6px 28px rgba(167,139,250,0.4)',
  } satisfies CSSProperties,

  buttonDisabled: {
    opacity: 0.65,
    cursor: 'not-allowed',
    transform: 'none',
  } satisfies CSSProperties,

  error: {
    marginTop: 16,
    padding: '10px 14px',
    fontSize: 13,
    fontWeight: 500,
    color: '#f87171',
    background: 'rgba(248,113,113,0.08)',
    border: '1px solid rgba(248,113,113,0.2)',
    borderRadius: 8,
    animation: 'authFadeIn 0.3s ease-out',
  } satisfies CSSProperties,

  spinner: {
    display: 'inline-block',
    width: 18,
    height: 18,
    border: '2px solid rgba(255,255,255,0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'authSpin 0.6s linear infinite',
    verticalAlign: 'middle',
  } satisfies CSSProperties,
};

// ── Component ────────────────────────────────────────────────────────────────

type Tab = 'login' | 'register';

export function AuthPage() {
  const [tab, setTab] = useState<Tab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [btnHover, setBtnHover] = useState(false);

  const loginAction = useAuthStore((s) => s.login);
  const registerAction = useAuthStore((s) => s.register);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const switchTab = useCallback(
    (t: Tab) => {
      setTab(t);
      clearError();
    },
    [clearError],
  );

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!username.trim() || !password.trim()) return;
      if (tab === 'login') {
        await loginAction(username.trim(), password);
      } else {
        await registerAction(username.trim(), password);
      }
    },
    [tab, username, password, loginAction, registerAction],
  );

  const inputStyle = (field: string): CSSProperties => ({
    ...s.input,
    ...(focusedField === field ? s.inputFocus : {}),
  });

  const buttonStyle: CSSProperties = {
    ...s.button,
    ...(isLoading ? s.buttonDisabled : {}),
    ...(btnHover && !isLoading ? s.buttonHover : {}),
  };

  return (
    <div style={s.page}>
      <div style={s.card}>
        {/* Title */}
        <h1 style={s.title}>CollabWhiteBoard</h1>

        {/* Tabs */}
        <div style={s.tabs}>
          <button style={s.tab(tab === 'login')} onClick={() => switchTab('login')}>
            Login
          </button>
          <button style={s.tab(tab === 'register')} onClick={() => switchTab('register')}>
            Register
          </button>
          <div style={s.tabIndicator(tab === 'login')} />
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} autoComplete="off">
          <div style={s.inputGroup}>
            <label style={s.label} htmlFor="auth-username">
              Username
            </label>
            <input
              id="auth-username"
              style={inputStyle('username')}
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onFocus={() => setFocusedField('username')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter your username"
              autoComplete="username"
            />
          </div>

          <div style={s.inputGroup}>
            <label style={s.label} htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              style={inputStyle('password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter your password"
              autoComplete="current-password"
            />
          </div>

          <button
            type="submit"
            style={buttonStyle}
            disabled={isLoading}
            onMouseEnter={() => setBtnHover(true)}
            onMouseLeave={() => setBtnHover(false)}
          >
            {isLoading ? (
              <span style={s.spinner} />
            ) : tab === 'login' ? (
              'Sign In'
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        {/* Error */}
        {error && <div style={s.error}>{error}</div>}
      </div>
    </div>
  );
}
