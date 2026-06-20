import { create } from 'zustand';
import type { Shape, Tool, StageConfig } from '../types/shapes';

export interface RemoteCursor {
  x: number;
  y: number;
  color: string;
  name: string;
}

interface CanvasState {
  // Room & User identity
  roomId: string;
  userId: string;
  userColor: string;
  userName: string;
  boardName: string;

  // Local canvas state
  shapes: Shape[];
  selectedShapeId: string | null;

  // Viewport
  tool: Tool;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  fontSize: number;
  stageConfig: StageConfig;

  // Remote cursors
  cursors: Record<string, RemoteCursor>;

  // Broadcaster actions
  addShape: (shape: Shape) => void;
  updateShape: (id: string, changes: Partial<Shape>, isFinal?: boolean) => void;
  deleteShape: (id: string) => void;

  // Local-only mutations (used by WebSocket service to avoid loops)
  addShapeLocal: (shape: Shape) => void;
  updateShapeLocal: (id: string, changes: Partial<Shape>) => void;
  deleteShapeLocal: (id: string) => void;
  setShapes: (shapes: Shape[]) => void;

  // Remote Cursor actions
  updateRemoteCursor: (userId: string, cursor: RemoteCursor) => void;
  removeRemoteCursor: (userId: string) => void;

  // Identity & room actions
  setRoomId: (id: string) => void;
  setUserId: (id: string) => void;
  setUserName: (name: string) => void;
  setBoardName: (name: string) => void;
  resetCanvas: () => void;

  // Local settings & UI actions
  setSelectedShapeId: (id: string | null) => void;
  setTool: (tool: Tool) => void;
  setStrokeColor: (color: string) => void;
  setFillColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setFontSize: (size: number) => void;
  setStageConfig: (config: Partial<StageConfig>) => void;
}

// Curated colors for participant cursors
const CURSOR_COLORS = [
  '#f472b6', // Pink
  '#a78bfa', // Purple
  '#60a5fa', // Blue
  '#34d399', // Green
  '#fbbf24', // Yellow
  '#fb923c', // Orange
  '#f87171', // Red
];

const randomColor = CURSOR_COLORS[Math.floor(Math.random() * CURSOR_COLORS.length)];

// Generate a random UUID for anonymous sessions
const generateId = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

// Read room from URL or generate a new one
const getInitialRoomId = (): string => {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    if (room) return room;
  }
  return generateId();
};

// Dynamic callback to inject WebSocket broadcasting without circular dependency
let broadcastCallback: ((event: string, payload: any) => void) | null = null;

export const setBroadcastCallback = (cb: (event: string, payload: any) => void) => {
  broadcastCallback = cb;
};

export const useCanvasStore = create<CanvasState>()((set) => ({
  // Identity — initialized with random values for anonymous sessions
  roomId: getInitialRoomId(),
  userId: generateId(),
  userColor: randomColor,
  userName: 'Guest',
  boardName: 'Temporary Board',

  // Canvas
  shapes: [],
  selectedShapeId: null,
  tool: 'select',
  strokeColor: '#e2e8f0',
  fillColor: 'transparent',
  strokeWidth: 2,
  fontSize: 18,
  stageConfig: { x: 0, y: 0, scale: 1 },

  // Cursors
  cursors: {},

  // ─── Broadcaster Actions (apply locally and send to WebSocket) ───
  addShape: (shape) => {
    set((state) => {
      const exists = state.shapes.some((s) => s.id === shape.id);
      if (exists) return state;
      return { shapes: [...state.shapes, shape] };
    });
    if (broadcastCallback) {
      broadcastCallback('SHAPE_ADD', shape);
    }
  },

  updateShape: (id, changes, isFinal = false) => {
    set((state) => ({
      shapes: state.shapes.map((s) =>
        s.id === id ? { ...s, ...changes, attrs: { ...s.attrs, ...changes.attrs } } : s
      ),
    }));
    if (broadcastCallback) {
      broadcastCallback('SHAPE_MOVE', { id, changes, isFinal });
    }
  },

  deleteShape: (id) => {
    set((state) => ({
      shapes: state.shapes.filter((s) => s.id !== id),
      selectedShapeId: state.selectedShapeId === id ? null : state.selectedShapeId,
    }));
    if (broadcastCallback) {
      broadcastCallback('SHAPE_DELETE', { id });
    }
  },

  // ─── Local-Only Actions (invoked when receiving WebSocket messages) ───
  addShapeLocal: (shape) =>
    set((state) => ({ shapes: [...state.shapes, shape] })),

  updateShapeLocal: (id, changes) =>
    set((state) => ({
      shapes: state.shapes.map((s) =>
        s.id === id ? { ...s, ...changes, attrs: { ...s.attrs, ...changes.attrs } } : s
      ),
    })),

  deleteShapeLocal: (id) =>
    set((state) => ({
      shapes: state.shapes.filter((s) => s.id !== id),
      selectedShapeId: state.selectedShapeId === id ? null : state.selectedShapeId,
    })),

  setShapes: (shapes) => set({ shapes }),

  // ─── Remote Cursor Actions ───
  updateRemoteCursor: (uid, cursor) =>
    set((state) => ({
      cursors: {
        ...state.cursors,
        [uid]: cursor,
      },
    })),

  removeRemoteCursor: (uid) =>
    set((state) => {
      const updated = { ...state.cursors };
      delete updated[uid];
      return { cursors: updated };
    }),

  // ─── Identity & Room ───
  setRoomId: (id) => set({ roomId: id }),
  setUserId: (id) => set({ userId: id }),
  setUserName: (name) => set({ userName: name }),
  setBoardName: (name) => set({ boardName: name }),
  resetCanvas: () =>
    set({
      shapes: [],
      selectedShapeId: null,
      cursors: {},
      tool: 'select',
      stageConfig: { x: 0, y: 0, scale: 1 },
      boardName: 'Temporary Board',
    }),

  // ─── Local Settings & UI ───
  setSelectedShapeId: (id) => set({ selectedShapeId: id }),
  setTool: (tool) => set({ tool, selectedShapeId: null }),
  setStrokeColor: (color) => set({ strokeColor: color }),
  setFillColor: (color) => set({ fillColor: color }),
  setStrokeWidth: (width) => set({ strokeWidth: width }),
  setFontSize: (size) => set({ fontSize: size }),
  setStageConfig: (config) =>
    set((state) => ({
      stageConfig: { ...state.stageConfig, ...config },
    })),
}));
