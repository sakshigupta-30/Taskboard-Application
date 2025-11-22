# Task Board

Task Board is a Trello‑style kanban board with "smart" task recommendations, built with Next.js, React, and MongoDB.

---

## 1. How to run the project

### Prerequisites

- Node.js 18+ (recommended)
- npm (comes with Node.js)
- A MongoDB instance (local or Atlas) and a connection string

### 1.1. Install dependencies

```bash
npm install
```

### 1.2. Configure environment variables

Create a `.env.local` file in the project root (if it does not already exist) with at least:

```env
MONGODB_URI=<your-mongodb-connection-string>
JWT_SECRET=<any-random-secret-string>
```

You already have `MONGODB_URI` and `JWT_SECRET` configured; adjust them if needed.

### 1.3. Run the dev server

```bash
npm run dev
```

Then open:

- `http://localhost:3000` – landing page
- `http://localhost:3000/auth/register` – register
- `http://localhost:3000/auth/login` – login
- `http://localhost:3000/boards` – list of boards

To build and run in production mode:

```bash
npm run build
npm start
```

---

## 2. Architecture explanation

### High‑level overview

Task Board is a **monolithic Next.js app** that serves both:

- The **React frontend** (pages under `pages/`)
- The **backend API** (Next.js API routes under `pages/api/`)

The app talks to **MongoDB** via **Mongoose models**. Authentication is cookie‑based using **JWTs**, handled entirely within the Next.js API layer.

### Frontend

- **Framework**: Next.js 14, React 18.
- **Routing**: file‑based routing in `pages/`:
  - `pages/index.tsx` – landing page.
  - `pages/auth/login.tsx`, `pages/auth/register.tsx` – auth forms.
  - `pages/boards/index.tsx` – list of boards.
  - `pages/boards/[id].tsx` – single board with lists, cards, and recommendations sidebar.
- **Layout**: `components/AppLayout.tsx` provides the top header (app name, user email, logout) and a centered content container.
- **State / data fetching**:
  - `lib/fetcher.ts` (used with SWR‑style patterns) to call internal API routes.
  - Some local component state with React hooks (`useState`, `useEffect`).
  - `zustand` is included and can be used for shared client state (if needed).
- **Styling**:
  - Global styles are defined in `styles/globals.css` using **plain CSS**.
  - Reusable CSS classes (e.g. `.button`, `.auth-card`, `.board-list`) provide a dark, Trello‑like look.

### Backend (API routes)

All backend endpoints live under `pages/api/`. Key areas:

- **Auth** (`pages/api/auth/*`)

  - `login.ts` – validates credentials with bcrypt, issues JWT, sets auth cookie.
  - `register.ts` – creates a new user with a hashed password and logs them in.
  - `me.ts` – returns the currently authenticated user (based on cookie).
  - `logout.ts` – clears the auth cookie.

- **Boards** (`pages/api/boards/*`)

  - `index.ts` – `GET` returns boards the user owns or is a member of; `POST` creates a new board with default lists.
  - `[boardId]/index.ts` (if present) – board‑level operations (fetch a single board, update, delete).
  - `[boardId]/lists/index.ts` – create lists.
  - `[boardId]/lists/[listId]/cards.ts` – create cards inside a list.
  - `[boardId]/recommendations.ts` – compute "smart" recommendations (due dates, movements, related cards) based on current board data.

- **Database connection**

  - `lib/dbConnect.ts` wraps Mongoose connection with a cached global to avoid reconnecting on every request in dev.

- **Auth helpers**
  - `lib/auth.ts` contains JWT signing/verification and helpers like `getUserFromRequest` and `setAuthCookie`.

The frontend **never talks directly to MongoDB**. It always calls the internal API routes, which:

1. Call `dbConnect()` to ensure a MongoDB connection.
2. Use Mongoose models to read/write data.
3. Use auth helpers to enforce that only logged‑in users can access/modify their boards.

---

## 3. Database schema explanation

The project uses MongoDB with **Mongoose** models under `models/`.

### 3.1. User

**File:** `models/User.ts`

Represents an application user.

- `name?: string` – optional display name.
- `email: string` – unique, required, lower‑cased, trimmed.
- `passwordHash: string` – bcrypt hash of the users password.
- `createdAt: Date` – timestamp, managed by Mongoose.
- `updatedAt: Date` – timestamp, managed by Mongoose.

**Usage in code:**

- On **register**, the password is hashed (`bcrypt.hash`) and stored in `passwordHash`.
- On **login**, the given password is compared to `passwordHash` with `bcrypt.compare`.
- User IDs are used as references from `Board.owner`, `Board.members`, and some card‑level fields.

### 3.2. Board, List, Card

All are defined in `models/Board.ts` as nested schemas.

#### Board

```ts
interface IBoard {
  title: string;
  description?: string;
  owner: ObjectId; // references User
  members: ObjectId[]; // references User
  lists: IList[]; // embedded lists
  createdAt: Date;
  updatedAt: Date;
}
```

Key concepts:

- A **Board** is the top‑level entity (like a Trello board).
- `owner` is the user who created the board.
- `members` are users who can also access the board.
- `lists` is an array of **embedded** List documents, not a separate collection.

#### List

```ts
interface IList {
  title: string;
  position: number; // ordering of lists on the board
  cards: ICard[]; // embedded cards
}
```

- Represents a **column** on the board (e.g. "To Do", "In Progress", "Done").
- `position` defines the left‑to‑right order of lists.
- `cards` is an array of **embedded** Card documents.

#### Card

```ts
interface ICard {
  title: string;
  description?: string;
  dueDate?: Date;
  position: number; // ordering within the list
  createdBy?: ObjectId; // user who created the card
  assignedTo?: ObjectId; // user responsible for the card
  status?: string; // optional status label
}
```

- Represents a **task card** inside a list.
- `position` controls vertical order within its list.
- `dueDate` is used by the recommendations system to suggest deadlines.
- `createdBy` / `assignedTo` may reference `User` documents for richer workflows.

All `lists` and `cards` are stored **nested inside the Board document**, which makes it easy to fetch a whole board (lists + cards) with a single query.

### 3.3. Relationships

- **User ↔ Board**

  - `Board.owner` and `Board.members` reference `User._id` values.
  - API routes ensure that only owners or members can see / modify a board.

- **Board ↔ List ↔ Card**
  - Lists and cards are embedded inside a board in arrays: `Board.lists[].cards[]`.
  - Operations like "create list" or "create card" mutate the embedded arrays and then `board.save()`.

This layout favors **simple reads** (load a full board at once) and is appropriate for small/medium boards. If you ever need cross‑board analytics at huge scale, you could later normalize cards into their own collection.

---

## 4. Notes for contributors

- Keep backend logic inside API routes (`pages/api/`) and avoid direct DB access from React components.
- Reuse the layout (`components/AppLayout.tsx`) and CSS utility classes from `styles/globals.css` to maintain a consistent UI.
- When changing the DB schema, update both the Mongoose models and this README so they stay in sync.
