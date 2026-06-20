import { useState, useCallback } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useAuthStore } from '../../store/useAuthStore';

// ── Keyframe Injection ───────────────────────────────────────────────────────

const KEYFRAMES_ID = 'auth-modal-keyframes';
if (typeof document !== 'undefined' && !document.getElementById(KEYFRAMES_ID)) {
  const style = document.createElement('style');
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes authModalFadeIn {
      from { opacity: 0; transform: scale(0.96) translateY(8px); }
      to   { opacity: 1; transform: scale(1) translateY(0); }
    }
    @keyframes authModalOverlayIn {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    @keyframes authSpinModal {
      to { transform: rotate(360deg); }
    }
  `;
  document.head.appendChild(style);
}

// ── Props ────────────────────────────────────────────────────────────────────

interface AuthModalProps {
  defaultTab?: 'login' | 'register';
  onClose: () => void;
  onSuccess: () => void;
}

// ── Styles ───────────────────────────────────────────────────────────────────

const s = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.55)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2000,
    animation: 'authModalOverlayIn 0.2s ease-out',
  } satisfies CSSProperties,

  card: {
    width: '100%',
    maxWidth: 400,
    padding: '36px 32px 32px',
    borderRadius: 18,
    background: 'rgba(20,18,40,0.92)',
    border: '1px solid rgba(255,255,255,0.1)',
    backdropFilter: 'blur(24px)',
    WebkitBackdropFilter: 'blur(24px)',
    boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
    animation: 'authModalFadeIn 0.3s ease-out',
    position: 'relative',
  } satisfies CSSProperties,

  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 30,
    height: 30,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 16,
    cursor: 'pointer',
    transition: 'background 0.2s ease',
    fontFamily: "'Inter', system-ui, sans-serif",
  } satisfies CSSProperties,

  title: {
    fontSize: 22,
    fontWeight: 700,
    textAlign: 'center',
    marginBottom: 24,
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    letterSpacing: '-0.02em',
  } satisfies CSSProperties,

  tabs: {
    display: 'flex',
    marginBottom: 24,
    borderBottom: '1px solid rgba(255,255,255,0.08)',
    position: 'relative',
  } satisfies CSSProperties,

  tab: (active: boolean): CSSProperties => ({
    flex: 1,
    padding: '10px 0',
    textAlign: 'center',
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: '0.04em',
    cursor: 'pointer',
    color: active ? '#e2e8f0' : '#64748b',
    background: 'none',
    border: 'none',
    outline: 'none',
    transition: 'color 0.25s ease',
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

  inputGroup: { marginBottom: 16 } satisfies CSSProperties,

  label: {
    display: 'block',
    marginBottom: 5,
    fontSize: 12,
    fontWeight: 500,
    color: '#94a3b8',
  } satisfies CSSProperties,

  input: {
    width: '100%',
    padding: '11px 13px',
    fontSize: 14,
    fontFamily: 'inherit',
    color: '#e2e8f0',
    background: 'rgba(255,255,255,0.07)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 9,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
  } satisfies CSSProperties,

  inputFocus: {
    borderColor: '#a78bfa',
    boxShadow: '0 0 0 3px rgba(167,139,250,0.15)',
  } satisfies CSSProperties,

  button: {
    width: '100%',
    padding: '12px 0',
    marginTop: 6,
    fontSize: 14,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#fff',
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    border: 'none',
    borderRadius: 9,
    cursor: 'pointer',
    transition: 'transform 0.15s ease, box-shadow 0.2s ease',
    boxShadow: '0 4px 18px rgba(167,139,250,0.22)',
  } satisfies CSSProperties,

  error: {
    marginTop: 14,
    padding: '9px 12px',
    fontSize: 12,
    fontWeight: 500,
    color: '#f87171',
    background: 'rgba(248,113,113,0.08)',
    border: '1px solid rgba(248,113,113,0.18)',
    borderRadius: 7,
  } satisfies CSSProperties,

  spinner: {
    display: 'inline-block',
    width: 16,
    height: 16,
    border: '2px solid rgba(255,255,255,0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'authSpinModal 0.6s linear infinite',
    verticalAlign: 'middle',
  } satisfies CSSProperties,
};

// ── Component ────────────────────────────────────────────────────────────────

type Tab = 'login' | 'register';

export function AuthModal({ defaultTab = 'register', onClose, onSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<Tab>(defaultTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);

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
      // If no error after action, consider it success
      const state = useAuthStore.getState();
      if (state.isAuthenticated) {
        onSuccess();
      }
    },
    [tab, username, password, loginAction, registerAction, onSuccess],
  );

  const inputStyle = (field: string): CSSProperties => ({
    ...s.input,
    ...(focusedField === field ? s.inputFocus : {}),
  });

  return (
    <div style={s.overlay} onClick={onClose}>
      <div style={s.card} onClick={(e) => e.stopPropagation()}>
        {/* Close */}
        <button
          style={s.closeBtn}
          onClick={onClose}
          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.12)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
        >
          ✕
        </button>

        <h2 style={s.title}>CollabWhiteBoard</h2>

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
            <label style={s.label} htmlFor="modal-username">Username</label>
            <input
              id="modal-username"
              style={inputStyle('username')}
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onFocus={() => setFocusedField('username')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter your username"
              autoFocus
            />
          </div>

          <div style={s.inputGroup}>
            <label style={s.label} htmlFor="modal-password">Password</label>
            <input
              id="modal-password"
              style={inputStyle('password')}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            style={{ ...s.button, opacity: isLoading ? 0.6 : 1, cursor: isLoading ? 'not-allowed' : 'pointer' }}
            disabled={isLoading}
            onMouseEnter={(e) => { if (!isLoading) e.currentTarget.style.transform = 'scale(1.02)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; }}
          >
            {isLoading ? <span style={s.spinner} /> : tab === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {error && <div style={s.error}>{error}</div>}
      </div>
    </div>
  );
}
