# Library Management System

A full-stack library app. The NestJS + Prisma + PostgreSQL (Neon) backend provides a book catalog, JWT authentication with roles, borrow requests with late fines, and space bookings. A React client lets patrons browse, search, request books and book spaces, and lets librarians manage requests and bookings.

## Tech Stack

- **API:** NestJS (TypeScript, ES modules), Prisma 6 ORM, PostgreSQL hosted on Neon
- **Auth:** JWT (`@nestjs/jwt`, `passport-jwt`), passwords hashed with bcrypt (`bcryptjs`)
- **Validation and limits:** `class-validator`, `@nestjs/throttler`
- **Client:** React, Vite, React Router

## Getting Started

### API

```bash
cd api
npm install
```

1. Create a `.env` file in `api/` (see `api/.env.example`) and set:
   - `DATABASE_URL`: your Neon connection string. Use the **direct** connection (not the `-pooler` host) so migrations work reliably.
   - `JWT_SECRET`: a long random string, for example from `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
2. Apply the migrations and generate the Prisma client:

   ```bash
   npx prisma migrate dev
   ```

3. Seed the database:

   ```bash
   npx prisma db seed
   ```

4. Start the API (runs on <http://localhost:3000>):

   ```bash
   npm run start:dev
   ```

Prisma settings (schema path, migrations path, seed command, `DATABASE_URL`) live in `api/prisma.config.ts`. The seed script is `api/prisma/seed.ts`, run with `tsx`. To browse the data: `npx prisma studio`.

### Client

```bash
cd client
npm install
npm run dev
```

The client runs on <http://localhost:5173> and reads the API address from `client/.env` (`VITE_API_URL`, default `http://localhost:3000`). That file holds only a public URL, so it is committed on purpose.

### Verifying it works

With the API running, from `api/`:

```bash
npx vitest run                    # unit tests (fine calculator)
node scripts/verify.mjs           # catalog, auth and roles checks
node scripts/verify-week5.mjs     # borrow requests, spaces and bookings checks
```

## Data Model

| Model | Purpose | Key fields |
| --------------- | --------- | ------------ |
| User | A person using the library | `email` (unique), `name`, `password` (bcrypt hash), `role` (`PATRON` or `LIBRARIAN`) |
| Genre | A category of books | `name` (unique) |
| Book | A catalog entry | `title`, `author`, `isbn` (unique), `totalCopies`, `genreId` (FK to Genre) |
| Review | A user's rating of a book | `rating`, `comment`, `bookId`, `userId` |
| BorrowRequest | A patron's request to borrow one book | `status` (`PENDING`, `APPROVED`, `REJECTED`, `RETURNED`), `dueDate`, `returnedAt`, `fineAmount` |
| Space | A bookable room or area | `name` (unique), `capacity` |
| Booking | A reserved time slot in a space | `spaceId`, `userId`, `startTime`, `endTime`, `status` (`CONFIRMED` or `CANCELLED`) |

The seed script inserts 4 genres (Science Fiction, Fantasy, Mystery, Non-Fiction), 16 books (4 per genre), 2 users, 1 review, and 5 spaces. It uses `upsert`, so it is safe to run more than once.

## Schema Decisions

**Why Book references Genre instead of embedding it.**
Genre is its own table, and each Book stores a `genreId` foreign key with a Prisma `@relation`, rather than copying the genre name into every book row.

- **Single source of truth:** renaming a genre ("Sci-Fi" to "Science Fiction") is one row update, not an update across every book.
- **No inconsistency:** free-text genres drift ("Mystery", "mystery ", "Mysteries"). A foreign key guarantees every book points to a genre that exists.
- **Efficient queries:** "all books in a genre" or "book count per genre" are indexed joins on `genreId` instead of scans over duplicated strings.
- **Genres are independent entities:** they can exist before any book does, and can later hold their own data (description, slug) without changing Book.
- **Database-enforced integrity:** the database rejects a Book with an invalid `genreId`, no matter which code path writes it.

Other decisions:

- `Role` is an enum (`PATRON`, `LIBRARIAN`), so invalid roles are impossible at the database level. It defaults to `PATRON` (least privilege).
- `Book.isbn` and `User.email` are `@unique` natural identifiers.
- `User.password` stores only a bcrypt hash, never the plain password.
- `Review` has `@@unique([bookId, userId])`, so a user can review a book only once, and it cascades on delete so removing a book or user cleans up their reviews.
- `PrismaService` extends `PrismaClient` and connects in `onModuleInit()`; `PrismaModule` is global so any module can inject it.
- **Borrow requests are one row per book** (not one row holding a list), so each book can be approved, returned and fined independently. `BorrowStatus` is an enum, and the service only allows `PENDING` to `APPROVED` or `REJECTED`, and `APPROVED` to `RETURNED`.
- **Fines are money, so `fineAmount` is `Decimal(10, 2)`** rather than a float, which avoids rounding drift. The amount is computed on the server by the pure `calculateFine` function, never trusted from the client.
- **Bookings store exact start and end timestamps.** Two bookings overlap when each starts before the other ends, so a booking ending at 11:00 and another starting at 11:00 do not conflict. The overlap check and the insert run in one serializable transaction, so two simultaneous requests cannot both claim the same slot.
- Deleting a user cascades to their requests and bookings, but a Book that has borrow history cannot be deleted, so loan records are never lost.

## API Overview

A Postman collection for the Week 2 endpoints is in [`docs/postman_collection.json`](docs/postman_collection.json). Run **Login (librarian)** first: it saves the JWT into a collection variable that the other requests use.

### Auth

| Method | Route | Access | Description |
| -------- | ------- | -------- | ------------- |
| POST | `/auth/register` | Public | Create an account (always a `PATRON`) |
| POST | `/auth/login` | Public, rate-limited | Returns `{ "access_token": "<jwt>" }` |
| GET | `/users/profile` | Any logged-in user | Returns the authenticated user, read from `req.user` |

### Genres

| Method | Route | Access |
| -------- | ------- | -------- |
| GET | `/genres`, `/genres/:id` | Public |
| POST | `/genres` | LIBRARIAN |
| PATCH | `/genres/:id` | LIBRARIAN |
| DELETE | `/genres/:id` | LIBRARIAN |

Deleting a genre that still has books returns `409 Conflict`.

### Books

| Method | Route | Access |
| -------- | ------- | -------- |
| GET | `/books`, `/books/:id` | Public |
| POST | `/books` | LIBRARIAN |
| PATCH | `/books/:id` | LIBRARIAN |
| DELETE | `/books/:id` | LIBRARIAN |

`GET /books` supports these query parameters (all optional, combinable):

| Param | Meaning |
| ------- | --------- |
| `genreId` | Only books in this genre |
| `search` | Case-insensitive match on title **or** author |
| `page` | Page number, default `1` |
| `limit` | Page size, default `10`, maximum `100` |

Example: `GET /books?genreId=1&search=le guin&page=1&limit=5`. The response is `{ "data": [...], "meta": { "total", "page", "limit", "totalPages" } }`.

### Borrow requests

| Method | Route | Access | Description |
| -------- | ------- | -------- | ------------- |
| POST | `/borrow-requests` | Logged in | Body `{ "bookIds": [1, 2] }` (the reading list). Creates one `PENDING` request per book. |
| GET | `/borrow-requests/mine` | Logged in | The caller's own requests |
| GET | `/borrow-requests?status=PENDING` | LIBRARIAN | All requests, optionally filtered by status |
| PATCH | `/borrow-requests/:id` | LIBRARIAN | Body `{ "status": "APPROVED" \| "REJECTED" \| "RETURNED" }` |

Rules: up to 10 books per request; a patron cannot hold two open requests for the same book (`409`); approving sets a 14-day due date and requires a free copy; marking a request `RETURNED` records the return time and **automatically calculates the late fine** (0.50 per started day after the due date). These constants live at the top of `api/src/borrow-requests/borrow-requests.service.ts`.

### Spaces and bookings

| Method | Route | Access | Description |
| -------- | ------- | -------- | ------------- |
| GET | `/spaces` | Public | The bookable spaces |
| POST | `/bookings` | Logged in | Body `{ spaceId, startTime, endTime }` as ISO timestamps |
| GET | `/bookings/mine` | Logged in | The caller's own bookings |
| GET | `/bookings` | LIBRARIAN | All bookings |
| PATCH | `/bookings/:id/cancel` | Owner or LIBRARIAN | Cancel a booking and free its slot |

Rules: a booking cannot start in the past, must end after it starts, and can last at most 4 hours. An overlapping booking in the same space returns `409 Conflict`.

## Authentication & Authorization

- **Passwords** are hashed with bcrypt (10 salt rounds) before saving. Login returns the same "Invalid email or password" error for an unknown email and a wrong password, so accounts can't be probed.
- **JWTs** carry the user's id, email, and role, are signed with `JWT_SECRET`, and expire after 1 day. `JwtStrategy` verifies them and `JwtAuthGuard` (which extends `AuthGuard('jwt')`) protects routes.
- **Roles:** the `@Roles('LIBRARIAN')` decorator marks which roles may call a route, and `RolesGuard` compares `req.user.role` against it. No token returns `401`; a valid token with the wrong role returns `403`.
- **Registration cannot create librarians.** The role is never read from the request body, so public sign-ups are always `PATRON`. Librarian accounts come from the seed script.
- **Validation:** DTOs use `class-validator`, and a global `ValidationPipe({ whitelist: true })` strips any properties not declared on the DTO. CORS is enabled with `app.enableCors()`.
- **Rate limiting:** `POST /auth/login` is limited to 5 attempts per minute using `@nestjs/throttler`.

### Seeded accounts (local development only)

| Email | Password | Role |
|-------|----------|------|
| `librarian@library.test` | `Librarian123!` | LIBRARIAN |
| `patron@library.test` | `Patron123!` | PATRON |

These are fake credentials for local testing only. Change or remove them before deploying anywhere real.

## Client

| Route | Access | What it does |
| ------- | -------- | -------------- |
| `/` | Public | Book grid with debounced search (title or author), genre filter and sorting, with loading skeletons plus error and empty states |
| `/books/:id` | Public | Full book details, reviews, and an "Add to reading list" button |
| `/reading-list` | Public | The reading list: remove books, clear the list (with confirmation), or request to borrow them |
| `/login`, `/register` | Public | Controlled forms wired to the auth API; the JWT is stored in `localStorage` |
| `/book-space` | Logged in | Booking form: space dropdown, date, start and end time; sent to `POST /bookings` |
| `/my-activity` | Logged in | The user's borrow requests (with due dates and fines) and bookings, with cancel |
| `/admin/borrow-requests` | LIBRARIAN | Filter, approve, reject and mark requests returned; shows the fine on late returns |
| `/admin/bookings` | LIBRARIAN | View and cancel all space bookings |

State is kept in two React contexts: `AuthContext` (the token and current user) and `ReadingListContext` (a reducer handling `ADD_BOOK`, `REMOVE_BOOK` and `CLEAR_LIST`, persisted to `localStorage`). A guest's reading list is merged into their account list when they log in. `ProtectedRoute` and `AdminRoute` redirect visitors who lack a token or the librarian role; the API enforces the same rules on every request.

## Prisma vs. a Document Database

In a document database like MongoDB, I would probably have embedded the genre inside each book document and moved on. In Prisma, I had to declare the relation on both sides (`Book.genre` and `Genre.books`), define the foreign key, and then run a migration before I could insert anything. I also noticed that the types only exist after `prisma generate`, so changing the schema is a three-step loop: edit, migrate, generate. It was slower to start, but the database now rejects a book with a bad `genreId`, and my editor and TypeScript know the exact shape of every model.

## Environment Variables

See `api/.env.example` and `client/.env.example`. Never commit your real `api/.env`.

| Variable | Where | Description |
| ---------- | ------- | ------------- |
| `DATABASE_URL` | `api/.env` | PostgreSQL connection string (Neon, direct connection) |
| `JWT_SECRET` | `api/.env` | Secret used to sign and verify JWTs |
| `VITE_API_URL` | `client/.env` | Base URL of the API (public, safe to commit) |
