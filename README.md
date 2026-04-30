# Fenmo Expense Tracker

A full-stack expense tracking system with a minimal and responsive vanilla JavaScript frontend.

## Quick Start

1. Install dependencies

```bash
cd backend
npm install
```

2. Start the server

```bash
npm start
```

3. Open the application
   Navigate to http://localhost:3000 in your browser.

The frontend is served directly by the backend as static files. No separate frontend dev server is required.

### Development and Testing

- Run `npm run dev` to start the server with automatic restarts on file changes.
- Run `npm test` to execute the full integration and unit test suite.

## Architecture Overview

The backend uses Node.js and Express, following a strict Controller -> Service -> Repository pattern.

- Controllers handle HTTP transport and delegation.
- Services contain core business logic and idempotency.
- Repositories handle database interactions via prepared statements.
- Middleware handles cross-cutting concerns like Zod validation and error formatting.

The frontend is built with pure HTML, CSS variables for theming, and Vanilla JavaScript structured into functional modules (Utils, API, Components, App) to provide single-page application (SPA) responsiveness without framework overhead.

## Key Design Decisions

1. SQLite with better-sqlite3: SQLite for persistent, zero-configuration data storage. The synchronous nature of better-sqlite3 makes it trivial to execute atomic transactions, which is critical for inserting expenses and idempotency keys simultaneously. Write-Ahead Logging (WAL) to support concurrent reads.
2. Money as Integer Paise: Floating-point arithmetic is problematic for financial data. All amounts are converted to integer paise (1 INR = 100 paise) upon entering the service layer and only converted back to decimals when returning data to the client.
3. Idempotency: The API enforces idempotency for expense creation using client-generated UUIDs and request body SHA-256 hashing. This prevents accidental duplicate charges during network retries.
4. Vanilla JavaScript Frontend: To minimize complexity and bundle size, the UI was built without heavy frameworks. The code is modularized, utilizes event delegation, and manages state globally to replicate SPA behavior.
5. Decoupled Pagination: Database queries are explicitly separated into a stats query (for grand totals) and a limited data query (for page rows). This ensures dashboard numbers remain accurate regardless of which page the user is viewing.

## Trade-offs Due to Timebox

1. In-Memory Idempotency Keys: The idempotency keys are stored in the SQLite database but never expire. In a production system with more time, a cleanup cron job or TTL mechanism would be implemented to prevent the table from growing indefinitely.
2. Hardcoded Currency: The system currently assumes all transactions are in INR. Multi-currency support and dynamic exchange rates were omitted to focus on core stability.
3. Single User System: Authentication and authorization (e.g., JWTs, user scoping) were skipped. All expenses are currently shared globally.

## Intentionally Omitted

1. Expense Editing (PUT): While deletion (DELETE) was implemented, editing existing expenses introduces complex state management (e.g., how editing affects idempotency and caching). This was intentionally left out.
2. Multi-Server Scaling: SQLite is single-file and does not support horizontal scaling across multiple application servers. Migrating to PostgreSQL would be required if traffic scales beyond a single instance's capacity.
3. Complex Bundling: Webpack/Vite and CSS preprocessors (SASS) were intentionally avoided. Modern browser support for ES Modules and CSS Custom Properties made them unnecessary for a project of this scale.

## API Documentation

### `POST /expenses`
Create a new expense. Supports idempotency to prevent duplicate charges.

**Request:**
```bash
curl -X POST http://localhost:3000/expenses \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 123e4567-e89b-12d3-a456-426614174000" \
  -d '{
    "amount": 150.50,
    "category": "Food",
    "description": "Lunch with team",
    "date": "2025-05-01"
  }'
```

**Response (201 Created):**
```json
{
  "id": "a1b2c3d4-e5f6-7890-1234-56789abcdef0",
  "amount": 150.50,
  "category": "Food",
  "description": "Lunch with team",
  "date": "2025-05-01",
  "created_at": "2026-05-01T12:00:00.000Z"
}
```

### `GET /expenses`
Retrieve a paginated list of expenses with global statistics.

**Request:**
```bash
curl "http://localhost:3000/expenses?category=Food&page=1&limit=10&sort=date_desc"
```

**Response (200 OK):**
```json
{
  "expenses": [
    {
      "id": "a1b2c3d4-e5f6-7890-1234-56789abcdef0",
      "amount": 150.50,
      "category": "Food",
      "description": "Lunch with team",
      "date": "2025-05-01",
      "created_at": "2026-05-01T12:00:00.000Z"
    }
  ],
  "total": 150.50,
  "summary": {
    "Food": { "total": 150.50, "count": 1 }
  },
  "pagination": {
    "page": 1,
    "limit": 10,
    "totalItems": 1,
    "totalPages": 1
  }
}
```

### `DELETE /expenses/:id`
Delete a specific expense.

**Request:**
```bash
curl -X DELETE http://localhost:3000/expenses/a1b2c3d4-e5f6-7890-1234-56789abcdef0
```

**Response (204 No Content):**
*(No body)*

### `GET /expenses/export`
Download the currently filtered list of expenses as a CSV file.

**Request:**
```bash
curl -O -J "http://localhost:3000/expenses/export?category=Food"
```
