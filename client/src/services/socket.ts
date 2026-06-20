import { useCanvasStore } from '../store/useCanvasStore';
import type { Shape } from '../types/shapes';

type WSEventType = 'SHAPE_ADD' | 'SHAPE_MOVE' | 'SHAPE_DELETE' | 'CURSOR_MOVE' | 'CURSOR_REMOVE' | 'BOARD_STATE';

interface WSEvent {
  event: WSEventType;
  roomId: string;
  userId: string;
  payload: any;
}

class SocketService {
  private ws: WebSocket | null = null;
  private url: string = '';
  private reconnectTimeout: number | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private messageQueue: WSEvent[] = [];
  private lastShapeMoveSentMap = new Map<string, number>();
  private storedToken: string | undefined = undefined;

  public connect(roomId: string, userId: string, token?: string) {
    if (this.ws) {
      this.disconnect();
    }

    this.storedToken = token;
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let wsUrl = import.meta.env.VITE_WS_BASE
      ? `${import.meta.env.VITE_WS_BASE}/ws/${roomId}?userId=${userId}`
      : `${wsProtocol}//${window.location.hostname}:8000/ws/${roomId}?userId=${userId}`;
    if (token) wsUrl += `&token=${encodeURIComponent(token)}`;
    this.url = wsUrl;
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log('WebSocket connection established.');
      this.reconnectAttempts = 0;
      this.flushQueue();
    };

    this.ws.onmessage = (event) => {
      try {
        const data: WSEvent = JSON.parse(event.data);
        this.handleIncomingEvent(data);
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    this.ws.onclose = (e) => {
      console.log(`WebSocket connection closed: ${e.reason}`);
      this.cleanup();
      this.attemptReconnect(roomId, userId, token);
    };

    this.ws.onerror = (err) => {
      console.error('WebSocket connection error:', err);
      if (this.ws) {
        this.ws.close();
      }
    };
  }

  public disconnect() {
    this.cleanup();
    if (this.ws) {
      // Clear event listeners before closing to avoid trigger reconnect loops
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
  }

  public send(event: WSEventType, payload: any) {
    const store = useCanvasStore.getState();
    const message: WSEvent = {
      event,
      roomId: store.roomId,
      userId: store.userId,
      payload,
    };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      if (event === 'SHAPE_MOVE') {
        const shapeId = payload.id;
        const isFinal = payload.changes?.isFinal || payload.isFinal;
        const now = Date.now();
        const lastSent = this.lastShapeMoveSentMap.get(shapeId) || 0;

        if (isFinal || now - lastSent > 33) { // 30fps or final update
          this.ws.send(JSON.stringify(message));
          this.lastShapeMoveSentMap.set(shapeId, now);
        }
      } else {
        this.ws.send(JSON.stringify(message));
      }
    } else {
      // Queue cursor events selectively (only keep latest cursor move to prevent flood)
      if (event === 'CURSOR_MOVE') {
        this.messageQueue = this.messageQueue.filter((msg) => msg.event !== 'CURSOR_MOVE');
      }
      this.messageQueue.push(message);
    }
  }

  private flushQueue() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    while (this.messageQueue.length > 0) {
      const msg = this.messageQueue.shift();
      if (msg) {
        this.ws.send(JSON.stringify(msg));
      }
    }
  }

  private cleanup() {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  private attemptReconnect(roomId: string, userId: string, token?: string) {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max WebSocket reconnect attempts reached.');
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 10000);
    console.log(`Reconnecting to WebSocket in ${delay}ms... (Attempt ${this.reconnectAttempts})`);

    this.reconnectTimeout = window.setTimeout(() => {
      this.connect(roomId, userId, token ?? this.storedToken);
    }, delay);
  }

  private handleIncomingEvent(data: WSEvent) {
    const store = useCanvasStore.getState();
    
    // Ignore events sent by ourselves
    if (data.userId === store.userId) return;

    switch (data.event) {
      case 'SHAPE_ADD': {
        const shape: Shape = data.payload;
        // Verify shape doesn't already exist before adding to store
        if (!store.shapes.some((s) => s.id === shape.id)) {
          store.addShapeLocal(shape);
        }
        break;
      }
      case 'SHAPE_MOVE': {
        const { id, changes } = data.payload;
        store.updateShapeLocal(id, changes);
        break;
      }
      case 'SHAPE_DELETE': {
        const id = data.payload.id;
        store.deleteShapeLocal(id);
        break;
      }
      case 'CURSOR_MOVE': {
        const { x, y, color, name } = data.payload;
        store.updateRemoteCursor(data.userId, { x, y, color, name });
        break;
      }
      case 'CURSOR_REMOVE': {
        store.removeRemoteCursor(data.userId);
        break;
      }
      case 'BOARD_STATE': {
        const shapes: Shape[] = data.payload.shapes || [];
        store.setShapes(shapes);
        break;
      }
      default:
        console.warn('Unknown WebSocket event received:', data.event);
    }
  }
}

export const socketService = new SocketService();
