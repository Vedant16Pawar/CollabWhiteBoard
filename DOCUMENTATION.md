# Collaborative Whiteboard (CollabWhiteBoard) — Technical Architecture & Build Guide

Welcome to the **CollabWhiteBoard** technical architecture and developer build guide. This document serves as a comprehensive reference manual for developers who want to build, understand, extend, or debug this collaborative whiteboard application. It explains every layer of the system in detail, from the database models to the Konva canvas rendering logic.

---

## Table of Contents
1. [Chapter 1: System Overview & Architecture](#chapter-1-system-overview--architecture)
2. [Chapter 2: Setup & Installation Guide](#chapter-2-setup--installation-guide)
3. [Chapter 3: Backend Deep-Dive](#chapter-3-backend-deep-dive)
4. [Chapter 4: Frontend Deep-Dive](#chapter-4-frontend-deep-dive)
5. [Chapter 5: Core Sync Protocols & Data Lifecycle](#chapter-5-core-sync-protocols--data-lifecycle)
6. [Chapter 6: Comprehensive Line-by-Line Code Walkthrough](#chapter-6-comprehensive-line-by-line-code-walkthrough)
7. [Chapter 7: Inter-File Connection Directory](#chapter-7-inter-file-connection-directory)
8. [Chapter 8: Production Deployment Guide](#chapter-8-production-deployment-guide)
9. [Chapter 9: 100% Free-Tier Cloud Deployment Guide](#chapter-9-100-free-tier-cloud-deployment-guide)

---

## Chapter 1: System Overview & Architecture

CollabWhiteBoard is a real-time, multi-user whiteboard application built using a modern full-stack web architecture.

```mermaid
graph TD
    Client1[React Client 1] <-->|WebSocket| Server[FastAPI Server]
    Client2[React Client 2] <-->|WebSocket| Server
    Server <-->|SQLAlchemy Async| DB[(SQLite Database)]
    Server <-->|Pub/Sub Channel| Redis[(Redis Server)]
```

### High-Level Architecture
- **Frontend**: A single-page React app using **Vite** as a bundler, **Konva.js** (via `react-konva`) for HTML5 canvas rendering, and **Zustand** for lightweight state management.
- **Backend**: A high-performance **FastAPI** application serving REST endpoints (for authentication and board storage) and standard WebSockets (for shape and cursor synchronization).
- **Database & Persistence**: **SQLite** serves as the persistent relational database, operated asynchronously via **SQLAlchemy** and **aiosqlite**.
- **Real-Time Scaling**: **Redis** is used as a Pub/Sub message broker to synchronize shape movements and mouse cursor coordinates across multiple server instances.

### Key Architectural Design Patterns

#### 1. The Local-Only vs. Broadcaster Sync Loop
To avoid infinite echo loops (e.g., Client A sends a shape move, Server broadcasts it back to Client A, which broadcasts it again), the client uses a two-tier action model:
- **Broadcaster Actions** (`addShape`, `updateShape`, `deleteShape`): Invoked during local drawing/editing. These modify local state and immediately queue a message to the WebSocket.
- **Local-Only Actions** (`addShapeLocal`, `updateShapeLocal`, `deleteShapeLocal`): Invoked by the WebSocket listener when a message is received from other clients. They update the canvas *without* triggering a WebSocket broadcast back.

#### 2. Graceful Connection Fallbacks
Real-time messaging leverages Redis Pub/Sub channels (one channel per whiteboard room). If the Redis server is unavailable, the FastAPI server automatically degrades to a **local in-memory broadcast manager**. This ensures the application remains functional even in single-node environments without Redis.

#### 3. Transient vs. Persistent State
- **Persistent State**: Shapes drawn on the board (`SHAPE_ADD`, `SHAPE_MOVE`, `SHAPE_DELETE`) are saved to the SQLite database.
- **Transient State**: Real-time cursor coordinates (`CURSOR_MOVE`) are only broadcasted to active peers and are never stored in the database.

---

## Chapter 2: Setup & Installation Guide

Follow these instructions to run the project locally on your system.

### Prerequisites
- **Node.js** (v18 or higher)
- **Python** (v3.10 or higher)
- **Redis** (optional, recommended for multi-instance scaling; the application falls back to local memory if Redis is absent)

---

### Backend Setup

1. **Navigate to the server directory:**
   ```bash
   cd server
   ```

2. **Create and activate a virtual environment:**
   - **Windows:**
     ```powershell
     python -m venv .venv
     .venv\Scripts\activate
     ```
   - **macOS/Linux:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```

3. **Install Python dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Verify Environment Variables:**
   Create a `.env` file (or set variables directly in your environment) if you want to override the default configurations in `src/config.py`.
   ```env
   REDIS_URL=redis://localhost:6379/0
   DATABASE_URL=sqlite+aiosqlite:///./collab.db
   HOST=127.0.0.1
   PORT=8000
   ```

5. **Start the FastAPI server:**
   ```bash
   uvicorn src.main:app --reload --port 8000
   ```
   On startup, SQLAlchemy will automatically inspect the database and generate the tables inside `collab.db`.

---

### Frontend Setup

1. **Navigate to the client directory:**
   ```bash
   cd client
   ```

2. **Install Node dependencies:**
   ```bash
   npm install
   ```

3. **Start the Vite development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## Chapter 3: Backend Deep-Dive

This chapter covers the backend codebase located in `server/src/`.

### 1. Database Configuration & Core Engine
- **[`config.py`](file:///c:/Projects/CollabWhiteBoard/server/src/config.py)**: Exposes configurations backed by environment variable fallbacks. Declares standard CORS origins, database paths, and security values.
- **[`database.py`](file:///c:/Projects/CollabWhiteBoard/server/src/database.py)**: Initializes the asynchronous SQLAlchemy engine (`sqlite+aiosqlite`) and sessionmaker.
  ```python
  engine = create_async_engine(config.DATABASE_URL)
  async_session = async_sessionmaker(engine, class_=AsyncSession)
  Base = declarative_base()
  ```
  It exposes `get_db()`, an async generator yielding DB sessions for API endpoints.

- **[`models.py`](file:///c:/Projects/CollabWhiteBoard/server/src/models.py)**: Outlines the SQLite table structures.
  ```mermaid
  erDiagram
      users ||--o{ boards : owns
      boards ||--o{ board_shapes : contains
      users {
          string id PK
          string username UNIQUE
          string password_hash
          datetime created_at
      }
      boards {
          string id PK
          string name
          string owner_id FK
          datetime created_at
          datetime updated_at
      }
      board_shapes {
          string id PK
          string board_id PK, FK
          json shape_data
          datetime created_at
          datetime updated_at
      }
  ```
  Note that `board_shapes` uses a **composite primary key** `(id, board_id)`. This allows shape updates to be keyed against both a shape's unique identifier and the room identifier.

---

## Chapter 4: Frontend Deep-Dive

This chapter covers the frontend codebase located in `client/src/`.

### 1. State Management & Stores
The client uses two Zustand stores:
- **[`useAuthStore.ts`](file:///c:/Projects/CollabWhiteBoard/client/src/store/useAuthStore.ts)**: Tracks user credentials and tokens.
  - `token`: Active JWT string.
  - `user`: Authenticated user object `{ id, username }`.
  - `login` / `register`: Calls the backend API and commits credentials.
  - `loadFromStorage`: Executed on startup to restore sessions from `localStorage`.
- **[`useCanvasStore.ts`](file:///c:/Projects/CollabWhiteBoard/client/src/store/useCanvasStore.ts)**: Manages local board state, viewport settings, and remote cursors.
  - `shapes`: Array of active shape structures.
  - `cursors`: Key-value registry of remote peer cursors `{ x, y, name, color }`.
  - `addShape` / `updateShape` / `deleteShape`: Broadcaster methods that modify state and fire `broadcastCallback` (connected to WebSocket).
  - `addShapeLocal` / `updateShapeLocal` / `deleteShapeLocal`: Local-only variants called by incoming WebSocket handlers to bypass loopbacks.

---

## Chapter 5: Core Sync Protocols & Data Lifecycle

To help you understand how everything connects, here are the step-by-step lifecycles of key interactions.

### 1. Complete Lifecycle of Drawing a Shape (e.g., Rectangle)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Canvas as Canvas.tsx
    participant Store as useCanvasStore.ts
    participant Socket as socket.ts
    participant Server as FastAPI Server
    participant DB as SQLite DB

    User->>Canvas: Mousedown on empty area
    Canvas->>Store: addShape(UUID, rect, width=0, height=0)
    Store->>Socket: broadcastCallback("SHAPE_ADD", data)
    Socket->>Server: WebSocket: SHAPE_ADD event
    Server->>DB: Async background task: insert into board_shapes

    User->>Canvas: Drag pointer
    Canvas->>Store: updateShape(UUID, { width, height }, isFinal=false)
    Store->>Socket: broadcastCallback("SHAPE_MOVE", isFinal=false)
    Note over Socket: Throttler drops packets if sent < 33ms ago
    Socket-->>Server: WebSocket: SHAPE_MOVE event
    Server->>DB: Async background task: merge changes into shape_data

    User->>Canvas: Mouseup
    Canvas->>Store: updateShape(UUID, changes, isFinal=true)
    Store->>Socket: broadcastCallback("SHAPE_MOVE", isFinal=true)
    Note over Socket: Bypasses throttler to guarantee final accuracy
    Socket->>Server: WebSocket: SHAPE_MOVE event
    Server->>DB: Async background task: save final properties
```

---

### 2. Multi-User Collaboration State Synchronization

When Client A draws on a board shared with Client B:

```mermaid
sequenceDiagram
    autonumber
    participant ClientA as Client A
    participant Server as FastAPI Server
    participant Redis as Redis Pub/Sub
    participant ClientB as Client B

    ClientA->>Server: WebSocket: send(SHAPE_ADD)
    Server->>Redis: Publish to channel "roomId"
    Redis->>Server: Receive broadcast on channel "roomId"
    Server->>ClientB: Send WS message (SHAPE_ADD)
    ClientB->>ClientB: Invoke addShapeLocal()
    Note over ClientB: Renders shape on screen. Does not broadcast.
```

---

### 3. Board Saving & Room Upgrades

When a new Guest enters the site, draws shapes, and saves the board:

1. **Vite Application Load**: 
   - A random `roomId` is generated and appended to the URL query string (`?room=guest-id-xyz`).
   - The user draws shapes anonymously. The WebSocket connects to `ws://localhost:8000/ws/guest-id-xyz?userId=Guest`.
   - The backend accepts connections but skips database writes on shape additions because no board with ID `guest-id-xyz` exists.

2. **Save Triggered**:
   - The user clicks **Save**. If not logged in, the `AuthModal` prompts for signup/login.
   - Upon authentication, the client calls `POST /api/boards` with the desired name.
   - The server creates a board row in the database and generates a permanent `board_uuid`.
   - The client calls `PUT /api/boards/{board_uuid}/shapes` to bulk upload all shapes currently in memory.

3. **Room Re-Connection**:
   - The client store updates `roomId` to `board_uuid`.
   - The active WebSocket connection is terminated and re-opened at `ws://localhost:8000/ws/{board_uuid}?token={jwt}`.
   - The browser URL query string is updated to `?room={board_uuid}` using HTML5 `history.replaceState()`.
   - The board is now fully saved, persisted, and ready for collaborative sync.

---

## Chapter 6: Comprehensive Line-by-Line Code Walkthrough

This chapter details the concepts and execution of every single source file in the application, explaining what each line of code accomplishes.

*(Refer to previous versions of Chapter 6 for line-by-line file details).*

---

## Chapter 7: Inter-File Connection Directory

This map lists the dependencies and relationships between files in the project.

*(See diagrams in previous chapters).*

---

## Chapter 8: Production Deployment Guide

*(See Chapter 8 for Docker Compose orchestrations).*

---

## Chapter 9: 100% Free-Tier Cloud Deployment Guide

This chapter walks through how to host the complete application on cloud platforms utilizing **100% free-tier services**.

### Production Stack Overview
To avoid database resets (which occur on Render's free ephemeral container storage) and maintain zero cost, we divide services as follows:
- **Frontend Hosting**: **Vercel** (Free Static CDN hosting - always active, no sleep cycles).
- **Backend API**: **Render** (Free Web Service - spins down after 15 mins of inactivity).
- **Persistent Database**: **Neon.tech** (Free permanent Serverless PostgreSQL database - 0$ tier).
- **Redis message broker**: **Upstash** (Free serverless Redis, up to 10k messages/day - perfect for mouse coordinates sync).

---

### Step 1: Set Up the Persistent Database on Neon.tech
Render's free tier does not support persistent file storage, meaning an SQLite file would reset on restarts. We resolve this by using a free, persistent PostgreSQL database hosted on Neon.

1.  Go to [Neon.tech](https://neon.tech/) and create a free account.
2.  Create a new project (e.g. `collab-whiteboard-db`) and select the PostgreSQL version.
3.  Once created, copy the **Connection String** from your dashboard. It will look like this:
    `postgres://alex:pwd@ep-blue-sky-12345.us-east-2.aws.neon.tech/neondb?sslmode=require`
4.  **SQLAlchemy Async Requirement**: Since the backend runs database queries asynchronously via SQLAlchemy, you must modify the scheme prefix from `postgres://` to **`postgresql+asyncpg://`**.
    *   *Modified Connection String*:
        `postgresql+asyncpg://alex:pwd@ep-blue-sky-12345.us-east-2.aws.neon.tech/neondb?sslmode=require`

---

### Step 2: Set Up Serverless Redis on Upstash
Because we need Redis to synchronize WebSocket messages across client instances, we deploy a serverless Redis node on Upstash.

1.  Navigate to [Upstash Console](https://console.upstash.com/) and register a free account.
2.  Click **Create Database**, select a region near your database, and create the instance.
3.  In your dashboard, scroll down to **Endpoint** and copy the Redis URL string:
    `redis://default:password-string@us1-fine-frog-12345.upstash.io:6379`
    *(Upstash allows up to 10,000 commands daily, which easily supports private development whiteboards).*

---

### Step 3: Deploy the FastAPI Backend on Render
Render will host the FastAPI server code and link it to the Neon database and Upstash Redis broker.

1.  Push your code repository to **GitHub**.
2.  Go to [Render.com](https://render.com/), sign up, and create a new **Web Service**.
3.  Connect your GitHub repository.
4.  Configure the service parameters:
    *   **Name**: `collab-whiteboard-backend`
    *   **Root Directory**: `server`
    *   **Runtime**: `Python`
    *   **Build Command**: `pip install -r requirements.txt`
    *   **Start Command**: `uvicorn src.main:app --host 0.0.0.0 --port $PORT`
    *   **Instance Type**: `Free` (0$/month)
5.  Open **Environment Variables** and add the following keys:
    *   `DATABASE_URL` = `postgresql+asyncpg://alex:pwd@ep-blue-sky-12345.us-east-2.aws.neon.tech/neondb?sslmode=require` (Your Neon connection string)
    *   `REDIS_URL` = `redis://default:password-string@us1-fine-frog-12345.upstash.io:6379` (Your Upstash endpoint)
    *   `JWT_SECRET` = `choose-a-long-cryptographic-hex-string` (Secures session tokens)
    *   `CORS_ORIGINS` = `["https://collab-whiteboard-frontend.vercel.app"]` (Your Vercel URL - configure this *after* deploying the frontend)
6.  Click **Deploy**. Render will build the virtual environment and start the API.
7.  Once deployed, copy your Render web service URL (e.g. `https://collab-whiteboard-backend.onrender.com`).

---

### Step 4: Deploy the React Frontend on Vercel
Vercel compiles the Vite React application and distributes the static bundle files.

1.  Navigate to [Vercel.com](https://vercel.com/) and link your GitHub account.
2.  Create a **New Project** and import your GitHub repository.
3.  Configure the build configuration:
    *   **Root Directory**: `client`
    *   **Framework Preset**: `Vite`
    *   **Build Command**: `npm run build`
    *   **Output Directory**: `dist`
4.  Open the **Environment Variables** accordion and add these variables so the compiled frontend points to your Render backend:
    *   `VITE_API_BASE` = `https://collab-whiteboard-backend.onrender.com` (Your Render backend URL)
    *   `VITE_WS_BASE` = `wss://collab-whiteboard-backend.onrender.com` (Your Render backend URL, replacing `https://` with `wss://`)
5.  Click **Deploy**. Vercel will install dependencies, build the static assets, and issue a free custom domain URL (e.g. `https://collab-whiteboard-frontend.vercel.app`).
6.  *Important final step*: Copy this Vercel domain URL, return to your Render dashboard, and update the `CORS_ORIGINS` environment variable array to include this domain so the backend allows requests from it.
