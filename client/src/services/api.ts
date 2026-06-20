// ── REST API Client for CollabWhiteBoard FastAPI Backend ──────────────────────

const API_BASE = import.meta.env.VITE_API_BASE || `${window.location.protocol}//${window.location.hostname}:8000`;

// ── Token helpers ────────────────────────────────────────────────────────────

function getToken(): string | null {
  return localStorage.getItem('collab_token');
}

function setToken(token: string): void {
  localStorage.setItem('collab_token', token);
}

function clearToken(): void {
  localStorage.removeItem('collab_token');
}

// ── Generic request wrapper ──────────────────────────────────────────────────

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Request failed');
  }

  if (res.status === 204) {
    return null as unknown as T;
  }

  return res.json() as Promise<T>;
}

// ── Auth Endpoints ───────────────────────────────────────────────────────────

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: { id: string; username: string };
}

export interface MeResponse {
  id: string;
  username: string;
}

export async function register(username: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function login(username: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function getMe(): Promise<MeResponse> {
  return apiRequest<MeResponse>('/api/auth/me');
}

// ── Board Endpoints ──────────────────────────────────────────────────────────

export interface Board {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface BoardDetail extends Board {
  shapes: Array<Record<string, unknown>>;
}

export async function getBoards(): Promise<Board[]> {
  return apiRequest<Board[]>('/api/boards');
}

export async function createBoard(name: string): Promise<Board> {
  return apiRequest<Board>('/api/boards', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function getBoard(id: string): Promise<BoardDetail> {
  return apiRequest<BoardDetail>(`/api/boards/${id}`);
}

export async function deleteBoard(id: string): Promise<void> {
  await apiRequest<void>(`/api/boards/${id}`, { method: 'DELETE' });
}

export async function saveBoardShapes(boardId: string, shapes: Record<string, unknown>[]): Promise<{ saved: number }> {
  return apiRequest<{ saved: number }>(`/api/boards/${boardId}/shapes`, {
    method: 'PUT',
    body: JSON.stringify(shapes),
  });
}

export async function renameBoard(boardId: string, name: string): Promise<Board> {
  return apiRequest<Board>(`/api/boards/${boardId}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  });
}

export { getToken, setToken, clearToken };
