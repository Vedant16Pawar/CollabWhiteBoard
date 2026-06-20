import { useEffect, useCallback } from 'react';
import { Canvas } from './components/Canvas/Canvas';
import { Toolbar } from './components/Toolbar/Toolbar';
import { HeaderBar } from './components/HeaderBar/HeaderBar';
import { useCanvasStore, setBroadcastCallback } from './store/useCanvasStore';
import { useAuthStore } from './store/useAuthStore';
import { socketService } from './services/socket';
import type { Tool } from './types/shapes';
import './index.css';

// ── Keyboard shortcut map ────────────────────────────────────────────────────

const SHORTCUT_MAP: Record<string, Tool> = {
  v: 'select',
  e: 'eraser',
  p: 'pencil',
  r: 'rect',
  c: 'circle',
  a: 'arrow',
  t: 'text',
};

// ── App ──────────────────────────────────────────────────────────────────────

function App() {
  const setTool = useCanvasStore((s) => s.setTool);
  const deleteShape = useCanvasStore((s) => s.deleteShape);

  // ── Connect WebSocket on mount (anonymous — no auth required) ────────────
  useEffect(() => {
    const { roomId, userId } = useCanvasStore.getState();

    // Wire up the broadcast callback so store actions send over WS
    setBroadcastCallback((event, payload) => {
      socketService.send(event as Parameters<typeof socketService.send>[0], payload);
    });

    // Connect to the room (anonymous — no token)
    socketService.connect(roomId, userId);

    // Update URL so it's shareable
    const url = new URL(window.location.href);
    if (!url.searchParams.has('room')) {
      url.searchParams.set('room', roomId);
      window.history.replaceState({}, '', url.toString());
    }

    // Try to restore auth session in background (doesn't block canvas)
    void useAuthStore.getState().loadFromStorage().then(() => {
      const state = useAuthStore.getState();
      if (state.isAuthenticated && state.user) {
        useCanvasStore.getState().setUserId(state.user.id);
        useCanvasStore.getState().setUserName(state.user.username);
      }
    });

    return () => {
      socketService.disconnect();
    };
  }, []);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const tool = SHORTCUT_MAP[e.key.toLowerCase()];
      if (tool) {
        e.preventDefault();
        setTool(tool);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        const selectedId = useCanvasStore.getState().selectedShapeId;
        if (selectedId) {
          e.preventDefault();
          deleteShape(selectedId);
        }
      }

      if (e.key === 'Escape') {
        useCanvasStore.getState().setSelectedShapeId(null);
        setTool('select');
      }
    },
    [setTool, deleteShape],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // ── Render — always the canvas ───────────────────────────────────────────
  return (
    <div className="app-container">
      <Toolbar />
      <HeaderBar />
      <div className="canvas-area">
        <Canvas />
      </div>
    </div>
  );
}

export default App;
