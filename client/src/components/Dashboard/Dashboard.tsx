import { useState, useEffect, useCallback } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import * as api from '../../services/api';
import type { Board } from '../../services/api';

// ── Keyframe Injection ───────────────────────────────────────────────────────

const KEYFRAMES_ID = 'dashboard-keyframes';
if (typeof document !== 'undefined' && !document.getElementById(KEYFRAMES_ID)) {
  const style = document.createElement('style');
  style.id = KEYFRAMES_ID;
  style.textContent = `
    @keyframes dashFadeIn {
      from { opacity: 0; transform: translateY(12px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes dashModalIn {
      from { opacity: 0; transform: scale(0.95); }
      to   { opacity: 1; transform: scale(1); }
    }
  `;
  document.head.appendChild(style);
}

// ── Props ────────────────────────────────────────────────────────────────────

interface DashboardProps {
  onOpenBoard: (boardId: string, boardName: string) => void;
}

// ── Styles ───────────────────────────────────────────────────────────────────

const s = {
  page: {
    position: 'fixed',
    inset: 0,
    fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    background: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
    color: '#e2e8f0',
    overflowY: 'auto',
  } satisfies CSSProperties,

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '18px 32px',
    background: 'rgba(255,255,255,0.03)',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    position: 'sticky',
    top: 0,
    zIndex: 10,
  } satisfies CSSProperties,

  logo: {
    fontSize: 20,
    fontWeight: 700,
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    letterSpacing: '-0.02em',
  } satisfies CSSProperties,

  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  } satisfies CSSProperties,

  userBadge: {
    fontSize: 13,
    color: '#94a3b8',
    fontWeight: 500,
  } satisfies CSSProperties,

  logoutBtn: {
    padding: '7px 16px',
    fontSize: 13,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#e2e8f0',
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'background 0.2s ease, border-color 0.2s ease',
  } satisfies CSSProperties,

  content: {
    maxWidth: 960,
    margin: '0 auto',
    padding: '36px 32px 64px',
  } satisfies CSSProperties,

  topRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  } satisfies CSSProperties,

  heading: {
    fontSize: 24,
    fontWeight: 700,
    color: '#e2e8f0',
    margin: 0,
  } satisfies CSSProperties,

  createBtn: {
    padding: '10px 22px',
    fontSize: 14,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#fff',
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'transform 0.15s ease, box-shadow 0.2s ease',
    boxShadow: '0 4px 20px rgba(167,139,250,0.2)',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  } satisfies CSSProperties,

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 20,
  } satisfies CSSProperties,

  card: {
    padding: '22px 24px',
    borderRadius: 16,
    background: 'rgba(255,255,255,0.05)',
    border: '1px solid rgba(255,255,255,0.08)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
    animation: 'dashFadeIn 0.4s ease-out both',
    cursor: 'default',
  } satisfies CSSProperties,

  cardHover: {
    transform: 'translateY(-4px)',
    boxShadow: '0 12px 40px rgba(0,0,0,0.35)',
    borderColor: 'rgba(167,139,250,0.2)',
  } satisfies CSSProperties,

  cardName: {
    fontSize: 17,
    fontWeight: 600,
    color: '#e2e8f0',
    margin: '0 0 6px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  } satisfies CSSProperties,

  cardDate: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 18,
  } satisfies CSSProperties,

  cardActions: {
    display: 'flex',
    gap: 10,
  } satisfies CSSProperties,

  openBtn: {
    flex: 1,
    padding: '8px 0',
    fontSize: 13,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#fff',
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'box-shadow 0.2s ease',
  } satisfies CSSProperties,

  deleteBtn: {
    padding: '8px 14px',
    fontSize: 13,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#f87171',
    background: 'rgba(248,113,113,0.08)',
    border: '1px solid rgba(248,113,113,0.15)',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'background 0.2s ease',
  } satisfies CSSProperties,

  emptyState: {
    textAlign: 'center',
    padding: '64px 24px',
    color: '#64748b',
    fontSize: 15,
    lineHeight: 1.7,
  } satisfies CSSProperties,

  // Modal
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.55)',
    backdropFilter: 'blur(6px)',
    WebkitBackdropFilter: 'blur(6px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
  } satisfies CSSProperties,

  modal: {
    width: '100%',
    maxWidth: 400,
    padding: '32px 28px 28px',
    borderRadius: 16,
    background: 'rgba(30,27,60,0.92)',
    border: '1px solid rgba(255,255,255,0.1)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    boxShadow: '0 24px 80px rgba(0,0,0,0.5)',
    animation: 'dashModalIn 0.25s ease-out',
  } satisfies CSSProperties,

  modalTitle: {
    fontSize: 18,
    fontWeight: 700,
    color: '#e2e8f0',
    margin: '0 0 20px',
  } satisfies CSSProperties,

  modalInput: {
    width: '100%',
    padding: '12px 14px',
    fontSize: 15,
    fontFamily: 'inherit',
    color: '#e2e8f0',
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 10,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
  } satisfies CSSProperties,

  modalInputFocus: {
    borderColor: '#a78bfa',
    boxShadow: '0 0 0 3px rgba(167,139,250,0.18)',
  } satisfies CSSProperties,

  modalBtns: {
    display: 'flex',
    gap: 10,
    marginTop: 20,
  } satisfies CSSProperties,

  modalCancel: {
    flex: 1,
    padding: '10px 0',
    fontSize: 14,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#94a3b8',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'background 0.2s ease',
  } satisfies CSSProperties,

  modalCreate: {
    flex: 1,
    padding: '10px 0',
    fontSize: 14,
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#fff',
    background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    boxShadow: '0 4px 20px rgba(167,139,250,0.2)',
    transition: 'transform 0.15s ease',
  } satisfies CSSProperties,

  loadingCenter: {
    textAlign: 'center',
    padding: '48px 24px',
    color: '#94a3b8',
    fontSize: 14,
  } satisfies CSSProperties,
};

// ── Component ────────────────────────────────────────────────────────────────

export function Dashboard({ onOpenBoard }: DashboardProps) {
  const user = useAuthStore((st) => st.user);
  const logout = useAuthStore((st) => st.logout);

  const [boards, setBoards] = useState<Board[]>([]);
  const [loading, setLoading] = useState(true);
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [modalInputFocused, setModalInputFocused] = useState(false);
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Fetch boards
  const loadBoards = useCallback(async () => {
    try {
      const data = await api.getBoards();
      setBoards(data);
    } catch (err) {
      console.error('Failed to fetch boards:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBoards();
  }, [loadBoards]);

  // Create board
  const handleCreate = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!newBoardName.trim() || creating) return;
      setCreating(true);
      try {
        const board = await api.createBoard(newBoardName.trim());
        setBoards((prev) => [board, ...prev]);
        setNewBoardName('');
        setShowModal(false);
      } catch (err) {
        console.error('Failed to create board:', err);
      } finally {
        setCreating(false);
      }
    },
    [newBoardName, creating],
  );

  // Delete board
  const handleDelete = useCallback(
    async (id: string, name: string) => {
      if (deletingId) return;
      const confirmed = window.confirm(`Delete board "${name}"? This cannot be undone.`);
      if (!confirmed) return;
      setDeletingId(id);
      try {
        await api.deleteBoard(id);
        setBoards((prev) => prev.filter((b) => b.id !== id));
      } catch (err) {
        console.error('Failed to delete board:', err);
      } finally {
        setDeletingId(null);
      }
    },
    [deletingId],
  );

  const formatDate = (iso: string): string => {
    try {
      return new Date(iso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  return (
    <div style={s.page}>
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <header style={s.header}>
        <span style={s.logo}>CollabWhiteBoard</span>
        <div style={s.headerRight}>
          <span style={s.userBadge}>{user?.username ?? ''}</span>
          <button
            style={s.logoutBtn}
            onClick={logout}
            onMouseEnter={(e) => {
              (e.currentTarget.style.background = 'rgba(255,255,255,0.12)');
            }}
            onMouseLeave={(e) => {
              (e.currentTarget.style.background = 'rgba(255,255,255,0.08)');
            }}
          >
            Logout
          </button>
        </div>
      </header>

      {/* ── Content ────────────────────────────────────────────────────── */}
      <main style={s.content}>
        <div style={s.topRow}>
          <h2 style={s.heading}>Your Boards</h2>
          <button
            style={s.createBtn}
            onClick={() => setShowModal(true)}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'scale(1.04)';
              e.currentTarget.style.boxShadow = '0 6px 28px rgba(167,139,250,0.35)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.boxShadow = '0 4px 20px rgba(167,139,250,0.2)';
            }}
          >
            <span style={{ fontSize: 18, lineHeight: 1 }}>+</span>
            New Board
          </button>
        </div>

        {loading ? (
          <div style={s.loadingCenter}>Loading boards…</div>
        ) : boards.length === 0 ? (
          <div style={s.emptyState}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>📋</div>
            No boards yet. Create your first board!
          </div>
        ) : (
          <div style={s.grid}>
            {boards.map((board, idx) => (
              <div
                key={board.id}
                style={{
                  ...s.card,
                  animationDelay: `${idx * 0.06}s`,
                  ...(hoveredCard === board.id ? s.cardHover : {}),
                }}
                onMouseEnter={() => setHoveredCard(board.id)}
                onMouseLeave={() => setHoveredCard(null)}
              >
                <h3 style={s.cardName}>{board.name}</h3>
                <div style={s.cardDate}>{formatDate(board.created_at)}</div>
                <div style={s.cardActions}>
                  <button
                    style={s.openBtn}
                    onClick={() => onOpenBoard(board.id, board.name)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.boxShadow = '0 4px 16px rgba(167,139,250,0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    Open
                  </button>
                  <button
                    style={{
                      ...s.deleteBtn,
                      opacity: deletingId === board.id ? 0.5 : 1,
                    }}
                    disabled={deletingId === board.id}
                    onClick={() => handleDelete(board.id, board.name)}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(248,113,113,0.15)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(248,113,113,0.08)';
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* ── Create Modal ───────────────────────────────────────────────── */}
      {showModal && (
        <div style={s.overlay} onClick={() => setShowModal(false)}>
          <div style={s.modal} onClick={(e) => e.stopPropagation()}>
            <h3 style={s.modalTitle}>Create New Board</h3>
            <form onSubmit={handleCreate}>
              <input
                style={{
                  ...s.modalInput,
                  ...(modalInputFocused ? s.modalInputFocus : {}),
                }}
                type="text"
                value={newBoardName}
                onChange={(e) => setNewBoardName(e.target.value)}
                onFocus={() => setModalInputFocused(true)}
                onBlur={() => setModalInputFocused(false)}
                placeholder="Board name"
                autoFocus
              />
              <div style={s.modalBtns}>
                <button
                  type="button"
                  style={s.modalCancel}
                  onClick={() => setShowModal(false)}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.1)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{
                    ...s.modalCreate,
                    opacity: creating ? 0.6 : 1,
                  }}
                  disabled={creating}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.03)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'none';
                  }}
                >
                  {creating ? 'Creating…' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
