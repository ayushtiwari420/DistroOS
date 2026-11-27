<div align="center">

# 📦 DistroOS

### **Enterprise Multi-Tenant B2B Distribution & Supply Chain Operating System**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![Express](https://img.shields.io/badge/Express-5.x-lightgrey.svg)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%2F%20Mongoose-brightgreen.svg)](https://www.mongodb.com/)
[![Vite](https://img.shields.io/badge/Bundler-Vite%207-646CFF.svg)](https://vitejs.dev/)
[![Security Tests](https://img.shields.io/badge/Security%20Tests-34%2F34%20Passing-success.svg)](./server/tests/)
[![Deployment](https://img.shields.io/badge/Deploy-Vercel%20%2B%20Render-black.svg)](#-deployment)

<p align="center">
  A production-grade, multi-tenant B2B supply chain and distribution operating system connecting <b>Wholesalers</b>, <b>Retailers</b>, <b>Field Sales Representatives</b>, and <b>Platform Administrators</b> with real-time inventory intelligence, ledger-backed credit management, and field sales automation.
</p>

[Key Features](#-core-portals--features) • [Architecture](#-system-architecture) • [Screenshots](#-platform-walkthrough) • [Tech Stack](#-tech-stack) • [Quick Start](#-quick-start) • [Deployment](#-deployment) • [Security & Tests](#-security--integrity-guarantees)

---

</div>

## 📸 Platform Walkthrough

<div align="center">

### Wholesaler Command Center & Inventory Intelligence
![Wholesaler Dashboard](docs/screenshots/02-wholesaler-dashboard.png)

<br/>

### Real-Time B2B Order Processing & Dispatch
![Wholesaler Orders](docs/screenshots/03-wholesaler-orders.png)

<br/>

### Role-Specific Portals
| Retailer Order Booking & Credit | Field Salesman Daily Beat & Visits |
| :---: | :---: |
| ![Retailer Dashboard](docs/screenshots/04-retailer-dashboard.png) | ![Salesman Dashboard](docs/screenshots/05-salesman-dashboard.png) |

<br/>

### Platform Governance & Mobile Client
| Super Admin Tenant Control & Analytics | Field Sales Mobile Interface (Flutter) |
| :---: | :---: |
| ![Admin Overview](docs/screenshots/01-admin-overview.png) | ![Mobile View](docs/screenshots/06-mobile-view.png) |

</div>

---

## 🌟 Core Portals & Features

DistroOS delivers four dedicated, role-isolated portals tailored for every actor in the FMCG and wholesale distribution chain:

### 1. 🏢 Wholesaler Operating System
- **Product & SKU Catalog:** Multi-image upload, tiered wholesale pricing, category tagging, stock threshold warnings, and bulk Excel import/export.
- **Inventory Intelligence & Smart Reordering:** High-speed MongoDB aggregation pipelines that calculate consumption velocity, runout projections, and suggest automated purchase quantities.
- **Retailer Network & Credit Management:** Onboard retail partners, define custom credit limits, track balance dues, view transaction history, and record repayments.
- **Salesman Fleet Operations:** Assign geographical beats, designate specific retailers to sales reps, and monitor field booking activity.
- **Order Lifecycle Management:** Live order statuses (`Pending` ➔ `Confirmed` ➔ `Dispatched` ➔ `Delivered` / `Cancelled`) with automated inventory lock and restock rollbacks.
- **Financial Balances:** Split payment recording (Cash, UPI, Credit) with instant audit logs and payment verification.

### 2. 🏪 Retailer Self-Service Portal
- **Wholesale Catalog Discovery:** Real-time visibility into assigned wholesaler's catalog, stock levels, and exclusive tier pricing.
- **Multi-Item Quick Checkout:** Fast shopping cart with instant checkout support for Cash, UPI, or Credit on Account.
- **Credit Ledger Transparency:** Real-time view of remaining credit limit, total outstanding balance, and ledger repayment records.
- **Order Tracking & Receipts:** Live fulfillment updates and past order history with downloadable summaries.

### 3. 🛵 Field Salesman Mobile/Web Suite
- **Beat & Route Management:** Daily schedule of assigned retail stores for field sales visits.
- **On-Behalf Order Booking:** Place stock replenishment orders on behalf of retailers directly from the store counter.
- **Payment Collection Tracking:** Log on-the-spot cash/UPI collections and update order payment statuses in real-time.
- **Sales Performance Tracking:** Daily/monthly order booking volume, target achievements, and active store coverage.

### 4. 🛡️ Super Admin Control Center
- **Tenant Verification & Onboarding:** Review, approve, or suspend wholesaler organizations and manage platform access.
- **Platform Analytics:** Global Gross Merchandise Value (GMV), active tenant distribution, order velocities, and platform health.
- **Audit Logging & Security Center:** System-wide traceability of administrative actions, role changes, and security events.

---

## 🏗️ System Architecture

DistroOS is built as a **Modular Monolith** optimized for developer ergonomics, low latency, and strict multi-tenant boundary enforcement:

```mermaid
graph TD
    subgraph Clients
        Web["Web Client (React 19 + Vite)"]
        Mobile["Mobile App (Flutter / Dart)"]
    end

    subgraph Edge & Gateway
        Vercel["Vercel CDN (Frontend Host)"]
        ReverseProxy["Render Reverse Proxy (SSL Termination)"]
    end

    subgraph DistroOS Backend (Express 5 Modular Monolith)
        Trust["Trust Proxy & CORS Middleware"]
        AuthMid["Dual-Token JWT & Cookie Security"]
        RateLimit["Sliding Window Rate Limiters"]
        TenantGuard["Multi-Tenant Boundary Guard"]
        
        subgraph Modules
            AuthMod["Auth & OTP Module"]
            OrderMod["Orders & State Machine"]
            InventoryMod["Inventory & Smart Reorder"]
            CreditMod["Credit Ledger & Payments"]
            SalesmenMod["Field Sales & Beat Module"]
            AdminMod["Super Admin & Governance"]
            AuditMod["Audit Logging"]
        end
    end

    subgraph Data Layer
        Mongo[("MongoDB Atlas (Replica Set)")]
        Cloudinary[("Cloudinary (Media CDN)")]
    end

    Web --> Vercel
    Mobile --> ReverseProxy
    Vercel --> ReverseProxy
    ReverseProxy --> Trust
    Trust --> RateLimit
    RateLimit --> AuthMid
    AuthMid --> TenantGuard
    TenantGuard --> Modules
    Modules --> Mongo
    Modules --> Cloudinary
```

### Key Architectural Invariants
1. **Multi-Tenant Boundary:** Wholesaler A can never read, modify, or delete data belonging to Wholesaler B. Enforced at both the route middleware layer and service query level.
2. **Double-Entry Financial Accounting:** Every credit transaction creates linked balance mutations and unalterable audit trails.
3. **Atomic Inventory Operations:** Inventory is checked and reserved at checkout; order cancellations automatically trigger atomic inventory restorations.
4. **Dual-Token Authentication:** Short-lived access tokens (15m in memory) paired with HTTP-only, secure, `SameSite=None` refresh cookies for seamless cross-origin sessions across Vercel and Render.

---

## 💻 Tech Stack

| Domain | Technologies |
|---|---|
| **Frontend Web** | React 19, Vite 7, React Router 7, Chart.js, Lucide Icons, Modern CSS Variables |
| **Backend API** | Node.js (>=20.0.0), Express 5, Express Validator, Mongoose 9 |
| **Mobile App** | Flutter 3.x, Dart, Material 3 (Android & iOS) |
| **Database** | MongoDB Atlas / Local MongoDB (Replica Set / Document Database) |
| **Authentication** | JWT (JSON Web Tokens), HTTP-Only Cross-Site Cookies, Crypto-Secure Numeric OTPs |
| **Media & Assets** | Cloudinary API, Multer |
| **Testing** | Node.js Built-in Test Runner (`node:test`), In-Memory MongoDB Fixtures |
| **Deployment** | Vercel (Frontend SPA), Render (Backend Web Service), MongoDB Atlas (Cloud DB) |

---

## 📁 Repository Structure

```
DistroOS/
├── client/                     # React 19 + Vite Frontend SPA
│   ├── src/
│   │   ├── api/                # Axios/Fetch client with silent token refresh
│   │   ├── components/         # Reusable UI library (Tables, Modals, StatCards, Layouts)
│   │   ├── context/            # AuthContext, NotificationContext, ThemeContext
│   │   ├── pages/
│   │   │   ├── dashboard/      # Role dashboards (wholesaler, retailer, salesman, admin)
│   │   │   └── public/         # Landing page, Login, Register, Forgot Password
│   │   └── services/           # API integration services per domain
│   ├── vercel.json             # Vercel SPA client-side routing rewrites
│   └── vite.config.js          # Vite build & development proxy configuration
│
├── server/                     # Express 5 Modular Monolith API
│   ├── src/
│   │   ├── config/             # Database connection, environment fail-fast validation
│   │   ├── middleware/         # Auth, Tenant isolation, Rate-limiting, Error handling
│   │   ├── modules/            # Domain modules (auth, orders, products, credit, audit...)
│   │   └── utils/              # Token generation, OTP crypto, response helpers
│   ├── tests/                  # Automated integration & negative authorization test suites
│   └── server.js               # Express application entrypoint
│
├── mobile/                     # Flutter / Dart Cross-Platform Mobile Client
│   ├── lib/                    # Mobile screens, state services, and widgets
│   └── pubspec.yaml            # Flutter package dependencies
│
└── docs/                       # Quality reports, security audits, and QA checklists
    ├── screenshots/            # High-resolution application screenshots
    ├── DistroOS-Phase-3-Report.md
    └── DistroOS-QA-Baseline.md
```

---

## ⚡ Quick Start

### Prerequisites
- **Node.js**: `v20.0.0` or higher
- **npm**: `v9.0.0` or higher
- **MongoDB**: Local MongoDB instance or free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

### 1. Clone the Repository
```bash
git clone https://github.com/ayushtiwari420/DistroOS.git
cd DistroOS
```

### 2. Configure Backend
```bash
cd server
npm install

# Copy environment configuration
cp .env.example .env
```
Open `server/.env` and configure your credentials:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/distroos
JWT_ACCESS_SECRET=your_jwt_access_secret_min_32_characters
JWT_REFRESH_SECRET=your_jwt_refresh_secret_min_32_characters
CLIENT_URL=http://localhost:5173
```

Start the backend development server:
```bash
npm run dev
# API running on http://localhost:5000
```

### 3. Configure Frontend
In a new terminal window:
```bash
cd client
npm install

# Optional local overrides
cp .env.example .env.local
```

Start the frontend development server:
```bash
npm run dev
# Frontend running on http://localhost:5173
```

---

## 🧪 Security & Integrity Guarantees

DistroOS includes an automated security and negative-authorization test suite running on an isolated in-memory database to prevent test pollution against production databases.

Run the test suite:
```bash
npm --prefix server test
```

### Verified Test Matrix (34/34 Passing)
- **Tenant Isolation:**
  - Wholesaler A cannot retrieve, update, delete, or adjust stock on Wholesaler B's products.
  - Wholesaler A cannot read, update, or record payments for Wholesaler B's orders.
  - Salesmen are strictly restricted to retailers within their assigned wholesaler network.
  - Retailers can only access their own orders and credit ledgers.
  - Unauthorized roles are rejected from all administrative endpoints.
- **Authentication & Cryptography:**
  - Tampered, expired, and forged JWTs are rejected.
  - 6-digit numeric OTPs generated with cryptographically secure PRNG.
  - Rate limiting and brute-force lockouts enforced after consecutive failed OTP attempts.
- **Financial & Inventory Consistency:**
  - Split payment calculation (Cash, UPI, Credit) verified against balance due.
  - Credit limit checks prevent overdraft beyond agreed limits.
  - Concurrent order allocation integrity with rollback on cancellation.

---

## 🚀 Deployment

DistroOS is production-ready for deployment with **Vercel** (Frontend) and **Render** (Backend):

### Backend Deployment (Render)
1. Create a new **Web Service** on [Render](https://render.com) pointing to your GitHub repository.
2. Set **Root Directory** to `server`.
3. Set **Build Command** to `npm install` and **Start Command** to `npm start`.
4. Configure environment variables (`MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `NODE_ENV=production`, `CLIENT_URL`).

### Frontend Deployment (Vercel)
1. Import repository on [Vercel](https://vercel.com).
2. Set **Root Directory** to `client` and framework to `Vite`.
3. Set environment variable: `VITE_API_URL=https://<your-render-service>.onrender.com/api`.
4. Deploy! `client/vercel.json` automatically handles SPA routing.

---

## 📜 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

<div align="center">
  <sub>Built with ❤️ for modern distribution and logistics.</sub>
</div>
