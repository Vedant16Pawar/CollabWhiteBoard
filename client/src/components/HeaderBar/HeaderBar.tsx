import { useState, useCallback, useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { useCanvasStore, setBroadcastCallback } from '../../store/useCanvasStore';
import { socketService } from '../../services/socket';
import * as api from '../../services/api';
import type { Board } from '../../services/api';
import type { Shape } from '../../types/shapes';
import { AuthModal } from '../Auth/AuthModal';

// ── Keyframe Injection ───────────────────────────────────────────────────────

const KF_ID = 'header-bar-keyframes';
if (typeof document !== 'undefined' && !document.getElementById(KF_ID)) {
  const style = document.createElement('style');
  style.id = KF_ID;
  style.textContent = `
    @keyframes hbToast {
      from { opacity: 0; transform: translateY(-6px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes hbDropIn {
      from { opacity: 0; transform: translateY(-8px) scale(0.97); }
      to   { opacity: 1; transform: translateY(0) scale(1); }
    }
  `;
  document.head.appendChild(style);
}

// ── Styles ───────────────────────────────────────────────────────────────────

const bar: CSSProperties = {
  position: 'fixed',
  top: 0,
  left: 64, // offset for left sidebar toolbar
  right: 0,
  zIndex: 500,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '10px 16px',
  fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
  pointerEvents: 'none',
};

const btn = (color: string, bg: string, border: string): CSSProperties => ({
  padding: '7px 16px',
  fontSize: 13,
  fontWeight: 600,
  fontFamily: 'inherit',
  color,
  background: bg,
  border: `1px solid ${border}`,
  borderRadius: 8,
  cursor: 'pointer',
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  transition: 'background 0.2s ease, transform 0.15s ease',
  display: 'flex',
  alignItems: 'center',
  gap: 6,
  whiteSpace: 'nowrap',
  pointerEvents: 'auto',
});

const toastStyle: CSSProperties = {
  position: 'fixed',
  top: 52,
  right: 16,
  zIndex: 501,
  padding: '8px 16px',
  fontSize: 12,
  fontWeight: 600,
  fontFamily: "'Inter', system-ui, sans-serif",
  borderRadius: 8,
  backdropFilter: 'blur(10px)',
  animation: 'hbToast 0.25s ease-out',
  pointerEvents: 'auto',
};

const dropdownStyle: CSSProperties = {
  position: 'absolute',
  top: '100%',
  right: 0,
  marginTop: 6,
  width: 260,
  background: 'rgba(20,18,40,0.94)',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 12,
  backdropFilter: 'blur(20px)',
  WebkitBackdropFilter: 'blur(20px)',
  boxShadow: '0 16px 48px rgba(0,0,0,0.5)',
  animation: 'hbDropIn 0.2s ease-out',
  overflow: 'hidden',
  pointerEvents: 'auto',
};

const boardNameContainer: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '7px 14px',
  background: 'rgba(15, 15, 25, 0.7)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: 10,
  backdropFilter: 'blur(12px)',
  WebkitBackdropFilter: 'blur(12px)',
  pointerEvents: 'auto',
  cursor: 'pointer',
  transition: 'all 0.2s ease',
};

const boardNameText: CSSProperties = {
  fontSize: 13,
  fontWeight: 600,
  color: '#cbd5e1',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  maxWidth: 200,
};

const boardNameInput: CSSProperties = {
  background: 'transparent',
  border: 'none',
  outline: 'none',
  color: '#e2e8f0',
  fontSize: 13,
  fontWeight: 600,
  fontFamily: 'inherit',
  width: 150,
  padding: 0,
};

const editIcon: CSSProperties = {
  opacity: 0.4,
  fontSize: 11,
  transition: 'opacity 0.2s ease',
};

const dropdownItem: CSSProperties = {
  display: 'block',
  width: '100%',
  padding: '10px 16px',
  fontSize: 13,
  fontWeight: 500,
  fontFamily: "'Inter', system-ui, sans-serif",
  color: '#cbd5e1',
  background: 'transparent',
  border: 'none',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background 0.15s ease',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

// ── Component ────────────────────────────────────────────────────────────────

export function HeaderBar() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const roomId = useCanvasStore((s) => s.roomId);
  const boardName = useCanvasStore((s) => s.boardName);
  const setBoardName = useCanvasStore((s) => s.setBoardName);

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register'>('register');
  const [toast, setToast] = useState<{ text: string; color: string } | null>(null);
  const [showProfile, setShowProfile] = useState(false);
  const [boards, setBoards] = useState<Board[]>([]);
  const [saving, setSaving] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editNameValue, setEditNameValue] = useState(boardName);
  const profileRef = useRef<HTMLDivElement>(null);

  // Sync editNameValue when boardName changes in store
  useEffect(() => {
    setEditNameValue(boardName);
  }, [boardName]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfile(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Load boards when user is authenticated
  useEffect(() => {
    if (isAuthenticated) {
      void api.getBoards().then(setBoards).catch(() => {});
    } else {
      setBoards([]);
    }
  }, [isAuthenticated]);

  // Show toast helper
  const flash = useCallback((text: string, color: string) => {
    setToast({ text, color });
    setTimeout(() => setToast(null), 2500);
  }, []);

  // ── Rename ─────────────────────────────────────────────────────────────────
  const handleRename = useCallback(async () => {
    setIsEditingName(false);
    const trimmed = editNameValue.trim();
    if (!trimmed || trimmed === boardName) {
      setEditNameValue(boardName);
      return;
    }

    try {
      const isSavedBoard = boards.some((b) => b.id === roomId);
      if (isAuthenticated && isSavedBoard) {
        await api.renameBoard(roomId, trimmed);
        const updatedBoards = await api.getBoards();
        setBoards(updatedBoards);
        flash('✏️ Board renamed!', '#34d399');
      }
      setBoardName(trimmed);
    } catch (err) {
      console.error('Rename failed:', err);
      flash('❌ Rename failed', '#f87171');
      setEditNameValue(boardName);
    }
  }, [editNameValue, boardName, roomId, isAuthenticated, boards, setBoardName, flash]);

  // ── Invite ─────────────────────────────────────────────────────────────────
  const handleInvite = useCallback(() => {
    const url = `${window.location.origin}/?room=${roomId}`;
    navigator.clipboard.writeText(url).then(
      () => flash('🔗 Link copied!', '#34d399'),
      () => {
        // fallback
        const inp = document.createElement('input');
        inp.value = url;
        document.body.appendChild(inp);
        inp.select();
        document.execCommand('copy');
        document.body.removeChild(inp);
        flash('🔗 Link copied!', '#34d399');
      },
    );
  }, [roomId, flash]);

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleSave = useCallback(async () => {
    if (!isAuthenticated) {
      setAuthModalTab('register');
      setShowAuthModal(true);
      return;
    }
    // Authenticated — save current shapes as a board
    setSaving(true);
    try {
      const shapes = useCanvasStore.getState().shapes;
      const store = useCanvasStore.getState();

      // Create a new board with the current boardName
      const board = await api.createBoard(boardName);

      // Save shapes to it
      if (shapes.length > 0) {
        await api.saveBoardShapes(board.id, shapes as unknown as Record<string, unknown>[]);
      }

      // Switch room to the saved board
      store.setRoomId(board.id);

      // Reconnect WS to the board room with auth token
      socketService.disconnect();
      setBroadcastCallback((event, payload) => {
        socketService.send(event as Parameters<typeof socketService.send>[0], payload);
      });
      const token = api.getToken();
      socketService.connect(board.id, store.userId, token ?? undefined);

      // Refresh boards list
      const updatedBoards = await api.getBoards();
      setBoards(updatedBoards);

      // Update URL
      const url = new URL(window.location.href);
      url.searchParams.set('room', board.id);
      window.history.replaceState({}, '', url.toString());

      flash('💾 Board saved!', '#34d399');
    } catch (err) {
      console.error('Save failed:', err);
      flash('❌ Save failed', '#f87171');
    } finally {
      setSaving(false);
    }
  }, [isAuthenticated, flash, boardName]);

  // ── After auth success ─────────────────────────────────────────────────────
  const handleAuthSuccess = useCallback(() => {
    setShowAuthModal(false);
    const authUser = useAuthStore.getState().user;
    if (authUser) {
      useCanvasStore.getState().setUserId(authUser.id);
      useCanvasStore.getState().setUserName(authUser.username);
    }
    flash('✓ Logged in!', '#34d399');
  }, [flash]);

  // ── Login ──────────────────────────────────────────────────────────────────
  const handleLogin = useCallback(() => {
    setAuthModalTab('login');
    setShowAuthModal(true);
  }, []);

  // ── Open a saved board ─────────────────────────────────────────────────────
  const handleOpenBoard = useCallback(async (board: Board) => {
    try {
      const data = await api.getBoard(board.id);
      const shapes = (data.shapes || []) as unknown as Shape[];
      const store = useCanvasStore.getState();

      store.resetCanvas();
      store.setShapes(shapes);
      store.setRoomId(board.id);
      store.setBoardName(board.name);

      // Reconnect WS
      socketService.disconnect();
      setBroadcastCallback((event, payload) => {
        socketService.send(event as Parameters<typeof socketService.send>[0], payload);
      });
      const token = api.getToken();
      socketService.connect(board.id, store.userId, token ?? undefined);

      // Update URL
      const url = new URL(window.location.href);
      url.searchParams.set('room', board.id);
      window.history.replaceState({}, '', url.toString());

      setShowProfile(false);
      flash(`📋 Opened "${board.name}"`, '#60a5fa');
    } catch (err) {
      console.error('Failed to open board:', err);
      flash('❌ Failed to open board', '#f87171');
    }
  }, [flash]);

  // ── New Board ──────────────────────────────────────────────────────────────
  const handleNewBoard = useCallback((suppressFlash = false) => {
    const store = useCanvasStore.getState();
    const newRoomId = crypto.randomUUID();
    store.resetCanvas();
    store.setRoomId(newRoomId);

    socketService.disconnect();
    setBroadcastCallback((event, payload) => {
      socketService.send(event as Parameters<typeof socketService.send>[0], payload);
    });
    socketService.connect(newRoomId, store.userId);

    const url = new URL(window.location.href);
    url.searchParams.set('room', newRoomId);
    window.history.replaceState({}, '', url.toString());

    setShowProfile(false);
    if (!suppressFlash) {
      flash('✨ New board created', '#a78bfa');
    }
  }, [flash]);

  // ── Delete Board ───────────────────────────────────────────────────────────
  const handleDeleteBoard = useCallback(async (board: Board) => {
    const confirmDelete = window.confirm(`Are you sure you want to delete "${board.name}"?`);
    if (!confirmDelete) return;

    try {
      await api.deleteBoard(board.id);
      
      const updatedBoards = await api.getBoards();
      setBoards(updatedBoards);
      
      if (roomId === board.id) {
        handleNewBoard(true);
      }
      
      flash('🗑️ Board deleted', '#f87171');
    } catch (err) {
      console.error('Delete failed:', err);
      flash('❌ Delete failed', '#f87171');
    }
  }, [roomId, handleNewBoard, flash]);

  // ── Logout ─────────────────────────────────────────────────────────────────
  const handleLogout = useCallback(() => {
    logout();
    setShowProfile(false);
    useCanvasStore.getState().setUserName('Guest');
    handleNewBoard(true);
    flash('Logged out', '#94a3b8');
  }, [logout, handleNewBoard, flash]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      <div style={bar}>
        {/* Left Side: Board Name Display / Rename Input */}
        <div
          style={boardNameContainer}
          onClick={() => {
            if (!isEditingName) {
              setIsEditingName(true);
            }
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
            const icon = e.currentTarget.querySelector('.edit-icon') as HTMLElement;
            if (icon) icon.style.opacity = '0.8';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(15, 15, 25, 0.7)';
            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
            const icon = e.currentTarget.querySelector('.edit-icon') as HTMLElement;
            if (icon) icon.style.opacity = '0.4';
          }}
        >
          {isEditingName ? (
            <input
              type="text"
              style={boardNameInput}
              value={editNameValue}
              onChange={(e) => setEditNameValue(e.target.value)}
              onBlur={handleRename}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRename();
                if (e.key === 'Escape') {
                  setIsEditingName(false);
                  setEditNameValue(boardName);
                }
              }}
              autoFocus
            />
          ) : (
            <>
              <span style={boardNameText}>{boardName}</span>
              <span className="edit-icon" style={editIcon}>✏️</span>
            </>
          )}
        </div>

        {/* Right Side: Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
          {/* Invite */}
          <button
            style={btn('#a78bfa', 'rgba(167,139,250,0.10)', 'rgba(167,139,250,0.25)')}
            onClick={handleInvite}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(167,139,250,0.20)'; e.currentTarget.style.transform = 'scale(1.03)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(167,139,250,0.10)'; e.currentTarget.style.transform = 'none'; }}
            title="Copy invite link"
          >
            🔗 Invite
          </button>

          {/* Save */}
          <button
            style={{ ...btn('#34d399', 'rgba(52,211,153,0.10)', 'rgba(52,211,153,0.25)'), opacity: saving ? 0.6 : 1 }}
            onClick={handleSave}
            disabled={saving}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(52,211,153,0.20)'; e.currentTarget.style.transform = 'scale(1.03)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(52,211,153,0.10)'; e.currentTarget.style.transform = 'none'; }}
            title={isAuthenticated ? 'Save board' : 'Create account to save'}
          >
            💾 {saving ? 'Saving…' : 'Save'}
          </button>

          {/* Login / Profile */}
          {!isAuthenticated ? (
            <button
              style={btn('#e2e8f0', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.12)')}
              onClick={handleLogin}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.14)'; e.currentTarget.style.transform = 'scale(1.03)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.transform = 'none'; }}
              title="Login to your account"
            >
              👤 Login
            </button>
          ) : (
            <div ref={profileRef} style={{ position: 'relative' }}>
              <button
                style={{
                  ...btn('#e2e8f0', 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.12)'),
                  ...(showProfile ? { background: 'rgba(255,255,255,0.14)', borderColor: 'rgba(167,139,250,0.3)' } : {}),
                }}
                onClick={() => setShowProfile((p) => !p)}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.14)'; }}
                onMouseLeave={(e) => { if (!showProfile) e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; }}
              >
                <span style={{
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #a78bfa, #60a5fa)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 700,
                  color: '#fff',
                }}>
                  {(user?.username ?? 'G')[0].toUpperCase()}
                </span>
                {user?.username ?? 'Guest'}
                <span style={{ fontSize: 10, opacity: 0.5 }}>▾</span>
              </button>

              {/* Profile Dropdown */}
              {showProfile && (
                <div style={dropdownStyle}>
                  {/* User info */}
                  <div style={{
                    padding: '14px 16px 10px',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                  }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#e2e8f0' }}>
                      {user?.username}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b', marginTop: 2 }}>
                      ID: {user?.id?.slice(0, 8)}…
                    </div>
                  </div>

                  {/* Saved Boards */}
                  <div style={{
                    maxHeight: 200,
                    overflowY: 'auto',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                  }}>
                    <div style={{
                      padding: '8px 16px 4px',
                      fontSize: 10,
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: 1,
                      color: '#64748b',
                    }}>
                      Saved Boards
                    </div>
                    {boards.length === 0 ? (
                      <div style={{
                        padding: '10px 16px',
                        fontSize: 12,
                        color: '#475569',
                        fontStyle: 'italic',
                      }}>
                        No saved boards yet
                      </div>
                    ) : (
                      boards.map((b) => (
                        <div
                          key={b.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            width: '100%',
                            transition: 'background 0.15s ease',
                          }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                        >
                          <button
                            style={{
                              ...dropdownItem,
                              flex: 1,
                              paddingRight: 8,
                            }}
                            onClick={() => handleOpenBoard(b)}
                          >
                            📋 {b.name}
                          </button>
                          <button
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#94a3b8',
                              cursor: 'pointer',
                              padding: '8px 12px',
                              fontSize: 12,
                              transition: 'color 0.15s ease, transform 0.15s ease',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteBoard(b);
                            }}
                            onMouseEnter={(e) => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.transform = 'scale(1.1)'; }}
                            onMouseLeave={(e) => { e.currentTarget.style.color = '#94a3b8'; e.currentTarget.style.transform = 'none'; }}
                            title="Delete board"
                          >
                            🗑️
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Actions */}
                  <button
                    style={dropdownItem}
                    onClick={() => handleNewBoard()}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.06)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    <span style={{ marginRight: 6 }}>＋</span> New Board
                  </button>
                  <button
                    style={{ ...dropdownItem, color: '#f87171', borderTop: '1px solid rgba(255,255,255,0.06)' }}
                    onClick={handleLogout}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(248,113,113,0.08)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                  >
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div style={{
          ...toastStyle,
          color: toast.color,
          background: `${toast.color}18`,
          border: `1px solid ${toast.color}40`,
        }}>
          {toast.text}
        </div>
      )}

      {/* Auth Modal */}
      {showAuthModal && (
        <AuthModal
          defaultTab={authModalTab}
          onClose={() => setShowAuthModal(false)}
          onSuccess={handleAuthSuccess}
        />
      )}
    </>
  );
}
