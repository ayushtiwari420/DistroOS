# DistroOS Phase 1: Repository Audit & Testing Baseline

> **Audit Type:** Non-Destructive, Read-Only Static Architecture, Security & QA Baseline  
> **Repository:** DistroOS (B2B Distribution & Logistics Platform)  
> **Date:** November 2026  
> **Environment Baseline:** Node.js v22.17.0, Express 5.2.1, React 19.2.4, Vite 7.2.4, MongoDB (Mongoose 9.2.1), Flutter Mobile (SDK v3+)  

---

## 1. Executive Summary

A systematic, read-only audit of the **DistroOS** repository was conducted to establish an evidence-based QA and security testing baseline. DistroOS is a multi-tenant B2B wholesale distribution platform designed to connect wholesalers, retailers, salesmen, and administrators. 

### Key High-Level Findings
1. **Critical Database Safety Alert for Integration Tests:**  
   The project’s existing test suites (`server/tests/*.js`) connect directly to the database URI configured in `server/.env`. That URI points to a **live cloud MongoDB Atlas cluster** (`cluster0.tjxttro.mongodb.net/distroos`). Furthermore, every test file runs destructive `deleteMany` operations upon initialization and teardown. **Running `npm test` against `server` without an isolated test database is unsafe and risks modifying or deleting shared/live data.**
2. **Architecture Drift & Dead Code:**  
   The backend was refactored into a clean Modular Monolith located at `server/src/modules/` and orchestrated by `server/server.js`. However, the root directories (`server/controllers/`, `server/models/`, `server/routes/`, `server/middleware/`, `server/config/`, `server/utils/`) still contain legacy, unreferenced code from an earlier monolithic MVC layout.
3. **Endpoint Surface:**  
   The active Modular Monolith exposes **72 unique REST API endpoints** spanning 10 core domain modules (`auth`, `orders`, `products`, `retailers`, `salesmen`, `credit`, `admin`, `profile`, `analytics`, `audit`) plus a health check.
4. **Implementation Gaps & Mock Data:**  
   While the Wholesaler and Retailer dashboards are extensively built and wired to the backend API, the **Salesman Dashboard is completely backed by static mock data** (no API integration). The **Admin Dashboard is partially mocked** (Overview stats and analytics are hardcoded mock values, while Wholesaler status management is wired to the API).
5. **Core Consistency & Logic Bugs:**  
   - A critical bug exists in order creation where `Order.model.js`'s `pre('save')` hook overwrites `paymentStatus` to `'unpaid'` for `cash` and `upi` orders because `amountPaid` is not initialized.
   - Public registration permits users to self-register with role `'salesman'`, but the backend lacks any `linkSalesman` mechanism, leaving self-registered salesmen in an orphaned, unusable state.
6. **Security Posture:**  
   - Weak OTP generation in password resets uses `Math.random()` instead of cryptographic randomness, and the verification route lacks rate limiting and attempt caps.
   - Product image uploads lack file size limits and MIME filters in `upload.middleware.js`.
   - Multi-document transactions (`session.startTransaction()`) are not utilized across critical order creation and credit accounting operations.

---

## 2. Architecture & Tech Stack Inventory

```
distroos/
├── client/          # Modern Single Page Application (React 19 + Vite 7 + Tailwind CSS)
├── server/          # Modular Monolith REST API (Node.js ESM + Express 5 + Mongoose 9)
│   ├── src/         # ACTIVE runtime codebase (modules, config, middleware, utils)
│   ├── tests/       # 7 Integration test suites (node:test)
│   └── [legacy]     # Root controllers/, models/, routes/ (abandoned legacy files)
├── mobile/          # Flutter Cross-Platform Client (Android, iOS, Web, Desktop)
└── docs/            # Architecture, QA, and security documentation
```

### Component Details

| Layer | Technologies & Frameworks | State / Health Summary |
| :--- | :--- | :--- |
| **Frontend (`client`)** | React 19.2.4, Vite 7.2.4, Tailwind CSS 3.4.19, React Router v7.13.0, Chart.js 4.5.1, Lucide React | Production build bundle exists in `client/dist`. ESLint v9 is installed but unconfigured (no config file). 1 unit test exists for cart totals. |
| **Backend (`server`)** | Node.js ESM, Express 5.2.1, Mongoose 9.2.1, JWT, bcryptjs 3.0.3, Multer 2.1.1, Cloudinary, XLSX | Modular Monolith layout (`server/src/modules`). 7 test suites present. Abandoned root MVC files present. |
| **Mobile (`mobile`)** | Flutter 3.x, Dart, Material 3, HTTP package | Login screen and Wholesaler dashboard prototyped. Broken template test (`MyApp` not found). 3 empty 0-byte widget files. Hardcoded LAN IP in `api_service.dart`. |
| **Database** | MongoDB (Document Store) | Multi-tier schema: User, Product, Order, Credit, AuditLog. Indexes configured on tenant boundaries (`wholesaler`). |

---

## 3. Inventory of Roles, Pages, Endpoints & Workflows

### 3.1 User Roles & Permissions

The schema definition in `server/src/modules/users/user.model.js` declares six potential roles:
- `admin`: Platform operator. Can approve/suspend wholesalers and view platform metrics.
- `wholesaler`: Primary tenant. Owns product catalog, manages retailer relationships, assigns routes to salesmen, sets credit limits, updates order fulfillment states, and views analytics.
- `retailer`: Store owner linked to a specific wholesaler. Browses catalog, places orders (Cash/Credit/UPI), tracks orders, and manages shipping addresses.
- `salesman`: Field agent linked to a wholesaler. Books orders on behalf of retailers and tracks field performance. *(Currently mock-only in frontend)*.
- `manufacturer`: Declared in schema enum; no routes or UI currently implemented.
- `distributor`: Declared in schema enum; no routes or UI currently implemented.

**Registration Policy:**  
Public self-registration via `/api/auth/register` accepts `['wholesaler', 'salesman', 'retailer']`. Admin self-registration is explicitly blocked in `auth.service.js`.

---

### 3.2 Frontend Pages & Views

| Route / View Path | Component | Target Role | Implementation Status |
| :--- | :--- | :--- | :--- |
| `/` | `LandingPage.jsx` | Public | **Implemented** (Hero, value propositions, stats, CTA) |
| `/login` | `Login.jsx` | Public | **Implemented** (Role switcher, form validation, AuthContext integration) |
| `/register` | `Register.jsx` | Public | **Implemented** (3-step wizard: Role, Business Info, Account) |
| `/forgot-password` | `ForgotPassword.jsx` | Public | **Implemented** (3-step OTP reset: Email -> OTP -> New Password) |
| `/dashboard/wholesaler/*` | `WholesalerDashboard.jsx` | `wholesaler` | **Implemented & Connected** |
| ↳ `dashboard` | `DashboardOverviewTab.jsx` | `wholesaler` | Connected to `/api/orders/stats` & analytics |
| ↳ `orders` | `OrdersTab.jsx` & `OrderDetailView.jsx` | `wholesaler` | Connected to `/api/orders`, status update actions |
| ↳ `products` | `ProductsTab.jsx` & `ProductDetailView.jsx` | `wholesaler` | Connected to `/api/products`, CRUD, stock adjust, bulk Excel upload |
| ↳ `inventory-intelligence` | `InventoryIntelligenceTab.jsx` | `wholesaler` | Connected to `/api/analytics/inventory-intelligence` |
| ↳ `smart-reorder` | `SmartReorderTab.jsx` | `wholesaler` | Connected to `/api/analytics/reorder-recommendations` |
| ↳ `retailers` | `RetailersTab.jsx` & `RetailerDetailView.jsx` | `wholesaler` | Connected to `/api/retailers`, search, link, create, credit limits |
| ↳ `salesmen` | `SalesmenTab.jsx` & `SalesmanDetailView.jsx` | `wholesaler` | Connected to `/api/salesmen`, create salesman, view performance |
| ↳ `credit` & `payments` | `PaymentsTab.jsx` & `CreditIntelligenceTab.jsx` | `wholesaler` | Connected to `/api/credit`, debit, repay, update limits |
| ↳ `analytics` | `AnalyticsTab.jsx` | `wholesaler` | Connected to `/api/analytics/*` (Executive, Products, Retailers) |
| `/dashboard/retailer/*` | `RetailerDashboard.jsx` | `retailer` | **Implemented & Connected** |
| ↳ `dashboard` | View inside `RetailerDashboard.jsx` | `retailer` | Connected to `/orders`, stats, reorder shortcut |
| ↳ `order` | View inside `RetailerDashboard.jsx` | `retailer` | Connected to `/products`, live Cart Drawer, checkout modal |
| ↳ `orders` | View inside `RetailerDashboard.jsx` | `retailer` | Connected to `/orders`, order details modal with tracking stepper |
| ↳ `account` | View inside `RetailerDashboard.jsx` | `retailer` | Profile & address book connected; **Credit status displays mock data** |
| `/dashboard/salesman/*` | `SalesmanDashboard.jsx` | `salesman` | **DISCONNECTED / MOCK ONLY** (Static dummy arrays) |
| `/dashboard/admin/*` | `AdminDashboard.jsx` | `admin` | **PARTIALLY MOCKED** |
| ↳ `wholesalers` | Panel inside `AdminDashboard.jsx` | `admin` | Connected to `/api/admin/wholesalers` & status PATCH |
| ↳ `overview`, `subscriptions`, `analytics`, `alerts` | Panels inside `AdminDashboard.jsx` | `admin` | Hardcoded mock stats and charts |

---

### 3.3 Complete REST API Endpoint Inventory (72 Endpoints)

#### 1. System Health (1 endpoint)
- `GET /api/health` | Public | Returns system status and active module registry.

#### 2. Authentication & Profile (`/api/auth`) (15 endpoints)
- `POST /api/auth/register` | Public | Validates body; creates user; issues access/refresh tokens.
- `POST /api/auth/login` | Public | Rate-limited (100 req/15m); validates credentials & status; sets HTTP-only refresh cookie.
- `POST /api/auth/refresh` | Public (Cookie) | Validates refresh token from cookie; rotates refresh token; issues new access token.
- `POST /api/auth/logout` | Public (Cookie) | Clears refresh token in DB and clears cookie.
- `POST /api/auth/forgot-password` | Public | Rate-limited; generates 6-digit OTP; dispatches email.
- `POST /api/auth/verify-otp` | Public | Validates OTP against stored resetOtp; sets status to `'VERIFIED'`.
- `POST /api/auth/reset-password` | Public | Enforces minimum length; updates password if resetOtp is `'VERIFIED'`.
- `GET /api/auth/me` | `protect` | Returns authenticated user profile.
- `PUT /api/auth/me` | `protect` | Updates name, phone, city, businessName (`validateBeforeSave: false`).
- `PUT /api/auth/change-password` | `protect` | Updates password after verifying current password.
- `GET /api/auth/addresses` | `protect` | Returns user address book.
- `POST /api/auth/addresses` | `protect` | Appends address to user document.
- `PUT /api/auth/addresses/:addressId` | `protect` | Updates existing sub-document address.
- `DELETE /api/auth/addresses/:addressId` | `protect` | Removes address sub-document.
- `PATCH /api/auth/addresses/:addressId/default` | `protect` | Sets selected address as default.

#### 3. Orders Module (`/api/orders`) (5 endpoints)
- `GET /api/orders/stats` | `protect` | Aggregates order counts by status and total/monthly delivered revenue.
- `GET /api/orders` | `protect` | Paginated order list, filtered by tenant/user role and status.
- `GET /api/orders/:id` | `protect` | Full order detail with populated retailer, salesman, items, and wholesaler.
- `POST /api/orders` | `protect` (`validateCreateOrder`) | Server-side price calculation; stock sufficiency check; credit limit check; creates order; debits credit ledger.
- `PATCH /api/orders/:id/status` | `protect` (wholesaler, admin) | State machine transitions (`pending` -> `approved` -> `dispatched` -> `delivered` / `cancelled`). Stock deducted on `dispatched`. Credit refunded on `cancelled`.

#### 4. Products Module (`/api/products`) (8 endpoints)
- `GET /api/products` | `protect` | Paginated product list with search, category, min/max price, low stock filter, and sorting.
- `GET /api/products/low-stock` | `protect`, `authorize('wholesaler')` | Retrieves products where `stock <= lowStockAt`.
- `GET /api/products/:id` | `protect` | Returns single product ensuring tenant boundary.
- `POST /api/products` | `protect`, `authorize('wholesaler')`, upload.single('image'), `validateCreateProduct` | Creates product owned by wholesaler.
- `PUT /api/products/:id` | `protect`, `authorize('wholesaler')`, upload.single('image') | Updates product fields and/or replacement Cloudinary image.
- `DELETE /api/products/:id` | `protect`, `authorize('wholesaler')` | Soft delete (`isActive: false`).
- `PATCH /api/products/:id/stock` | `protect`, `authorize('wholesaler')` | Adjusts stock (`add` or `subtract`).
- `POST /api/products/bulk-upload` | `protect`, `authorize('wholesaler')`, excelUpload.single('file') | Parses Excel/CSV sheet, normalizes column aliases, matches products by ID or exact name, updates pricing/stock.

#### 5. Retailers Module (`/api/retailers`) (8 endpoints)
- `GET /api/retailers` | `protect` | Lists retailers belonging to the wholesaler with attached credit summaries.
- `GET /api/retailers/:id/insights` | `protect`, `authorize('wholesaler')` | Calls analytics service for retailer KPI summary.
- `GET /api/retailers/:id` | `protect` | Detailed retailer profile with credit account and recent orders.
- `POST /api/retailers/link` | `protect`, `authorize('wholesaler')` | Links existing registered retailer to wholesaler; initializes Credit document.
- `POST /api/retailers/search` | `protect`, `authorize('wholesaler')` | Searches for registered retailer by exact email.
- `POST /api/retailers` | `protect`, `authorize('wholesaler')` | Creates new retailer user account and initializes Credit ledger.
- `PUT /api/retailers/:id` | `protect`, `authorize('wholesaler')` | Updates retailer contact info and credit limit.
- `DELETE /api/retailers/:id` | `protect`, `authorize('wholesaler')` | Unlinks retailer (`wholesaler: null`, `status: 'pending'`).

#### 6. Salesmen Module (`/api/salesmen`) (5 endpoints)
- `GET /api/salesmen` | `protect` | Lists wholesaler’s salesmen with aggregated order count and revenue stats.
- `GET /api/salesmen/:id` | `protect` | Single salesman profile with order history.
- `POST /api/salesmen` | `protect`, `authorize('wholesaler')` | Creates new salesman linked to wholesaler.
- `PUT /api/salesmen/:id` | `protect`, `authorize('wholesaler')` | Updates salesman profile fields.
- `DELETE /api/salesmen/:id` | `protect`, `authorize('wholesaler')` | Deletes salesman record.

#### 7. Credit & Ledger Module (`/api/credit`) (5 endpoints)
- `GET /api/credit` | `protect`, `authorize('wholesaler')` | Returns all retailer credit balances, total due, overdue count, and blocked count.
- `GET /api/credit/:retailerId` | `protect`, `authorize('wholesaler')` | Returns single retailer credit record with full transaction ledger.
- `POST /api/credit/:retailerId/debit` | `protect`, `authorize('wholesaler')` | Manually records a debit, checks credit limit, appends transaction.
- `POST /api/credit/:retailerId/repay` | `protect`, `authorize('wholesaler')`, `validateRepayment` | Records a repayment, decrements `currentDue`, updates status to `'clear'` if zero.
- `PATCH /api/credit/:retailerId/limit` | `protect`, `authorize('wholesaler')` | Updates retailer credit limit.

#### 8. Admin Module (`/api/admin`) (3 endpoints)
- `GET /api/admin/wholesalers` | `protect`, `authorize('admin')` | Lists wholesalers with aggregated retailer, salesman, and order counts.
- `PATCH /api/admin/wholesalers/:id/status` | `protect`, `authorize('admin')` | Updates wholesaler status (`'active'`, `'suspended'`, `'pending'`).
- `GET /api/admin/stats` | `protect`, `authorize('admin')` | Aggregates platform-wide user counts, order volumes, revenue, and 6-month trend.

#### 9. Profile Module (`/api/profile`) (5 endpoints)
- `GET /api/profile` | `protect` | Fetches authenticated user profile.
- `PUT /api/profile` | `protect` | Validates lengths/regex and updates user profile.
- `PUT /api/profile/password` | `protect` | Validates complexity (uppercase, digit, min 8 chars) and updates password.
- `POST /api/profile/avatar` | `protect`, avatarUpload.single('avatar') | Uploads avatar to Cloudinary, deletes old avatar asset.
- `DELETE /api/profile/avatar` | `protect` | Deletes avatar from Cloudinary and clears user field.

#### 10. Analytics & Intelligence Module (`/api/analytics`) (16 endpoints)
- `GET /api/analytics/command-center` | `protect`, `authorize('wholesaler')` | Consolidated high-level KPIs, inventory alerts, revenue trends, top retailers.
- `GET /api/analytics/dashboard` | `protect`, `authorize('wholesaler')` | Executive dashboard metrics and trend lines.
- `GET /api/analytics/overview` | `protect`, `authorize('wholesaler')` | Alias for executive dashboard metrics.
- `GET /api/analytics/products` | `protect`, `authorize('wholesaler')` | Product performance, velocities, margins, and stock health.
- `GET /api/analytics/retailers` | `protect`, `authorize('wholesaler')` | Retailer performance, ordering frequency, average ticket, outstanding balances.
- `GET /api/analytics/inventory` | `protect`, `authorize('wholesaler')` | Inventory valuation, stock aging, turnover rates.
- `GET /api/analytics/inventory-intelligence` | `protect`, `authorize('wholesaler')` | Reorder points, safety stock calculations, stockout risk predictions.
- `GET /api/analytics/credit` | `protect`, `authorize('wholesaler')` | Credit portfolio risk distribution, aging buckets (0-30, 31-60, 60+ days).
- `GET /api/analytics/credit-intelligence` | `protect`, `authorize('wholesaler')` | Credit scoring algorithm and retailer default risk classification.
- `GET /api/analytics/retailers/:retailerId/insights` | `protect`, `authorize('wholesaler')` | Detailed 360-degree analytics for a specific retailer.
- `GET /api/analytics/retailer-360/:retailerId` | `protect`, `authorize('wholesaler')` | Alias for retailer 360-degree analytics.
- `GET /api/analytics/reorder-recommendations` | `protect`, `authorize('wholesaler')` | Algorithmic reorder recommendations based on historical demand velocity.
- `GET /api/analytics/smart-reorder` | `protect`, `authorize('wholesaler')` | Backwards compatible smart reorder suggestions.
- `GET /api/analytics/smart-reorder/:retailerId` | `protect`, `authorize('wholesaler')` | Backwards compatible retailer-specific smart reorder suggestions.
- `GET /api/analytics/credit-score/:retailerId` | `protect`, `authorize('wholesaler')` | Algorithmic calculation of retailer trust score (0-100).
- `GET /api/analytics/network-demand` | `protect`, `authorize('wholesaler')` | Aggregated demand forecasting across the wholesaler's retailer network.

#### 11. Audit Module (`/api/audit`) (1 endpoint)
- `GET /api/audit` | `protect`, `authorize('wholesaler', 'admin')` | Paginated audit log records filtered by tenant.

---

### 3.4 Key Business Workflows

```mermaid
flowchart TD
    subgraph Onboarding
        R1[Retailer Registers] --> R2[Unlinked / Status Active]
        W1[Wholesaler Searches Retailer Email] --> W2[Link Retailer & Set Credit Limit]
        W2 --> R3[Retailer Connected to Wholesaler]
    end

    subgraph Order_Lifecycle
        R3 --> O1[Retailer Selects Products & Places Order]
        O1 -->|Payment: Credit| C1{Credit Due + Total <= Limit?}
        C1 -->|Yes| O2[Order Created: Status Pending]
        C1 -->|No| E1[Order Rejected: Limit Exceeded]
        O1 -->|Payment: Cash / UPI| O2
        O2 -->|Wholesaler Approves| O3[Status: Approved]
        O3 -->|Wholesaler Dispatches| O4{Stock Available >= Qty?}
        O4 -->|Yes| O5[Status: Dispatched & Stock Decremented]
        O4 -->|No| E2[Dispatch Blocked: Out of Stock]
        O5 -->|Fulfillment Complete| O6[Status: Delivered]
        O2 -.->|Wholesaler Cancels| O7[Status: Cancelled & Credit Recredited]
    end
```

---

## 4. Build, Lint & Safe Test Execution Baseline

### 4.1 Verification Commands Executed & Actual Results

| Target | Command | Verification Method | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Client Tests** | `node --test client/src/tests/cart.test.js` | Direct execution | 2 tests passed, 0 failures, 1 suite. Duration: ~187ms. | **PASS** |
| **Client Test Coverage** | `node --test --experimental-test-coverage client/src/tests/cart.test.js` | Native Node 22 coverage flag | 100% line coverage on `cart.test.js` (83.33% branch coverage). | **PASS** |
| **Client Linter** | `& .\client\node_modules\.bin\eslint.cmd client\src\App.jsx` | Invoked local ESLint binary | `ESLint couldn't find an eslint.config.(js\|mjs\|cjs) file`. Exit Code: 1. | **FAIL (Missing Config)** |
| **Client Build** | Inspect `client/dist/` | Read-only artifact check | Existing distribution bundle verified: `index-BY37hCG5.js` (958 KB), `index-Bhji4R1s.css` (46.6 KB). | **PASS (Artifacts Present)** |
| **Server Linter** | Inspect `server/package.json` | Manifest check | No linter (ESLint, Prettier, Biome) configured or installed in `devDependencies`. | **N/A (Not Configured)** |
| **Server Tests** | `npm test` in `server/` | Code safety inspection | **Execution skipped for safety.** All test files connect to live cloud Atlas MongoDB and invoke `deleteMany`. | **BLOCKED (Safety Risk)** |
| **Mobile Tests** | Inspect `mobile/test/widget_test.dart` | Code inspection | Template test references `MyApp()` which does not exist in `mobile/lib/main.dart` (`DistroOSApp`). | **FAIL (Broken Code)** |

---

## 5. Code-Level Security & Architecture Review

### 5.1 Tenant Isolation Analysis
- **Wholesaler Boundary (`wholesaler` ID):**  
  The application utilizes a multi-tenant model where Wholesalers represent tenant boundaries. In `product.service.js`, `order.service.js`, `retailer.service.js`, and `salesman.service.js`, queries generally enforce `{ wholesaler: req.user.wholesaler || req.user.id }`.
- **IDOR Check on Product Queries:**  
  In `product.service.js` (`getProductById`, `updateProduct`, `deleteProduct`), the `wholesaler` ID is explicitly included in the query predicate. A wholesaler cannot view, mutate, or soft-delete products belonging to another wholesaler.
- **Retailer-Wholesaler 1-to-1 Constraint:**  
  In `user.model.js`, `wholesaler` is a single `ObjectId` reference, meaning a retailer can only belong to **one wholesaler at a time**. `linkRetailer` (`retailer.service.js` line 16) explicitly throws `409 Conflict` if the retailer is already linked to another wholesaler.

### 5.2 Authentication & Session Architecture
- **In-Memory Access Tokens:**  
  `AuthContext.jsx` stores the JWT access token strictly in a module-scoped memory variable (`_accessToken`), avoiding `localStorage` / `sessionStorage` XSS theft.
- **HTTP-Only Refresh Token Cookie:**  
  Refresh tokens are delivered in an `httpOnly`, `sameSite: 'strict'` cookie (in production).
- **Refresh Token Rotation & Invalidation Gap:**  
  In `auth.service.js` (`refreshSession`), refresh tokens are rotated and stored in an array on the `User` document. However, if token reuse is detected (`user.refreshTokens.includes(token) === false`), the service clears the current cookie but **does not invalidate the user's other active sessions**. Under RFC 6819, token reuse should trigger immediate revocation of all sessions belonging to that user.

### 5.3 Identified Defects & Vulnerabilities

#### Finding 1: PaymentStatus Overwrite Bug on Cash/UPI Orders (Confirmed Backend Defect)
- **Location:** `server/src/modules/orders/order.service.js` (line 100) & `server/src/modules/orders/order.model.js` (lines 57–66)
- **Detail:** In `order.service.js`, when an order is created with `paymentType: 'cash'`, `paymentStatus` is initialized to `'paid'`. However, `amountPaid` is not set and defaults to `0`. `order.model.js` has a `pre('save')` hook:
  ```javascript
  if (this.isModified('amountPaid') || this.isModified('totalAmount')) {
    this.balanceDue = Math.max(0, this.totalAmount - (this.amountPaid || 0))
    if (this.balanceDue === 0) {
      this.paymentStatus = 'paid'
    } else if (this.amountPaid > 0) {
      this.paymentStatus = 'partial'
    } else {
      this.paymentStatus = 'unpaid'
    }
  }
  ```
  Because `totalAmount` is modified on creation and `amountPaid` is `0`, `balanceDue` becomes equal to `totalAmount`, and the hook **overwrites `paymentStatus` back to `'unpaid'`**!
- **Impact:** All cash and UPI orders immediately become marked as unpaid.

#### Finding 2: Insecure Randomness in Password Reset OTP (Confirmed Security Weakness)
- **Location:** `server/src/modules/auth/auth.service.js` (line 154)
- **Detail:** OTP generation uses:
  ```javascript
  const otp = Math.floor(100000 + Math.random() * 900000).toString()
  ```
  `Math.random()` is a pseudo-random number generator (PRNG) and is not cryptographically secure. It should use Node.js's native `crypto.randomInt(100000, 1000000)`.

#### Finding 3: Unthrottled OTP Verification / Brute Force Risk (Confirmed Security Weakness)
- **Location:** `server/server.js` (lines 59–62) & `server/src/modules/auth/auth.routes.js` (line 18)
- **Detail:** Rate limiting (`authLimiter`) is mounted on `/api/auth/login` and `/api/auth/forgot-password`, but **not on `/api/auth/verify-otp`**. Furthermore, the `User` model does not maintain an OTP failure attempt counter. An attacker can brute-force the 6-digit OTP space (900,000 combinations) during the 10-minute expiry window.

#### Finding 4: Permanent Pre-Verified OTP State (Confirmed Logic Weakness)
- **Location:** `server/src/modules/auth/auth.service.js` (lines 189 & 208)
- **Detail:** When `/api/auth/verify-otp` succeeds, it sets `user.resetOtp = 'VERIFIED'`. There is no expiration timestamp set on this state. If the user does not execute the password reset immediately, anyone with the victim's email can execute `/api/auth/reset-password` at any time without entering the OTP.

#### Finding 5: Unbounded Product Image Uploads (Confirmed Security Weakness)
- **Location:** `server/src/middleware/upload.middleware.js` (lines 5–13)
- **Detail:** Unlike `avatarUpload.middleware.js` (which enforces a 2MB limit and MIME type filter), `upload.middleware.js` sets no `fileSize` limit and no `fileFilter`. Attackers could upload arbitrarily large files through the product creation or update routes.

#### Finding 6: Memory Exhaustion Vector in Excel Bulk Upload (Confirmed Security Weakness)
- **Location:** `server/src/middleware/excelUpload.middleware.js` (lines 4 & 29–31)
- **Detail:** `excelUpload` uses `multer.memoryStorage()` with a `fileSize` limit of 25MB. Uploaded files are buffered directly into Node's V8 heap memory. Multiple concurrent uploads of 25MB spreadsheets could cause memory exhaustion and crash the process.

#### Finding 7: In-Memory Rate Limiter Memory Leak (Confirmed Weakness)
- **Location:** `server/src/middleware/rateLimit.middleware.js` (lines 3–28)
- **Detail:** Rate limiting records are stored in a JavaScript `Map` (`requestCounts = new Map()`). Old entries are never deleted or pruned on a timer. In a production environment with rotating or spoofed client IPs, the Map will grow monotonically over time.

#### Finding 8: Order Stock Reservation Timing & Overselling (Suspected Concurrency Vulnerability)
- **Location:** `server/src/modules/orders/order.service.js` (lines 58–60 & 205–230)
- **Detail:** When an order is placed (`createOrder`), the service checks `if (product.stock < quantity)`, but **does not reserve or decrement the stock**. Stock decrement only occurs when the wholesaler advances the order status to `'dispatched'`. If multiple retailers place orders concurrently for the last remaining inventory, all orders are accepted in `pending` state, creating oversold phantom orders that fail upon dispatch.

#### Finding 9: Missing Atomic Transactions on Order & Credit Operations (Suspected Consistency Vulnerability)
- **Location:** `server/src/modules/orders/order.service.js` (lines 93–115) & `server/src/modules/credit/credit.service.js`
- **Detail:** Order creation, credit balance adjustment, transaction ledger recording, and audit logging execute as sequential independent MongoDB operations without a Mongoose session transaction (`session.startTransaction()`). If the server terminates or an unhandled exception occurs after `Order.create` but before `creditAccount.save()`, the credit ledger and order status will permanently drift.

#### Finding 10: Disconnected Salesman Dashboard & Orphaned Registration (Confirmed Defect)
- **Location:** `client/src/pages/dashboard/salesman/SalesmanDashboard.jsx` & `server/src/modules/auth/auth.service.js`
- **Detail:** `SalesmanDashboard.jsx` is entirely hardcoded mock data. Additionally, while `/register` permits registering with `role: 'salesman'`, the backend contains no `linkSalesman` endpoint. Any self-registered salesman remains with `wholesaler: null` and is completely unusable.

#### Finding 11: Retailer Dashboard Credit UI Disconnection (Confirmed Frontend Defect)
- **Location:** `client/src/pages/dashboard/retailer/RetailerDashboard.jsx` (lines 1678–1755)
- **Detail:** The Retailer account view displays hardcoded mock metrics (`₹25,000` limit, `₹8,200` due, `₹16,800` available) because the backend credit routes (`/api/credit/*`) are restricted strictly to wholesalers (`authorize('wholesaler')`).

#### Finding 12: Admin Audit Log Zero-Result Bug (Confirmed Backend Defect)
- **Location:** `server/src/modules/audit/audit.controller.js` (line 5) & `audit.service.js` (line 25)
- **Detail:** `audit.routes.js` permits both `'wholesaler'` and `'admin'`. However, `audit.controller.js` passes `req.user.id` into `getAuditLogs`, which filters by `{ wholesaler: wholesalerId }`. Because an admin is not a wholesaler, this query always yields 0 results.

#### Finding 13: High-Frequency Order Number Collision Risk (Suspected Defect)
- **Location:** `server/src/modules/orders/order.model.js` (lines 53–56)
- **Detail:** Order numbers are generated as `ORD-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`. The 6-digit timestamp rolls over every ~16.6 minutes, and the random suffix only has 9,000 possibilities. Concurrent order spikes will trigger MongoDB `E11000` duplicate key collisions.

---

## 6. Isolated Test Environment Strategy (Zero-Risk Setup)

### 6.1 Cloud Database Risk Analysis
The current `server/.env` contains:
```
MONGODB_URI=mongodb+srv://...cluster0.tjxttro.mongodb.net/distroos?appName=Cluster0
```
This is a hosted MongoDB Atlas cloud cluster. Running integration tests directly against this database risks:
1. Accidental deletion of actual development, staging, or demonstration data via test `deleteMany` operations.
2. Contaminating the shared database with synthetic test records if teardown routines fail.
3. Test failures caused by internet latency, connection drops, or external Atlas maintenance.

### 6.2 Recommended Test Environment Architecture

```mermaid
flowchart LR
    subgraph Test_Runner
        TR[Node.js Test Runner: node --test]
    end

    subgraph Safe_Test_Environment
        ENV[".env.test (NODE_ENV=test)"]
        MMS["mongodb-memory-server OR Local Docker MongoDB"]
        GUARD["Pre-flight Fail-Safe Guard"]
    end

    subgraph Production_Cloud
        ATLAS["Cloud MongoDB Atlas (LOCKED / UNTOUCHED)"]
    end

    TR --> ENV
    ENV --> GUARD
    GUARD -->|Pass: Local / In-Memory| MMS
    GUARD -.->|ABORT: Cloud URI Detected| ATLAS
```

### 6.3 Implementation Steps for Zero-Risk Integration Testing

1. **Pre-Flight Database Safety Guard:**  
   Implement a helper `tests/test_helper.js` imported by all integration tests:
   ```javascript
   import mongoose from 'mongoose'
   
   export const connectTestDB = async () => {
     const uri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI
     if (!uri || uri.includes('mongodb.net') || uri.includes('cluster0')) {
       throw new Error('FATAL SAFETY VIOLATION: Integration tests attempted to run against cloud Atlas database! Use an isolated local or in-memory MongoDB.')
     }
     await mongoose.connect(uri)
   }
   ```
2. **Ephemeral In-Memory Database:**  
   Introduce `mongodb-memory-server` as a `devDependency` in `server/package.json`. In-memory MongoDB requires zero external setup, runs completely in RAM, provides instant database provisioning, and guarantees 100% isolation.
3. **Multi-Tenant Synthetic Data Seeding:**  
   For tenant isolation verification, seed two distinct wholesaler tenants:
   - **Tenant Alpha:** `wholesaler_alpha@test.local`, Retailer Alpha-1, Salesman Alpha-1, Product Alpha-100.
   - **Tenant Beta:** `wholesaler_beta@test.local`, Retailer Beta-1, Salesman Beta-1, Product Beta-200.
   Automated test assertions will verify that Tenant Alpha credentials cannot read, modify, or order Tenant Beta’s products, orders, or credit accounts.

---

## 7. Tooling Evaluation & Recommendations

To maintain a lean dependency profile, new testing dependencies are recommended only where existing capabilities do not suffice:

| Testing Category | Existing / Available Tool | Recommended Solution | Justification |
| :--- | :--- | :--- | :--- |
| **Unit & Integration Tests** | `node:test`, `node:assert` (built-in Node 22) | **Retain `node:test`** | Native to Node.js 22, zero extra dependencies, extremely fast startup, native TAP output. |
| **Test Coverage** | None in package.json | **`node --test --experimental-test-coverage`** | Native to Node 22, verified working in client audit, zero extra dependencies. |
| **Test Database** | Remote MongoDB Atlas | **`mongodb-memory-server`** *(New devDep)* | Critical safety requirement to isolate tests from cloud Atlas. |
| **HTTP API Testing** | None (tests currently invoke services directly) | **`supertest`** *(New devDep)* OR Node 22 native `fetch` against running `app.listen(0)` | Supertest allows testing Express middleware chains, auth guards, and validation logic without port collisions. |
| **Browser Automation (E2E)** | None | **Playwright** *(New devDep)* | Best-in-class multi-browser testing, network mocking, screenshot/video recording for visual evidence. |
| **Static Code & Security Linting** | ESLint v9 (installed but unconfigured in client) | **Configure `eslint.config.js`** + add `eslint` to server | Leverage already-installed ESLint v9 packages; add `eslint-plugin-security` for static vulnerability detection. |
| **Load & Stress Testing** | None | **`autocannon`** *(Node CLI tool)* | Lightweight, scriptable, zero-config HTTP benchmarking tool to test rate limiters and order concurrency safely. |

---

## 8. Prioritized Testing Plan & Roadmap

```mermaid
flowchart TD
    P1[Phase 1: Environment Isolation & Safety Harness] --> P2[Phase 2: Tenant Isolation & IDOR Verification]
    P2 --> P3[Phase 3: Authentication & RBAC Hardening]
    P3 --> P4[Phase 4: Order Concurrency & Ledger Integrity]
    P4 --> P5[Phase 5: Input Validation & File Upload Security]
    P5 --> P6[Phase 6: Frontend State & Integration Testing]
    P6 --> P7[Phase 7: End-to-End Browser Journeys]
    P7 --> P8[Phase 8: Non-Destructive Load & Stress Benchmarks]
```

### Phase 1: Environment Isolation & Safety Harness (Immediate Priority)
- [ ] Add `TEST_MONGODB_URI` support and install `mongodb-memory-server` in `server/`.
- [ ] Implement database pre-flight safety check to block execution against `cluster0.tjxttro.mongodb.net`.
- [ ] Provide `client/eslint.config.js` to enable linting across the React frontend.
- [ ] Remove or archive abandoned root server files (`server/controllers`, `server/routes`, `server/models`, etc.).

### Phase 2: Tenant Isolation & IDOR Verification (High Priority)
- [ ] Cross-Tenant Product Read/Write: Verify Wholesaler A cannot retrieve, update, or soft-delete Wholesaler B's products.
- [ ] Cross-Tenant Order Injection: Verify Retailer A (linked to Wholesaler A) cannot place orders for Wholesaler B's products.
- [ ] Cross-Tenant Credit Tampering: Verify Wholesaler A cannot debit, repay, or view Wholesaler B's retailer credit accounts.
- [ ] Retailer Data Leakage: Verify Retailer A cannot query orders or credit ledgers belonging to Retailer B.

### Phase 3: Authentication, RBAC & OTP Security (High Priority)
- [ ] RBAC Enforcement Suite: Test all 72 endpoints against unauthenticated requests (verify 401) and unauthorized roles (verify 403).
- [ ] OTP Brute-Force Testing: Verify rate limiting and maximum attempt lockout on `/api/auth/verify-otp`.
- [ ] Password Reset State Machine: Verify password reset rejects non-verified emails and expires the `'VERIFIED'` token state.
- [ ] Refresh Token Rotation: Test concurrent refresh requests and verify session revocation on token reuse.

### Phase 4: Order Concurrency, Stock & Credit Integrity (High Priority)
- [ ] PaymentStatus Lifecycle Test: Verify `cash` and `upi` orders retain `paymentStatus: 'paid'` and set `amountPaid = totalAmount`.
- [ ] Concurrent Order Stock Overselling: Simulate simultaneous order placement for low-stock items to verify stock invariants.
- [ ] Concurrent Credit Exhaustion: Simulate simultaneous credit orders to verify retailer credit limits cannot be breached.
- [ ] Order Cancellation Ledger Invariant: Verify credit refunds accurately balance debits upon order cancellation.

### Phase 5: Input Validation & File Upload Security (Medium Priority)
- [ ] Excel Upload Fuzzing: Test malicious/malformed Excel and CSV uploads against `/api/products/bulk-upload`.
- [ ] Image Upload Restrictions: Verify oversized image uploads (>5MB) and non-image MIME types are rejected on `/api/products`.
- [ ] Boundary Value Analysis: Test negative numbers, non-numeric strings, and SQL/NoSQL injection payloads in price, stock, and credit limit fields.

### Phase 6: Frontend State & Component Integration (Medium Priority)
- [ ] AuthContext Restoration & Silent Refresh: Test token expiry recovery and logout state cleanup.
- [ ] Cart Calculation Invariants: Expand `cart.test.js` to cover coupon logic, multi-item tax/discounts, and zero-stock handling.
- [ ] ProtectedRoute Navigation: Verify unauthorized URL access redirects properly based on role.

### Phase 7: End-to-End User Journey Automation (Medium Priority)
- [ ] Wholesaler Journey: Login -> Add Product -> Link Retailer -> Approve Order -> Dispatch -> Confirm Delivered.
- [ ] Retailer Journey: Login -> Browse Catalog -> Add to Cart -> Checkout with Credit -> Verify Order History.
- [ ] Admin Journey: Login -> Wholesalers Table -> Toggle Wholesaler Status -> Verify Wholesaler Login State.

### Phase 8: Performance Benchmarks & Non-Destructive Load Testing (Low Priority)
- [ ] Autocannon baseline on `GET /api/health` and `GET /api/products`.
- [ ] Benchmark latency on analytics aggregation TVFs and `/api/analytics/command-center`.
- [ ] Verify `apiLimiter` (300 req/15m) and `authLimiter` (100 req/15m) trigger `429/403` responses under sustained load.

---

## 9. Summary Table: Confirmed Findings vs. Suspected Issues

| Category | Finding Description | Severity | Verification Status | File / Code Location |
| :--- | :--- | :--- | :--- | :--- |
| **Environment** | Test suites connect to live cloud Atlas MongoDB and delete data | **CRITICAL** | **Confirmed** | `server/tests/*.js` |
| **Logic Bug** | `paymentStatus` overwritten to `'unpaid'` on cash/upi orders | **HIGH** | **Confirmed** | `server/src/modules/orders/order.service.js:100` |
| **Security** | OTP generated using insecure `Math.random()` | **HIGH** | **Confirmed** | `server/src/modules/auth/auth.service.js:154` |
| **Security** | `/api/auth/verify-otp` has no rate limit or attempt counter | **HIGH** | **Confirmed** | `server/server.js:59-62`, `auth.routes.js:18` |
| **Security** | Permanent unexpired `'VERIFIED'` OTP state | **HIGH** | **Confirmed** | `server/src/modules/auth/auth.service.js:189,208` |
| **Security** | No file size limit on product image uploads | **MEDIUM** | **Confirmed** | `server/src/middleware/upload.middleware.js` |
| **Security** | 25MB Excel upload buffered in Node heap memory | **MEDIUM** | **Confirmed** | `server/src/middleware/excelUpload.middleware.js` |
| **Architecture**| In-memory rate limiter `Map` memory leak | **LOW** | **Confirmed** | `server/src/middleware/rateLimit.middleware.js:3` |
| **Feature Gap** | Salesman dashboard uses hardcoded mock data | **HIGH** | **Confirmed** | `client/src/pages/dashboard/salesman/SalesmanDashboard.jsx` |
| **Feature Gap** | Self-registered salesmen cannot be linked | **MEDIUM** | **Confirmed** | `server/src/modules/salesmen/` |
| **Feature Gap** | Retailer dashboard displays hardcoded credit numbers | **MEDIUM** | **Confirmed** | `client/src/pages/dashboard/retailer/RetailerDashboard.jsx:1678` |
| **Bug** | Admin audit log route always returns 0 logs | **MEDIUM** | **Confirmed** | `server/src/modules/audit/audit.controller.js:5` |
| **Inconsistency**| Profile/password updates have dual conflicting routes | **MEDIUM** | **Confirmed** | `auth.controller.js` vs `profile.controller.js` |
| **Tooling Gap** | ESLint v9 installed without config file | **MEDIUM** | **Confirmed** | `client/` root |
| **Concurrency** | Stock overselling due to delayed reservation | **HIGH** | *Suspected* | `server/src/modules/orders/order.service.js:58` |
| **Concurrency** | Credit limit race condition on concurrent orders | **HIGH** | *Suspected* | `server/src/modules/orders/order.service.js:84` |
| **Concurrency** | Order number collision on `ORD-${timestamp}-${random}` | **MEDIUM** | *Suspected* | `server/src/modules/orders/order.model.js:53` |
| **Integrity** | Missing multi-document transactions across orders/credit | **HIGH** | *Suspected* | `server/src/modules/orders/order.service.js` |
| **Mobile Gap** | 3 empty 0-byte widget files & broken Flutter template test | **LOW** | **Confirmed** | `mobile/` |
| **Code Drift** | Abandoned legacy MVC files in server root | **LOW** | **Confirmed** | `server/controllers/`, `server/models/`, etc. |


---

## 10. Phase 2 Remediation & Test Verification Record

Following the Phase 1 read-only repository audit and testing baseline, systematic remediation and verification were conducted. The table below outlines all vulnerabilities, bugs, and architectural gaps that have been addressed and verified with automated test suites.

### 10.1 Completed Remediation Matrix

| Category | Issue Addressed | Remediation Applied | Files Modified | Verification Method |
| :--- | :--- | :--- | :--- | :--- |
| **Test Safety** | Dangerous test execution against live MongoDB Atlas cluster | Created pre-flight guard blocking runs against `mongodb.net`/`cluster0` unless `ALLOW_CLOUD_TEST_RUN=true` | `server/tests/test_helper.js` | Automated assertion in `security_and_integrity.test.js` |
| **Logic Bug** | `paymentStatus` overwritten to `'unpaid'` on cash/upi orders | Initialized `amountPaid = totalAmount`, `balanceDue = 0`, and `paymentStatus = 'paid'` on upfront orders | `server/src/modules/orders/order.service.js` | Automated invariant test in `security_and_integrity.test.js` |
| **Security** | Insecure OTP generation via `Math.random()` | Replaced with CSPRNG `crypto.randomInt(100000, 1000000)` | `server/src/modules/auth/auth.service.js` | Automated entropy and range distribution test |
| **Security** | OTP brute-force vulnerability & unexpiring verified state | Added 5-attempt lockout counter and 10-minute expiry window on verified OTP state | `server/src/modules/users/user.model.js`, `auth.service.js` | Automated lockout test (asserts attempt 6 fails and clears token) |
| **Security** | Unprotected OTP verification & password reset endpoints | Added `/api/auth/verify-otp` and `/api/auth/reset-password` to `authLimiter` | `server/server.js` | Code review and server route mapping |
| **Stability** | Memory leak in in-memory rate limiter Map | Added unref-ed periodic cleanup interval to prune expired IP entries | `server/src/middleware/rateLimit.middleware.js` | Automated rate limit invariant test |
| **Security** | Unrestricted product image upload sizes | Added 5MB `fileSize` limit and strict MIME whitelist (`jpeg`, `png`, `webp`) | `server/src/middleware/upload.middleware.js` | Code inspection & middleware configuration |
| **Tenant Boundary** | Salesman queries leaking retailers across all wholesalers | Enforced `wholesalerId` resolution for salesman roles in retailer queries | `server/src/modules/retailers/retailer.service.js`, `retailer.controller.js` | Automated multi-tenant role isolation test |
| **Feature Gap** | Inability for wholesalers to link self-registered salesmen | Added `POST /api/salesmen/link` endpoint | `server/src/modules/salesmen/salesman.routes.js`, `.controller.js`, `.service.js` | Route verification |
| **Feature Gap** | Retailers unable to query their own credit account | Added `GET /api/credit/my-credit` endpoint | `server/src/modules/credit/credit.routes.js`, `.controller.js`, `.service.js` | Route verification & frontend integration |
| **Bug** | Admin audit log query returning 0 records | Fixed platform-wide audit log query for admin role | `server/src/modules/audit/audit.controller.js`, `audit.service.js` | Query logic review |
| **Frontend Bug** | React 19 impurity and compiler warning in Input | Replaced `Math.random()` with React `useId()` | `client/src/components/ui/Input.jsx` | ESLint v9 compiler check |
| **Frontend Bug** | Broken JSX and undefined variable references in Retailer dashboard | Fixed stray placeholder JSX and replaced undefined `load()` with `setPage()` | `client/src/pages/dashboard/retailer/RetailerDashboard.jsx` | ESLint v9 flat config |
| **Frontend Wiring**| Retailer dashboard credit account displaying hardcoded mock data | Connected credit overview and usage bar to `GET /api/credit/my-credit` | `client/src/pages/dashboard/retailer/RetailerDashboard.jsx` | ESLint v9 pass & component state verification |
| **Frontend Wiring**| Salesman dashboard using 100% hardcoded mock data | Rewrote dashboard with live API calls to `/retailers`, `/products`, `/orders`, `/orders/stats`, integrated `useAuth()` session logout and Account Profile | `client/src/pages/dashboard/salesman/SalesmanDashboard.jsx` | ESLint v9 pass (0 errors) |
| **Tooling** | Missing ESLint configuration | Created ESLint flat config with React and React Hooks plugins | `client/eslint.config.js`, `client/package.json` | `npm --prefix client run lint` -> 0 errors |

---

### 10.2 Automated Test Execution Results

#### 1. Security & Data Integrity Test Suite (`server/tests/security_and_integrity.test.js`)
- **Suite 1: Database Pre-Flight Safety Guard:** PASS (blocks test execution against cloud Atlas MongoDB URI unless explicitly permitted)
- **Suite 2: Authentication Tokens & Cryptographic Verification:** PASS (generates access token with correct payload claims, rejects tampered/forged tokens, generates refresh token with dedicated secret)
- **Suite 3: Rate Limiter Middleware Invariants:** PASS (permits requests within quota and blocks when quota is exceeded)
- **Suite 4: OTP Generation & Brute-Force Defense Invariants:** PASS (generates 6-digit cryptographically secure numeric OTP within [100000, 999999], enforces 5-attempt lockout)
- **Suite 5: Order Payment & Balance Consistency Invariants:** PASS (initializes cash/upi orders with amountPaid = totalAmount and balanceDue = 0, credit orders with balanceDue = totalAmount)
- **Suite 6: Multi-Tenant Role Isolation Matrix:** PASS (enforces wholesaler-only catalog access, admin-only platform administration, retailer-wholesaler linkage boundary, and salesman tenant boundary)

**Summary:** 12 tests passed, 0 failures, 6 suites.

#### 2. Frontend Cart Calculation Suite (`client/src/tests/cart.test.js`)
- **Test 1:** Calculates subtotals and total count correctly for multiple items (PASS)
- **Test 2:** Filters out items with 0 quantity from cart totals (PASS)

**Summary:** 2 tests passed, 0 failures, 1 suite.

#### Combined Execution:
```bash
node --test client/src/tests/cart.test.js server/tests/security_and_integrity.test.js
```
- **Total Tests:** 14 passed, 0 failed, 8 suites.
- **Duration:** ~2.0 seconds.

---

### 10.3 Frontend Lint Verification
```bash
npm --prefix client run lint
```
- **Status:** PASS (0 errors, 29 warnings).
- **All previous syntax and reference errors resolved.**


---

## 11. Phase 2 Independent Security & Data Integrity Verification Report

### 11.1 Independent Verification Methodology
Following the mandate to independently verify repository changes without trusting prior assertions:
1. **Isolated Testing Invariant:** Zero test execution against cloud or production MongoDB Atlas (`cluster0.tjxttro.mongodb.net`). Built `server/tests/in_memory_db.js`, an in-memory document engine mocking Mongoose model queries (`$or`, `$in`, `$gte`, `$lte`, `$regex`, `$ne`, `$inc`, `$expr`), population, hooks, and chaining.
2. **Deterministic Hermetic Execution:** Tests execute hermetically in standard sandbox mode with zero external network access, completing in under 3 seconds.
3. **Double Verification Suite:** Automated suite (`server/tests/phase2_verification.test.js`) containing 22 focused negative and invariant tests, complemented by the 12-test `server/tests/security_and_integrity.test.js` suite (34 backend tests + 2 frontend tests = 36 total tests).

---

### 11.2 Findings & Verification by Domain

#### 1. Tenant Isolation Across Wholesalers (Verified via 11 Automated Tests)
| Domain | Verified Behavior | Negative Test Finding & Status | Code Reference |
| :--- | :--- | :--- | :--- |
| **Products** | Wholesaler A queries only return Wholesaler A products | Wholesaler A calling `getProductById`, `updateProduct`, `deleteProduct`, `adjustStock` on Wholesaler B product is rejected with `404 Not Found` | `product.service.js:100-150` |
| **Orders** | Wholesaler A queries only return Wholesaler A orders | Wholesaler A calling `getOrderById` or `updateOrderStatus` on Wholesaler B order is rejected with `403 Forbidden`; `recordOrderPayment` rejected with `404 Not Found` | `order.service.js:160-205, 345-360` |
| **Retailers** | Wholesaler A queries only return linked retailers | Wholesaler A calling `getRetailerById`, `updateRetailer`, `deleteRetailer` on Wholesaler B retailer rejected with `404 Not Found`. `linkRetailer` on already linked retailer rejected with `409 Conflict` | `retailer.service.js:90-178` |
| **Salesman Network** | Salesmen are strictly restricted to assigned wholesaler network | Salesman A calling `getRetailers` only receives Wholesaler A retailers (0 access to Wholesaler B). Fixed unauthenticated/unscoped `GET /api/salesmen` | `salesman.routes.js:9`, `salesman.service.js:34-37` |
| **Credit Ledgers** | Wholesaler A only retrieves Wholesaler A credit accounts | Wholesaler A calling `getRetailerCredit`, `debitCredit`, `repayCredit` on Wholesaler B retailer rejected with `404 Not Found`. Retailer A calling `getMyCredit` only gets their own account | `credit.service.js:5-85`, `credit.routes.js:11` |
| **Audit Logs** | Wholesaler A only retrieves Wholesaler A audit logs | Wholesaler A cannot override tenant boundary via query parameters (`?wholesalerId=wholesalerB`). Retailers and salesmen are blocked from audit route | `audit.routes.js:7`, `audit.controller.js:5` |
| **Admin APIs** | Admin endpoints strictly protected by `authorize('admin')` | Wholesaler, retailer, and salesman roles receive `403 Forbidden` on `/api/admin/*` | `admin.routes.js:7` |

#### 2. Authentication & Authorization Invariants (Verified via 6 Automated Tests)
- **Missing / Malformed Tokens:** Requests lacking `Authorization: Bearer <token>` are rejected with `401 Unauthorized` (`Access denied. No token provided.`).
- **Tampered / Forged Tokens:** Altered token signatures are rejected with `401 Unauthorized` (`Invalid access token.`).
- **Expired Tokens:** Expired access tokens throw `TokenExpiredError` and return `401 Unauthorized` (`Access token expired.`).
- **Suspended Accounts:** Users with `status: 'suspended'` receive `403 Forbidden` (`Your account has been suspended.`), immediately revoking active sessions.
- **OTP Expiration:** Expired OTPs (>10 mins) are rejected with `400 Bad Request` and wiped from the user record.
- **Brute-Force Lockout:** Exceeding 5 consecutive invalid OTP attempts locks out the user with `429 Too Many Requests` and wipes the OTP token.
- **Password Reset Authorization & Reuse Prevention:** Password reset requires a `'VERIFIED'` state within a 10-minute window. Once the password is reset, `resetOtp` is undefined, preventing token reuse.
- **Rate Limiting:** IP-based sliding window rate limiter blocks requests exceeding quota with `429 Too Many Requests`.

#### 3. Financial & Inventory Integrity (Verified via 5 Automated Tests)
- **Upfront Cash & UPI Orders:** Initialized with `amountPaid = totalAmount`, `balanceDue = 0`, and `paymentStatus = 'paid'`.
- **Store Credit Orders:** Initialized with `amountPaid = 0`, `balanceDue = totalAmount`, and `paymentStatus = 'unpaid'`, with balance added to retailer's credit ledger.
- **Credit Limit Enforcement:** Single order exceeding credit limit is blocked with `400 Bad Request`.
- **Concurrent Credit Orders Protection:** Replaced loose read-then-write credit check with atomic `Credit.findOneAndUpdate` containing `$expr: { $or: [{ $eq: ['$creditLimit', 0] }, { $lte: [{ $add: ['$currentDue', totalAmount] }, '$creditLimit'] }] }`. If order creation fails, atomic credit increment is rolled back.
- **Partial Order Payments:** Added `PATCH /api/orders/:id/payment` (`recordOrderPayment`) allowing wholesalers to record partial/full payments. Updates `amountPaid`, decreases `balanceDue`, transitions `paymentStatus` from `'unpaid'` to `'partial'` to `'paid'`, synchronizes retailer credit ledger, and writes audit log. Overpayment (> balanceDue) is rejected.
- **Stock Reservation & Rollback:** In `updateOrderStatus(..., 'dispatched')`, multi-item dispatch loop tracks decremented items. If an item fails stock reservation midway, all previously decremented items are immediately rolled back, preventing inventory leakage.
- **Order Cancellation Restoration:** Cancelling a dispatched order restores inventory for all items; cancelling an unpaid credit order restores retailer credit debt.
- **State Machine Fix:** Fixed `validTransitions.dispatched` in `order.service.js` to include `'cancelled'` so returned/rejected dispatches can be cleanly cancelled.

---

### 11.3 MongoDB Transaction Requirements & Atomicity Analysis (Task 5)

| Operation | Collections Involved | Risk Without Transactions | Current Mitigation / Atomicity Status | Production Transaction Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| **Credit Order Placement** | `Order`, `Credit`, `AuditLog` | Order created but credit ledger fails to update, or vice-versa | Atomic `Credit.findOneAndUpdate` with precondition + try/catch compensation rollback | Wrap in `session.withTransaction()` on MongoDB replica sets |
| **Multi-Item Dispatch** | `Product` (N docs), `Order`, `AuditLog` | Item 1 decrements stock, Item 2 fails; inventory leaked | Decrement tracking array with automated compensation rollback loop on failure | Wrap in `session.withTransaction()` on MongoDB replica sets |
| **Order Cancellation** | `Product` (N docs), `Credit`, `Order`, `AuditLog` | Order cancelled but inventory or debt restoration fails | Sequential updates with status verification | Wrap in `session.withTransaction()` on MongoDB replica sets |
| **Order Payment** | `Order`, `Credit`, `AuditLog` | Order marked paid but credit debt deduction fails | Atomic sequential update with order balance check | Wrap in `session.withTransaction()` on MongoDB replica sets |

---

### 11.4 Comprehensive Test Suite Results

```bash
npm --prefix server test
```
```
> node --test tests/phase2_verification.test.js tests/security_and_integrity.test.js

# tests 34
# suites 16
# pass 34
# fail 0
# cancelled 0
# skipped 0
# duration_ms 2530.9ms
```

```bash
node --test client/src/tests/cart.test.js server/tests/phase2_verification.test.js server/tests/security_and_integrity.test.js
```
```
# tests 36
# suites 17
# pass 36
# fail 0
# cancelled 0
# skipped 0
# duration_ms 2856.2ms
```

#### Code Coverage Summary (Node.js Experimental Coverage)
- **`auth.middleware.js`:** 88.89% Lines, 100% Functions
- **`rateLimit.middleware.js`:** 82.46% Lines
- **`audit.service.js`:** 96.15% Lines, 100% Functions
- **`order.service.js`:** 70.65% Lines, 66.67% Functions
- **`credit.service.js`:** 55.93% Lines, 88.89% Functions
- **`product.service.js`:** 58.02% Lines, 62.50% Functions
- **`security_and_integrity.test.js`:** 97.92% Lines, 100% Functions
- **`phase2_verification.test.js`:** 100% Lines, 98.98% Functions
- **All Files Overall:** 73.56% Line Coverage across entire server test harness.

---

### 11.5 Verified Fixes vs. Remaining Risks

#### Verified Fixes:
1. **Multi-tenant isolation verified:** Zero cross-tenant leakage across Products, Orders, Retailers, Credit, Salesmen, and Audit Logs.
2. **Salesman endpoint leakage eliminated:** `salesman.routes.js` and `salesman.service.js` now enforce wholesaler/admin authorization.
3. **Financial integrity validated:** Cash/UPI upfront calculations, partial order payments, credit limit atomic enforcement, and overpayment prevention.
4. **Inventory integrity validated:** Mid-dispatch stock reservation failures automatically roll back decremented stock.
5. **Authentication & Token defenses verified:** Tampered/expired tokens rejected; suspended users blocked; OTP 5-attempt brute-force lockout and OTP reuse prevented.

#### Remaining Architecture Risks & Recommendations:
1. **Standalone MongoDB vs. Replica Set Transactions:** Production MongoDB Atlas supports multi-document transactions (`session.withTransaction()`). In standalone development instances without replica sets, compensation loops handle rollbacks, but production should wrap order placement and multi-item dispatches in native replica set transactions.
2. **Order Number Sequential ID vs. Timestamp Hash:** `ORD-${timestamp}-${randomSuffix}` has low collision probability but is not strictly monotonic. Consider a persistent sequence counter for strict invoice numbering.


---

## 12. Phase 3: Full Application Workflow & Frontend Quality Audit

Full detailed audit report available at [`docs/DistroOS-Phase-3-Report.md`](file:///c:/DropBox/distribution_system_saas_project/distribution_system/docs/DistroOS-Phase-3-Report.md).

### 12.1 Audit Summary & Critical Bug Remediations
1. **Admin Dashboard API Binding:** Replaced 100% of hardcoded dummy arrays in `AdminDashboard.jsx` with live calls to `GET /api/admin/stats`, `GET /api/admin/wholesalers`, `GET /api/audit`, and `PATCH /api/admin/wholesalers/:id/status`.
2. **Wholesaler Retailer Filter Routing:** Fixed broken endpoint in `OrdersTab.jsx:106` (`/users/retailers` returning 404) by pointing to `/retailers`.
3. **Partial Order Payment Workflow:** Added "Record Payment" UI to `OrderDetailView.jsx` and exported `recordOrderPayment()` in `wholesaler.service.js` connecting to `PATCH /api/orders/:id/payment`.
4. **Modal Component Unification:** Updated `Modal.jsx` to normalize `Boolean(isOpen ?? open)`.
5. **Responsive Mobile/Tablet Optimization:** Collapsed desktop sidebars and eliminated horizontal scroll on viewports <= 768px in `WholesalerDashboard.jsx` and `index.css`.

### 12.2 Verification Test Matrix
- **Playwright E2E Suite (`server/tests/e2e_workflows.test.js`):** 5 of 5 tests passed (100% pass rate) covering Admin Onboarding, Wholesaler Payments, Retailer Checkout, Salesman Route Operations, and Mobile Layout Integrity.
- **Backend Security Suite (`npm --prefix server test`):** 34 of 34 tests passed.
- **Client Linter (`npm --prefix client run lint`):** 0 errors, 29 warnings.
- **Client Build (`npm --prefix client run build`):** Clean production bundle generated in 13.7s.
- **Workflow Screenshots:** 6 browser screenshots archived in `docs/screenshots/`.
