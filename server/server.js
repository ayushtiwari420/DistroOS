import './src/config/env.js'
import express      from 'express'
import cors         from 'cors'
import cookieParser from 'cookie-parser'

import connectDB    from './src/config/db.js'
import { errorHandler } from './src/middleware/error.middleware.js'
import { apiLimiter, authLimiter } from './src/middleware/rateLimit.middleware.js'

import authRoutes      from './src/modules/auth/auth.routes.js'
import orderRoutes     from './src/modules/orders/order.routes.js'
import productRoutes   from './src/modules/products/product.routes.js'
import retailerRoutes  from './src/modules/retailers/retailer.routes.js'
import salesmanRoutes  from './src/modules/salesmen/salesman.routes.js'
import creditRoutes    from './src/modules/credit/credit.routes.js'
import adminRoutes     from './src/modules/admin/admin.routes.js'
import profileRoutes   from './src/modules/profile/profile.routes.js'
import analyticsRoutes from './src/modules/analytics/analytics.routes.js'
import auditRoutes     from './src/modules/audit/audit.routes.js'

const app  = express()
const PORT = process.env.PORT || 5000

// ── Trust Proxy (Required for Render, Heroku, etc. to correctly recognize client IP and HTTPS) ──
app.set('trust proxy', 1)

// ── Connect DB ──
connectDB()

// ── CORS Configuration ──
const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((url) => url.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const allowedOrigins = [
  ...configuredOrigins,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true)
    const cleanOrigin = origin.replace(/\/+$/, '')
    if (allowedOrigins.includes(cleanOrigin)) return callback(null, true)
    // Allow any Vercel domain (*.vercel.app, preview or production)
    if (/^https:\/\/[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)*\.vercel\.app$/.test(cleanOrigin)) {
      return callback(null, true)
    }
    if (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(cleanOrigin)) {
      return callback(null, true)
    }
    console.warn(`[CORS] Request rejected from origin: ${origin}`)
    return callback(null, false)
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
}))

// ── Middleware ──
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

// ── Root & Health Status Endpoints ──
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'DistroOS API',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    health: '/api/health',
  })
})

app.get(['/health', '/api/health'], (req, res) => {
  res.json({
    status: 'ok',
    message: 'DistroOS API running (Modular Monolith)',
    environment: process.env.NODE_ENV || 'development',
    uptime: `${Math.floor(process.uptime())}s`,
    timestamp: new Date().toISOString(),
    routes: ['/auth', '/orders', '/products', '/retailers', '/salesmen', '/credit', '/admin', '/profile', '/analytics', '/audit']
  })
})

// ── Rate Limiting ──
app.use('/api', apiLimiter)
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/forgot-password', authLimiter)
app.use('/api/auth/verify-otp', authLimiter)
app.use('/api/auth/reset-password', authLimiter)

// Also rate limit non-prefixed auth endpoints for fallback safety
app.use('/auth/login', authLimiter)
app.use('/auth/forgot-password', authLimiter)
app.use('/auth/verify-otp', authLimiter)
app.use('/auth/reset-password', authLimiter)

// ── Modular Routes (Mounted under both /api and fallback /) ──
const mountRoutes = (prefix = '/api') => {
  app.use(`${prefix}/auth`,      authRoutes)
  app.use(`${prefix}/orders`,    orderRoutes)
  app.use(`${prefix}/products`,  productRoutes)
  app.use(`${prefix}/retailers`, retailerRoutes)
  app.use(`${prefix}/salesmen`,  salesmanRoutes)
  app.use(`${prefix}/credit`,    creditRoutes)
  app.use(`${prefix}/admin`,     adminRoutes)
  app.use(`${prefix}/profile`,   profileRoutes)
  app.use(`${prefix}/analytics`, analyticsRoutes)
  app.use(`${prefix}/audit`,     auditRoutes)
}

mountRoutes('/api')
// Support direct route without /api prefix for safety
mountRoutes('')

// ── Error handler ──
app.use(errorHandler)

app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 Server running on http://0.0.0.0:${PORT}`)
  console.log(`📦 Environment: ${process.env.NODE_ENV || 'development'}\n`)
})
