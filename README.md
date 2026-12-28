# E-commerce Dashboard (FP PBKK)

Individual Framework Programming final project — **Advanced: E-commerce Dashboard** (`final-project.pdf` Section 4.2).

## Stack
- **Backend:** NestJS 11, Prisma 6, SQLite, TypeScript, pnpm
- **Auth:** Short-lived JWT access token (`Authorization: Bearer`) + rotating hashed refresh token in an `httpOnly` cookie
- **Frontend (planned):** Next.js 15 (Pages Router) + Bootstrap 5
- **Testing:** Jest 30, Supertest 7, `@nestjs/testing`

## Clean-Clone Setup (Backend)

### 1. Clone and configure environment
```powershell
git clone https://github.com/Mechachungus/FP_PBKK_DUMMY.git
cd FP_PBKK_DUMMY/backend
Copy-Item .env.example .env
```
Edit `backend/.env` and set strong random values for `JWT_SECRET` and `JWT_REFRESH_SECRET` (the app refuses to start if either is missing or blank).

### 2. Install dependencies, migrate database, generate Prisma client, build, and test
```powershell
pnpm install --frozen-lockfile
pnpm prisma migrate deploy
pnpm prisma generate
pnpm build
pnpm test:cov
```

### 3. Run in development
```powershell
pnpm start:dev
```
The API listens on `http://localhost:3000` (health check: `GET /health`).

## Testing & Coverage
`pnpm test:cov` runs both unit tests (`src/**/*.spec.ts`) and E2E tests (`test/*.e2e-spec.ts`) against a separate SQLite test database (`test.db`) using [backend/test/jest-cov.json](backend/test/jest-cov.json).

Global coverage thresholds are enforced at **70%** for statements, branches, functions, and lines.

**Why `src/main.ts` is excluded from coverage:** `main.ts` only loads `.env`, creates the NestJS app, calls `configureApp(app)`, and starts the HTTP listener (`app.listen`). All middleware, CORS, cookie-parser, environment validation, and global pipe logic lives in `src/app.setup.ts`, which is executed and covered by E2E tests.
