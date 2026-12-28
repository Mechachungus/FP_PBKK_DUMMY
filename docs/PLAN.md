# Project Plan — E-commerce Dashboard (FP PBKK)

> **Status:** Phase 0 (Plan for approval — no application code written yet)
> **Track:** Advanced Project — E-commerce Dashboard (`final-project.pdf` Section 4.2)
> **Repository:** `https://github.com/Mechachungus/FP_PBKK_DUMMY.git` (branch `main`)

---

## 1. Coursework Audit (H04–H09)

> **Folder note:** In the workspace, prior coursework is stored under `Past Works/` (not `previous-tasks/`), and H05 is stored under `Past Works/e05-template/` (containing `E05-template/` and `H05_5025241124.zip`). The assignment PDF is at `final-project.pdf` (root, not `docs/final-project.pdf`). All six folders are present and readable.

| Assignment | Folder inspected | Techniques & patterns used | Where this project reuses them |
| :--- | :--- | :--- | :--- |
| **H04** | `Past Works/H04_5025241124_PBKK(A)/h04-template/ecommerce` | NestJS 11 + Prisma 6 (SQLite) & TypeORM comparison; relational models (`User`, `Post`, `Like`) with `@@map` and foreign keys; modular feature folders (`controller`, `service`, `module`, `dto`); `class-validator` + `@nestjs/mapped-types` (`PartialType`) | Module-per-feature backend structure, Prisma 6 schema conventions (`@@map`, explicit relations, `onDelete` rules), DTO classes with `class-validator` |
| **H05 (E05)** | `Past Works/e05-template/E05-template` | NestJS 11 + Prisma 6 (SQLite) + `PrismaService`; centralized `src/common/prisma-error.handler.ts` (`handlePrismaError` mapping `P2002`→409, `P2025`→404, `P2003`/`P2004`→400); global `ValidationPipe`; server-side EJS views (replaced by React/Next.js in H06+) | Reusing `PrismaService` and `handlePrismaError` across all controllers/services; global `ValidationPipe` in `main.ts` |
| **H06** | `Past Works/H06/H06-template` | Separated `backend/` (NestJS 11 + Prisma 6 + SQLite) and `frontend/` (Next.js 15.5.4 Pages Router, React 19, TypeScript, Bootstrap 5.3.8, Tailwind CSS v4); CORS enabled with `credentials: true` and explicit origins; `ValidationPipe({ whitelist: true, transform: true })` | Monorepo split (`backend/` + `frontend/`); Next.js Pages Router + Bootstrap 5/Tailwind styling; CORS configuration with `credentials: true` |
| **H07** | `Past Works/H07/H07-template` | JWT authentication (`@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`); `bcryptjs` password hashing; short-lived access token (15m) + rotating hashed refresh token (7d) with unique `jti` stored on `User.refreshToken`; `JwtStrategy`, `JwtAuthGuard`; frontend `AuthContext.tsx` & `ProtectedRoute.tsx` | Core `auth` module structure, `bcryptjs` hashing, rotating hashed refresh tokens (upgraded to `httpOnly` cookie), `JwtStrategy`, `JwtAuthGuard`, `AuthContext` & `ProtectedRoute` |
| **H08** | `Past Works/H08/H08-template/backend-multer` & `frontend-multer` | Local file upload with Multer `diskStorage` (`./uploads`); `imageUploadOptions` (MIME filter → `400`, size limit → `413`); `DeleteFileOnErrorInterceptor` to clean up orphan files on validation/handler error; `UploadController` serving files via `StreamableFile` with path-traversal protection; `main.ts` loads `.env` via `process.loadEnvFile` | Reusing Multer `diskStorage` + `imageUploadOptions` + `DeleteFileOnErrorInterceptor` + safe `StreamableFile` serving (extended for multiple images per product and public product image access) |
| **H09** | `Past Works/H09/H09-template/nestjs-tasks-with-testing` | Jest 30 + Supertest 7 + `@nestjs/testing` + `ts-jest`; unit tests (`*.spec.ts`) and E2E tests (`test/app.e2e-spec.ts` with `test/jest-e2e.json`); `beforeAll` / `beforeEach` (DB reset + seed user/token) / `afterAll` lifecycle; AAA pattern; auth, 401, 403, 404, 400 validation coverage | E2E and unit test structure, lifecycle management (`beforeAll`/`beforeEach`/`afterAll`), AAA pattern, upgraded to use a dedicated test DB and include E2E in `pnpm test:cov` (≥70%) |

---

## 2. Prompt vs. PDF Differences & Uncovered Requirements

### Differences between the Prompt and `final-project.pdf`
1. **User stories scope:** The PDF (Section 3, p. 3–4) states that not all user stories are required. The prompt asks to implement **all 10 user stories** plus extra business rules (multi-seller order splitting, soft delete, transactional checkout, Mailpit, manual weekly report trigger). We will follow the prompt's full scope since it is a strict superset of the PDF.
2. **Refresh token transport:** The PDF says to store JWT securely on the client and implement refresh tokens. H07/H08 return the refresh token in the JSON body. The prompt explicitly requires the **refresh token in an `httpOnly` cookie**, hashed in the DB, rotated on refresh, and revoked on logout.
3. **File upload error codes:** Both require type and size validation; the prompt explicitly enforces `400` (wrong type) and `413` (too large).
4. **Coverage measurement:** Both require ≥70% backend coverage from `pnpm test:cov`. The prompt explicitly requires configuring `test:cov` to **include E2E tests**.

### Requirements NOT covered by H04–H09 (new work)
- **Role-Based Access Control (RBAC):** `Role` enum (`SELLER`, `CUSTOMER`), `@Roles()` decorator, `RolesGuard`, ownership checks per seller/customer.
- **httpOnly cookie refresh tokens:** `cookie-parser`, `Set-Cookie` (`HttpOnly`, `SameSite=Lax`, `Secure` in prod), refresh endpoint reading from cookie instead of body, clearing cookie on logout.
- **Input validation & security hardening:** Email format & password strength validation, explicit input sanitizing (e.g., stripping HTML/control chars in DTO transforms / helper), strict `CORS_ORIGIN` from env.
- **Product catalog features:** Multiple images per product (`ProductImage`), auto-generated unique SKU, soft delete (`deletedAt`), stock quantity & low-stock threshold (`< 10`), `isAvailable` / out-of-stock handling.
- **Browse, search, filter, sort, pagination:** Query by `search` (name/description), `category`, `minPrice`/`maxPrice`, `inStock`, `sort` (`price_asc`, `price_desc`, `newest`, `popular`), `page`/`limit` with metadata (`total`, `totalPages`).
- **Shopping cart:** Persistent DB cart (`CartItem`) per customer — add, view with server-calculated total, update quantity, remove item.
- **Orders & checkout business rules:**
  - Single Prisma `$transaction` for checkout; atomic conditional stock decrement so stock can never go negative.
  - Price snapshot on `OrderItem.priceAtPurchase`.
  - Multi-seller cart split into **one `Order` per seller**.
  - Human-readable unique `orderNumber`.
  - Validated status transitions:
    - `PENDING` → `PROCESSING` | `CANCELLED`
    - `PROCESSING` → `SHIPPED` | `CANCELLED`
    - `SHIPPED` → `DELIVERED`
    - `DELIVERED` → (terminal)
    - `CANCELLED` → (terminal)
  - Cancelling restores product stock atomically inside a transaction.
  - Customers can only cancel their own `PENDING` orders; sellers manage only their own orders.
- **Seller sales dashboard & inventory management:** Daily/weekly/monthly revenue & order count, trend time-series chart (`recharts`), top-selling products, low-stock alerts (`< 10` units), order status breakdown, stock update & mark-out-of-stock UI/API.
- **Email notifications & scheduling:** `nodemailer` SMTP (Mailpit in dev, mocked/noop in test), non-blocking error handling (mail failure never fails an order). Five email types:
  1. Order confirmation (customer)
  2. Order status update (customer: shipped / delivered / cancelled / processing)
  3. New order alert (seller)
  4. Low stock warning (seller, when stock drops below 10)
  5. Weekly sales summary report (seller) — via `@nestjs/schedule` cron **and** seller-only manual trigger endpoint.
- **Seed script:** Realistic demo data (2 sellers, 3 customers, products with local images across categories including low-stock and out-of-stock items, orders across every status spread over the past 3 months).
- **Documentation deliverables:** `.env.example`, `README.md`, `docs/ARCHITECTURE.md`, `youtube.link`, and (after verification) `docs/DEMO_GUIDE.md`.

---

## 3. Stack Decisions

Following the rule *"follow what H04-H09 already use. Only where they don't decide, use NestJS, Prisma, PostgreSQL, React with Vite, and pnpm"*:

| Layer | Choice | Reason |
| :--- | :--- | :--- |
| Package manager | **pnpm** (v11 installed) | Used by all of H04–H09 |
| Backend framework | **NestJS 11** + TypeScript 5.7 | Used by all of H04–H09 |
| ORM | **Prisma 6** (`@prisma/client` + `prisma`) | Used by all of H04–H09 |
| Database | **SQLite** (separate `dev.db` and `test.db`; migrations committed, `.db` files gitignored) | Confirmed — matches all of H04–H09 and requires no local Postgres/Docker |
| Auth | `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcryptjs`, `cookie-parser` | Direct extension of H07–H09 with `httpOnly` cookie refresh tokens |
| Validation & sanitization | `class-validator`, `class-transformer` + simple string-sanitizing helper | Used by all of H04–H09 |
| File uploads | Multer `diskStorage` → `./uploads` + `StreamableFile` | Direct reuse of H08 `backend-multer` (`GET /upload/:filename` public, traversal & listing blocked) |
| Email | `nodemailer` → Mailpit SMTP in dev (configurable via `.env`) | Not in H04–H09; simple & conventional |
| Scheduling | `@nestjs/schedule` (`@Cron`) | Not in H04–H09; official NestJS package |
| Testing | Jest 30, Supertest 7, `@nestjs/testing`, `ts-jest` | Direct reuse of H09 |
| Frontend framework | **Next.js 15 (Pages Router)** + React 19 + TypeScript | Confirmed — matches H06, H07, H08 |
| Frontend styling & charts | **Bootstrap 5** only (no Tailwind) + **Recharts** for dashboard charts | Confirmed — clean, consistent with H06–H08 without mixing CSS frameworks |

---

## 4. Folder Structure

```text
FP PBKK/
├── .gitignore                  # Ignores Past Works/, previous-tasks/, .env, node_modules/, uploads/, coverage/, *.db
├── .env.example                # Root reference or per-app .env.example
├── README.md                   # Clean-clone setup & run instructions
├── youtube.link                # Placeholder for unlisted YouTube URL
├── docs/
│   ├── PLAN.md                 # This file
│   ├── ARCHITECTURE.md         # Request flow, modules, schema, file-by-file guide
│   └── DEMO_GUIDE.md           # Written after app & tests pass
├── backend/
│   ├── .env.example
│   ├── package.json            # Includes test:cov covering unit + e2e
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts             # 2 sellers, 3 customers, products + images, orders over 3 months
│   │   └── migrations/
│   ├── uploads/                # Local image storage (gitignored, except optional .gitkeep)
│   ├── src/
│   │   ├── main.ts             # Env load, CORS, cookie-parser, global ValidationPipe
│   │   ├── app.module.ts
│   │   ├── prisma/
│   │   │   ├── prisma.module.ts
│   │   │   └── prisma.service.ts
│   │   ├── common/
│   │   │   ├── prisma-error.handler.ts
│   │   │   ├── sanitize.util.ts
│   │   │   ├── decorators/
│   │   │   │   ├── current-user.decorator.ts
│   │   │   │   └── roles.decorator.ts
│   │   │   └── guards/
│   │   │       └── roles.guard.ts
│   │   ├── auth/               # register, login, refresh (cookie), logout, me
│   │   ├── products/           # CRUD, SKU gen, soft delete, search/filter/sort/paginate, stock
│   │   ├── upload/             # Multer options, DeleteFileOnErrorInterceptor, GET /upload/:filename
│   │   ├── cart/               # add, get with total, update qty, remove, clear
│   │   ├── orders/             # transactional checkout (split per seller), list, detail, status transitions, cancel
│   │   ├── dashboard/          # seller KPIs, trend series, top products, low stock, status breakdown
│   │   └── mail/               # MailService (nodemailer), templates, WeeklyReportService (@Cron + trigger)
│   └── test/
│       ├── jest-e2e.json
│       ├── setup-e2e.ts        # Points DATABASE_URL to test.db
│       └── app.e2e-spec.ts     # Comprehensive E2E suite
└── frontend/
    ├── .env.example
    ├── package.json
    └── src/
        ├── lib/
        │   └── api.ts          # Fetch wrapper with Authorization header + auto refresh on 401
        ├── contexts/
        │   ├── AuthContext.tsx
        │   └── CartContext.tsx
        ├── components/
        │   ├── Navbar.tsx
        │   ├── ProtectedRoute.tsx
        │   ├── ProductCard.tsx
        │   ├── StatusBadge.tsx
        │   └── Pagination.tsx
        └── pages/
            ├── _app.tsx
            ├── index.tsx                 # Browse/search/filter/sort/paginate products
            ├── products/
            │   └── [id].tsx              # Product detail + image gallery + add to cart
            ├── auth/
            │   ├── login.tsx
            │   └── register.tsx
            ├── cart.tsx                  # Cart view + qty update + checkout form
            ├── orders/
            │   ├── index.tsx             # Customer order history (filters + pagination)
            │   └── [id].tsx              # Order detail + cancel pending order
            └── seller/
                ├── dashboard.tsx         # KPIs, trend chart, top products, low stock, status breakdown, send weekly report
                ├── products/
                │   ├── index.tsx         # Manage seller products & stock / mark out of stock
                │   ├── new.tsx           # Create product + multi-image upload
                │   └── [id]/edit.tsx     # Edit product + manage images
                └── orders/
                    ├── index.tsx         # Seller orders list (filters + pagination)
                    └── [id].tsx          # Order detail + status transition controls
```

---

## 5. Database Schema (Prisma)

> Prices and totals are stored as whole **IDR integers** (`priceIdr`, `totalIdr`, `priceAtPurchase`) and formatted as `Rp` in the UI (e.g. `Rp 199.000`). No floating-point rounding bugs.

```prisma
// Enums enforced via DTOs & application logic (SQLite doesn't support native Prisma enums reliably across all versions)
// Role: "SELLER" | "CUSTOMER"
// OrderStatus: "PENDING" | "PROCESSING" | "SHIPPED" | "DELIVERED" | "CANCELLED"

model User {
  id           String   @id @default(uuid())
  email        String   @unique
  name         String
  password     String   // bcrypt hash
  role         String   @default("CUSTOMER") // SELLER | CUSTOMER
  refreshToken String?  // bcrypt hash of current refresh token
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt

  products     Product[]  @relation("SellerProducts")
  cartItems    CartItem[]
  orders       Order[]    @relation("CustomerOrders")
  sellerOrders Order[]    @relation("SellerOrders")

  @@map("users")
}

model Category {
  id        String    @id @default(uuid())
  name      String    @unique
  slug      String    @unique
  createdAt DateTime  @default(now())
  products  Product[]

  @@map("categories")
}

model Product {
  id          String    @id @default(uuid())
  sku         String    @unique // Auto-generated, e.g. SKU-EL-2026-AB12CD
  name        String
  description String
  priceIdr    Int       // Stored as integer IDR (e.g. 199000 -> Rp 199.000)
  stock       Int       @default(0)
  isAvailable Boolean   @default(true) // Allows seller to mark out of stock
  sellerId    String
  seller      User      @relation("SellerProducts", fields: [sellerId], references: [id])
  categoryId  String
  category    Category  @relation(fields: [categoryId], references: [id])
  deletedAt   DateTime? // Soft delete so old orders never break
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  images     ProductImage[]
  cartItems  CartItem[]
  orderItems OrderItem[]

  @@index([categoryId])
  @@index([sellerId])
  @@index([deletedAt])
  @@map("products")
}

model ProductImage {
  id        String   @id @default(uuid())
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  filename  String   // Stored filename inside ./uploads
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())

  @@index([productId])
  @@map("product_images")
}

model CartItem {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  productId String
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  quantity  Int
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@unique([userId, productId])
  @@map("cart_items")
}

model Order {
  id              String   @id @default(uuid())
  orderNumber     String   @unique // e.g. ORD-20261226-A1B2C3
  customerId      String
  customer        User     @relation("CustomerOrders", fields: [customerId], references: [id])
  sellerId        String
  seller          User     @relation("SellerOrders", fields: [sellerId], references: [id])
  status          String   @default("PENDING") // PENDING | PROCESSING | SHIPPED | DELIVERED | CANCELLED
  totalIdr        Int
  shippingAddress String
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  items OrderItem[]

  @@index([customerId])
  @@index([sellerId])
  @@index([status])
  @@index([createdAt])
  @@map("orders")
}

model OrderItem {
  id              String  @id @default(uuid())
  orderId         String
  order           Order   @relation(fields: [orderId], references: [id], onDelete: Cascade)
  productId       String
  product         Product @relation(fields: [productId], references: [id])
  productName     String  // Snapshot in case product is renamed/soft-deleted
  priceAtPurchase Int     // Snapshot in IDR
  quantity        Int

  @@index([orderId])
  @@index([productId])
  @@map("order_items")
}
```

---

## 6. API Endpoints

### Auth (`/auth`)
- `POST /auth/register` — Public. Register `CUSTOMER` or `SELLER`; validates email, name, password strength; sets `httpOnly` refresh cookie; returns `{ accessToken, user }`.
- `POST /auth/login` — Public. Verifies bcrypt password; sets `httpOnly` refresh cookie; returns `{ accessToken, user }`.
- `POST /auth/refresh` — Public (uses `httpOnly` refresh cookie). Verifies JWT + hashed DB token, rotates both tokens, updates cookie.
- `POST /auth/logout` — `JwtAuthGuard`. Clears DB `refreshToken` and clears cookie.
- `GET /auth/me` — `JwtAuthGuard`. Returns current authenticated user profile.

### Categories & Products (`/categories`, `/products`)
- `GET /categories` — Public. List all categories.
- `GET /products` — Public. Query: `search`, `category`, `minPrice`, `maxPrice`, `inStock`, `sort` (`price_asc` | `price_desc` | `newest` | `popular`), `page`, `limit`. Excludes soft-deleted products.
- `GET /products/:id` — Public. Product detail (with images, category, seller name). `404` if missing or soft-deleted.
- `GET /products/mine` — `SELLER`. Paginated list of seller's own products (including out-of-stock & low-stock flags).
- `POST /products` — `SELLER`. Multipart (`images[]`, up to 5 images) + product fields. Auto-generates unique SKU. Wrong file type → `400`, too large → `413`.
- `PATCH /products/:id` — `SELLER` (owner only, else `403`). Update fields and/or add images.
- `PATCH /products/:id/stock` — `SELLER` (owner only). Update `stock` and/or `isAvailable`. Triggers low-stock email if `< 10`.
- `DELETE /products/:id/images/:imageId` — `SELLER` (owner only). Remove image record and local file.
- `DELETE /products/:id` — `SELLER` (owner only). Soft-delete (`deletedAt = new Date()`).

### Uploads (`/upload`)
- `GET /upload/:filename` — Public (product images are displayed on the public storefront). Strict basename & path-traversal check, serves via `StreamableFile`.

### Cart (`/cart`) — `CUSTOMER`
- `GET /cart` — View cart items with product info, subtotal per item, and server-calculated total.
- `POST /cart/items` — Add product + quantity (validates product exists, not deleted, available, and sufficient stock).
- `PATCH /cart/items/:productId` — Update quantity (or remove if `0` rejected with `400`).
- `DELETE /cart/items/:productId` — Remove item from cart.
- `DELETE /cart` — Clear cart.

### Orders (`/orders`)
- `POST /orders/checkout` — `CUSTOMER`. Creates **one order per seller** in a single `prisma.$transaction`, atomically decrements stock (prevents negative stock), snapshots `priceAtPurchase` & `productName`, clears cart, sends emails asynchronously (never fails the order).
- `GET /orders/my` — `CUSTOMER`. Order history with pagination + filters (`status`, `startDate`, `endDate`).
- `GET /orders/seller` — `SELLER`. Orders belonging to this seller with pagination + filters (`status`, `startDate`, `endDate`).
- `GET /orders/:id` — `CUSTOMER` (if owner) or `SELLER` (if order's seller); else `403`. Full order details.
- `PATCH /orders/:id/status` — `SELLER` (owner only). Validates state transition, restores stock on cancel, sends status-update email.
- `PATCH /orders/:id/cancel` — `CUSTOMER` (owner only). Allowed only when `PENDING`; restores stock atomically; sends cancellation email.

### Dashboard & Reports (`/dashboard`) — `SELLER`
- `GET /dashboard/summary` — Revenue and order count for today, last 7 days, last 30 days.
- `GET /dashboard/trends` — Daily/weekly/monthly time-series (`?period=daily|weekly|monthly`) for chart rendering.
- `GET /dashboard/top-products` — Top-selling products by quantity and revenue.
- `GET /dashboard/low-stock` — Seller's products with `stock < 10` (or `isAvailable = false`).
- `GET /dashboard/status-breakdown` — Count of orders grouped by status.
- `POST /dashboard/reports/weekly` — Manual seller-only trigger to send the weekly sales report email immediately (for demo purposes).

---

## 7. Frontend Pages

| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Product catalog with search, category/price/availability filters, sort, pagination |
| `/products/[id]` | Public | Product detail, multi-image gallery, stock badge, add to cart (for customers) |
| `/auth/login` | Public | Login form (email + password) |
| `/auth/register` | Public | Register form (name, email, password, role selector: Customer / Seller) |
| `/cart` | `CUSTOMER` | Cart items, quantity controls, remove button, shipping address & checkout |
| `/orders` | `CUSTOMER` | Order history with status & date range filters and pagination |
| `/orders/[id]` | `CUSTOMER` | Order detail, items snapshot, status badge, cancel button (when `PENDING`) |
| `/seller/dashboard` | `SELLER` | Revenue & order KPI cards, trend chart (Recharts), top products, low stock alerts, status breakdown, "Send Weekly Report Now" button |
| `/seller/products` | `SELLER` | Seller product table, quick stock update, mark out-of-stock toggle, edit/delete actions |
| `/seller/products/new` | `SELLER` | Create product form with multi-image upload preview |
| `/seller/products/[id]/edit` | `SELLER` | Edit product details and manage images |
| `/seller/orders` | `SELLER` | Seller incoming orders list with status & date filters |
| `/seller/orders/[id]` | `SELLER` | Order detail (customer, items, shipping address, total) and status transition buttons |

---

## 8. Assumptions & Open Questions

### Assumptions
1. **Git repo setup:** The workspace is not yet a git repository. On your go-ahead, we will run `git init`, create `.gitignore` (excluding `Past Works/`, `previous-tasks/`, `.env`, `node_modules/`, `uploads/`, `coverage/`, `*.db`), add remote `https://github.com/Mechachungus/FP_PBKK_DUMMY.git`, and commit cleanly on branch `main`.
2. **Local environment:** Node `v24.15.0`, pnpm `11.1.3`, and git `2.51.0` are installed. `psql`, `docker`, and `mailpit` are **not** currently on `PATH`.
3. **Mailpit fallback:** We will configure `nodemailer` with `SMTP_HOST`/`SMTP_PORT` defaulting to Mailpit (`localhost:1025`). When Mailpit is not running, email errors are caught and logged so orders and tests never fail. We can also note how to install/run Mailpit (`mailpit.exe` or Docker) in `README.md` and `DEMO_GUIDE.md`.
4. **Currency & prices:** Prices stored as `priceCents` (`Int`) to avoid floating-point rounding bugs; formatted nicely in the UI (e.g., `$19.99` or `Rp 199.000`).
5. **Low-stock threshold:** `< 10` units (matching PDF & prompt).
6. **Upload limits:** Max `5 MB` per file, max `5` images per product, allowed MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/gif`.

### Confirmed Decisions (Post-Review)
1. **Database:** SQLite (separate `dev.db` and `test.db`). Prisma migrations are committed; `.db` files are gitignored.
2. **Frontend:** Next.js 15 Pages Router + Bootstrap 5 only (no Tailwind).
3. **Currency:** IDR stored as integers, formatted as `Rp` (e.g. `Rp 199.000`).
4. **Image serving:** `GET /upload/:filename` is public for product images only; path traversal and directory listing are blocked and tested.
5. **Existing files:** `final-project.pdf` and `Past Works/` stay in place; `Past Works/` (plus `previous-tasks/`, `.env`, `node_modules/`, `uploads/`, `coverage/`, `*.db`) are gitignored.
6. **Build order:** Complete and test the core flow (auth, products, browse, cart, orders) before emails and dashboard. From Phase 3 onward, **each phase includes its corresponding frontend pages**. Mailpit Windows installation (no Docker) will be shared before the email phase.
7. **Git:** Initialized on branch `main` with remote `origin` = `https://github.com/Mechachungus/FP_PBKK_DUMMY.git`.
