# Fenmo — Expense Tracker

A production-quality full-stack expense tracking system with idempotent API, proper money handling, and a premium dark-theme UI.

## Quick Start

```bash
# 1. Install dependencies
cd backend
npm install

# 2. Start the server
npm start

# 3. Open in browser
# http://localhost:3000/index.html
```

The frontend is served as static files by the backend — no separate frontend server needed.

### Development Mode

```bash
npm run dev   # Auto-restarts on file changes (Node --watch)
```

### Running Tests

```bash
npm test      # Runs unit + integration tests
```

---

## Architecture

```
fenmo/
├── backend/
│   └── src/
│       ├── server.js           # Entry point
│       ├── app.js              # Express app factory (DI wiring)
│       ├── db.js               # SQLite connection + schema
│       ├── routes/             # Route definitions
│       ├── controllers/        # HTTP request/response handling
│       ├── services/           # Business logic + idempotency
│       ├── repositories/       # Database queries (prepared statements)
│       ├── middleware/         # Error handling + validation
│       ├── schemas/            # Zod validation schemas
│       └── utils/              # Money conversion helpers
├── frontend/
│   ├── index.html              # Semantic HTML5
│   ├── css/styles.css          # Design system + glassmorphism theme
│   └── js/
│       ├── app.js              # State management + orchestration
│       ├── api.js              # HTTP client with retry + idempotency
│       ├── components.js       # UI render functions
│       └── utils.js            # Formatting utilities
└── README.md
```

### Layered Architecture

The backend follows a strict **Controller → Service → Repository** pattern:

- **Routes** define endpoints and attach validation middleware
- **Controllers** are thin HTTP adapters — extract request data, call service, return response
- **Services** contain all business logic: idempotency, money conversion, aggregation
- **Repositories** execute raw SQL via prepared statements — the only layer that touches the DB
- **Middleware** handles cross-cutting concerns: validation (Zod), centralized error formatting

This separation ensures each layer is independently testable and replaceable.

---

## Design Decisions

### 1. SQLite with `better-sqlite3`

**Why:** Persistent, zero-config, single-file database. The synchronous API of `better-sqlite3` makes atomic transactions trivial — critical for idempotency where we must insert both an expense and its idempotency key atomically.

**Trade-off:** Not suitable for horizontal scaling (multi-server). For a single-server expense tracker, this is the right choice — it avoids the operational complexity of PostgreSQL/MySQL while providing full ACID compliance.

**Production PRAGMAs applied:**
- `WAL` mode — allows concurrent reads during writes
- `foreign_keys = ON` — enforces referential integrity
- `busy_timeout = 5000` — retries on lock instead of failing immediately
- `synchronous = NORMAL` — balanced safety/performance

### 2. Money as Integer Paise

**Why:** The spec explicitly warns against floating-point arithmetic. All amounts are stored as integer paise (1 INR = 100 paise). `₹150.50` is stored as `15050`.

**Conversion boundary:** `toPaise()` is called once when an expense is created, `fromPaise()` when it's returned to the client. Business logic never touches decimal amounts.

**Edge case:** `Math.round(amount * 100)` handles IEEE 754 quirks like `19.99 * 100 = 1998.9999...` → rounds to `1999`.

### 3. Idempotency Implementation

**Strategy:** `Idempotency-Key` HTTP header + SHA-256 request body hashing.

**Flow:**
1. Client generates a UUID and sends it as `Idempotency-Key` header
2. Server computes SHA-256 hash of the request body
3. Looks up the key in `idempotency_keys` table
4. If found with matching hash → return cached response (200)
5. If found with different hash → reject (422, key reuse with different payload)
6. If not found → create expense + store key in a single SQLite transaction

**Atomicity:** The expense insert and idempotency key insert happen in a single `better-sqlite3` transaction. If either fails, both roll back.

**Without key:** Requests without an idempotency key are always processed as new — this is by design, as the client explicitly opts into idempotency protection.

### 4. Frontend Resilience

- **Double-click prevention:** Form submit button is disabled during submission + state flag blocks re-entry
- **Client-side idempotency keys:** The API client generates a UUID per submission and reuses it across retries
- **Automatic retry:** Network failures trigger up to 3 retries with exponential backoff (500ms, 1s, 2s), all using the same idempotency key
- **Request timeout:** 10-second AbortController timeout prevents hanging requests
- **Loading/Error/Empty states:** Every UI state is explicitly handled

### 5. Vanilla JS Frontend

**Why:** The spec requires a "Frontend Web UI" — not a React/Vue/Angular app. Using vanilla JS demonstrates engineering judgment: we pick the simplest tool that meets the requirements. No build step, no bundle size, no framework churn.

The code is organized into modules (IIFE pattern): `FenmoUtils`, `FenmoAPI`, `FenmoComponents`, `FenmoApp` — providing the same separation of concerns as a framework, without the overhead.

---

## API Documentation

### POST /expenses

Create a new expense.

**Headers:**
- `Content-Type: application/json` (required)
- `Idempotency-Key: <uuid>` (optional, recommended)

**Request Body:**
```json
{
  "amount": 150.50,
  "category": "Food",
  "description": "Lunch at cafe",
  "date": "2025-04-15"
}
```

**Responses:**
- `201 Created` — new expense created
- `200 OK` — duplicate request (same idempotency key + same body)
- `400 Bad Request` — validation errors
- `422 Unprocessable Entity` — idempotency key reused with different body

### GET /expenses

Retrieve expenses with optional filtering and sorting.

**Query Parameters:**
- `category` (string) — filter by exact category match
- `sort` (string) — `date_desc` for newest-first ordering

**Response:**
```json
{
  "expenses": [{ "id": "...", "amount": 150.50, ... }],
  "total": 300.00,
  "summary": {
    "Food": { "count": 2, "total": 300.00 },
    "Transport": { "count": 1, "total": 50.00 }
  }
}
```

---

## Known Limitations

1. **No authentication** — all expenses are shared globally. In production, you'd add user accounts and scope expenses per user.
2. **No pagination** — all matching expenses are returned. For large datasets, cursor-based pagination would be needed.
3. **Single-server only** — SQLite doesn't support multi-server deployments. For horizontal scaling, migrate to PostgreSQL.
4. **No expense editing/deletion** — the spec only requires creation and listing. CRUD could be extended.
5. **Idempotency keys never expire** — in production, you'd add a TTL (e.g., 24 hours) and a cleanup job.
6. **No rate limiting** — should be added before public deployment.

---

## Testing

18 tests cover:

| Category | Tests |
|---|---|
| Expense creation | Valid data, negative amount, empty category, invalid date, zero amount, float precision |
| Idempotency | Same key + same body (200), same key + different body (422), no key (creates duplicates) |
| Listing | All expenses, filter by category, sort by date, combined filter+sort, empty results |
| Money utilities | toPaise, fromPaise, float edge cases, round-trip accuracy |

```bash
npm test
```
