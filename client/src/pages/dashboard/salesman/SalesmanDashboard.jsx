import { useState, useEffect } from 'react'
import Badge from '../../../components/ui/Badges'
import StatCard from '../../../components/ui/StatCard'
import { useAuth } from '../../../context/AuthContext'
import { apiClient as api } from '../../../api/client'
import AccountProfile from '../../../components/shared/AccountProfile'

// ── Helpers ───────────────────────────────────────────────────────────────────
const formatAmount = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`

const formatCompactAmount = (value) => {
  const amount = Number(value || 0)
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(0)}K`
  return formatAmount(amount)
}

const formatDateTime = (value) => {
  if (!value) return '-'
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
const navItems = [
  { icon: '📊', label: 'Dashboard', id: 'dashboard' },
  { icon: '🏪', label: 'My Retailers', id: 'retailers' },
  { icon: '📦', label: 'Place Order', id: 'order' },
  { icon: '📋', label: "My Orders", id: 'orders' },
  { icon: '📈', label: 'My Performance', id: 'performance' },
  { icon: '💳', label: 'My Account', id: 'account' },
]

function SalesmanSidebar({ active, setActive, collapsed, setCollapsed, user, onLogout }) {
  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'SM'

  return (
    <aside
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        width: collapsed ? 68 : 240,
        background: 'var(--navy-2)',
        borderRight: '1px solid var(--border)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 50,
        transition: 'width 0.3s ease',
        overflow: 'visible',
      }}
    >
      {/* Logo */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: collapsed ? '18px 0' : '18px 16px',
          justifyContent: collapsed ? 'center' : 'flex-start',
          borderBottom: '1px solid var(--border)',
          minHeight: 64,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 34,
            height: 34,
            background: 'var(--amber)',
            borderRadius: 8,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1rem',
            flexShrink: 0,
          }}
        >
          📦
        </div>
        {!collapsed && (
          <span
            style={{
              fontFamily: 'Sora,sans-serif',
              fontWeight: 700,
              fontSize: '1.1rem',
              color: 'var(--text)',
              whiteSpace: 'nowrap',
            }}
          >
            Distro<span style={{ color: 'var(--amber)' }}>OS</span>
          </span>
        )}
      </div>

      {/* Toggle */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        style={{
          position: 'absolute',
          top: 18,
          right: -16,
          width: 32,
          height: 32,
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: '50%',
          color: 'var(--text-muted)',
          fontSize: '0.8rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.2s',
          zIndex: 60,
          boxShadow: '0 2px 8px rgba(0,0,0,0.4)',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'var(--amber)'
          e.currentTarget.style.color = '#0A1628'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--card)'
          e.currentTarget.style.color = 'var(--text-muted)'
        }}
      >
        {collapsed ? '›' : '‹'}
      </button>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '16px 0 8px', overflowY: 'auto', overflowX: 'hidden' }}>
        {!collapsed && (
          <div
            style={{
              fontSize: '0.62rem',
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: 'var(--text-muted)',
              padding: '0 16px 8px',
              opacity: 0.6,
            }}
          >
            MENU
          </div>
        )}
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActive(item.id)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: collapsed ? '11px 0' : '10px 16px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              color: active === item.id ? 'var(--amber)' : 'var(--text-muted)',
              background: active === item.id ? 'rgba(245,158,11,0.1)' : 'transparent',
              borderLeft: active === item.id ? '2px solid var(--amber)' : '2px solid transparent',
              border: 'none',
              cursor: 'pointer',
              fontSize: '0.875rem',
              fontWeight: 500,
              transition: 'all 0.15s',
              whiteSpace: 'nowrap',
              fontFamily: 'DM Sans,sans-serif',
            }}
            title={collapsed ? item.label : ''}
            onMouseEnter={(e) => {
              if (active !== item.id) {
                e.currentTarget.style.background = 'rgba(245,158,11,0.06)'
                e.currentTarget.style.color = 'var(--text)'
              }
            }}
            onMouseLeave={(e) => {
              if (active !== item.id) {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = 'var(--text-muted)'
              }
            }}
          >
            <span style={{ fontSize: '1.1rem', width: 22, textAlign: 'center', flexShrink: 0 }}>
              {item.icon}
            </span>
            {!collapsed && <span>{item.label}</span>}
          </button>
        ))}
      </nav>

      {/* Profile & Logout */}
      <div style={{ paddingBottom: 16, borderTop: '1px solid var(--border)' }}>
        {!collapsed ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px 4px' }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--amber-dim)',
                border: '2px solid var(--amber)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.7rem',
                fontWeight: 800,
                color: 'var(--amber)',
                flexShrink: 0,
              }}
            >
              {initials}
            </div>
            <div style={{ overflow: 'hidden' }}>
              <div
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'var(--text)',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                }}
              >
                {user?.name || 'Sales Representative'}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {user?.phone || 'Field Sales'}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--amber-dim)',
                border: '2px solid var(--amber)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.7rem',
                fontWeight: 800,
                color: 'var(--amber)',
              }}
            >
              {initials}
            </div>
          </div>
        )}
        <button
          onClick={onLogout}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: collapsed ? '11px 0' : '10px 16px',
            justifyContent: collapsed ? 'center' : 'flex-start',
            color: 'var(--text-muted)',
            background: 'transparent',
            border: 'none',
            fontSize: '0.875rem',
            cursor: 'pointer',
            marginTop: 4,
            fontFamily: 'DM Sans,sans-serif',
          }}
        >
          <span style={{ fontSize: '1.1rem', width: 22, textAlign: 'center' }}>🚪</span>
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  )
}

// ── Place Order for Retailer Component ────────────────────────────────────────
function PlaceOrderForRetailer({
  retailers,
  products,
  preselectedRetailerId,
  onOrderPlaced,
}) {
  const [selectedRetailer, setSelectedRetailer] = useState(preselectedRetailerId || '')
  const [cart, setCart] = useState({})
  const [paymentType, setPaymentType] = useState('cash')
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [apiError, setApiError] = useState('')
  const [retailerSearch, setRetailerSearch] = useState('')
  const [productSearch, setProductSearch] = useState('')

  useEffect(() => {
    if (preselectedRetailerId) {
      setSelectedRetailer(preselectedRetailerId)
    }
  }, [preselectedRetailerId])

  const addToCart = (id) => setCart((c) => ({ ...c, [id]: (c[id] || 0) + 1 }))
  const removeFromCart = (id) =>
    setCart((c) => {
      const u = { ...c }
      if (u[id] > 1) u[id]--
      else delete u[id]
      return u
    })

  const cartItems = Object.entries(cart)
    .map(([id, qty]) => {
      const prod = products.find((p) => p._id === id)
      return prod ? { ...prod, qty } : null
    })
    .filter(Boolean)

  const cartTotal = cartItems.reduce((s, i) => s + (i.price || 0) * i.qty, 0)
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0)

  const handlePlaceOrder = async () => {
    if (!selectedRetailer || cartItems.length === 0) return
    setSubmitting(true)
    setApiError('')
    try {
      const items = cartItems.map((i) => ({
        productId: i._id,
        quantity: i.qty,
      }))
      await api('/orders', {
        method: 'POST',
        body: JSON.stringify({
          retailerId: selectedRetailer,
          items,
          paymentType,
        }),
      })
      setSubmitted(true)
      setCart({})
      onOrderPlaced?.()
    } catch (err) {
      setApiError(err.message || 'Failed to place order')
    } finally {
      setSubmitting(false)
    }
  }

  const filteredRetailers = retailers.filter(
    (r) =>
      !retailerSearch ||
      r.name?.toLowerCase().includes(retailerSearch.toLowerCase()) ||
      r.businessName?.toLowerCase().includes(retailerSearch.toLowerCase()) ||
      r.city?.toLowerCase().includes(retailerSearch.toLowerCase()),
  )

  const filteredProducts = products.filter(
    (p) =>
      !productSearch ||
      p.name?.toLowerCase().includes(productSearch.toLowerCase()) ||
      p.category?.toLowerCase().includes(productSearch.toLowerCase()),
  )

  const selectedRetailerObj = retailers.find((r) => r._id === selectedRetailer)

  if (submitted) {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 400,
          gap: 16,
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: '3.5rem' }}>✅</div>
        <h2 style={{ fontFamily: 'Sora,sans-serif', fontSize: '1.5rem', fontWeight: 800 }}>
          Order Submitted!
        </h2>
        <p style={{ color: 'var(--text-muted)', maxWidth: 480 }}>
          Order placed for{' '}
          <strong style={{ color: 'var(--amber)' }}>
            {selectedRetailerObj?.businessName || selectedRetailerObj?.name || 'Retailer'}
          </strong>
          . The order is now pending wholesaler approval.
        </p>
        <button
          onClick={() => {
            setSubmitted(false)
            setCart({})
            setSelectedRetailer('')
          }}
          style={{
            padding: '12px 28px',
            background: 'var(--amber)',
            color: '#0A1628',
            border: 'none',
            borderRadius: 9,
            fontFamily: 'DM Sans,sans-serif',
            fontWeight: 700,
            fontSize: '0.9rem',
            cursor: 'pointer',
            marginTop: 8,
          }}
        >
          Place Another Order
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {apiError && (
        <div
          style={{
            padding: '12px 16px',
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 8,
            color: 'var(--red)',
            fontSize: '0.85rem',
          }}
        >
          ⚠️ {apiError}
        </div>
      )}

      {/* Step 1: Select Retailer */}
      <div
        style={{
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: 14,
          padding: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 14,
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontFamily: 'Sora,sans-serif', fontWeight: 700, fontSize: '0.95rem' }}>
            1. Select Retailer
          </div>
          <input
            type="text"
            placeholder="Search retailer or area..."
            value={retailerSearch}
            onChange={(e) => setRetailerSearch(e.target.value)}
            style={{
              padding: '6px 12px',
              background: 'var(--card-2)',
              border: '1px solid var(--border)',
              borderRadius: 7,
              color: 'var(--text)',
              fontSize: '0.8rem',
              outline: 'none',
              minWidth: 200,
            }}
          />
        </div>

        {filteredRetailers.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '12px 0' }}>
            No retailers found. Link or add retailers in your wholesaler network first.
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))',
              gap: 10,
              maxHeight: 220,
              overflowY: 'auto',
            }}
          >
            {filteredRetailers.map((r) => {
              const isSelected = selectedRetailer === r._id
              return (
                <button
                  key={r._id}
                  onClick={() => setSelectedRetailer(r._id)}
                  style={{
                    padding: '12px 14px',
                    background: isSelected ? 'var(--amber-dim)' : 'var(--card-2)',
                    border: `1.5px solid ${isSelected ? 'var(--amber)' : 'var(--border)'}`,
                    borderRadius: 10,
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s',
                    fontFamily: 'DM Sans,sans-serif',
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: '0.85rem',
                      color: isSelected ? 'var(--amber)' : 'var(--text)',
                      marginBottom: 2,
                    }}
                  >
                    {r.businessName || r.name}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {r.city ? `📍 ${r.city}` : r.phone}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Step 2: Select Products and Cart */}
      {selectedRetailer && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20, alignItems: 'start' }}>
          {/* Products Catalog */}
          <div
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 14,
              padding: 20,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div style={{ fontFamily: 'Sora,sans-serif', fontWeight: 700, fontSize: '0.95rem' }}>
                2. Select Products
              </div>
              <input
                type="text"
                placeholder="Search catalog..."
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                style={{
                  padding: '6px 12px',
                  background: 'var(--card-2)',
                  border: '1px solid var(--border)',
                  borderRadius: 7,
                  color: 'var(--text)',
                  fontSize: '0.8rem',
                  outline: 'none',
                  minWidth: 180,
                }}
              />
            </div>

            {filteredProducts.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', padding: '12px 0' }}>
                No active products in catalog.
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))',
                  gap: 12,
                }}
              >
                {filteredProducts.map((p) => {
                  const qty = cart[p._id] || 0
                  return (
                    <div
                      key={p._id}
                      style={{
                        background: 'var(--card-2)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        padding: 14,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.82rem',
                          color: 'var(--text)',
                          marginBottom: 4,
                        }}
                      >
                        {p.name}
                      </div>
                      <div
                        style={{
                          fontFamily: 'Sora,sans-serif',
                          fontWeight: 700,
                          color: 'var(--amber)',
                          fontSize: '1rem',
                          marginBottom: 8,
                        }}
                      >
                        {formatAmount(p.price)}
                        <span
                          style={{
                            fontSize: '0.65rem',
                            color: 'var(--text-muted)',
                            fontFamily: 'DM Sans,sans-serif',
                            fontWeight: 400,
                          }}
                        >
                          {' '}
                          /{p.unit || 'unit'}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: '0.7rem',
                          color: p.stock < 10 ? 'var(--red)' : 'var(--text-muted)',
                          marginBottom: 8,
                        }}
                      >
                        Stock: {p.stock ?? 0}
                      </div>
                      {qty > 0 ? (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            justifyContent: 'space-between',
                          }}
                        >
                          <button
                            onClick={() => removeFromCart(p._id)}
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 6,
                              border: '1px solid var(--border)',
                              background: 'var(--card)',
                              color: 'var(--text)',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            −
                          </button>
                          <span style={{ fontWeight: 700, color: 'var(--amber)' }}>{qty}</span>
                          <button
                            onClick={() => addToCart(p._id)}
                            disabled={qty >= (p.stock || 0)}
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 6,
                              border: 'none',
                              background: 'var(--amber)',
                              color: '#0A1628',
                              cursor: qty >= (p.stock || 0) ? 'not-allowed' : 'pointer',
                              opacity: qty >= (p.stock || 0) ? 0.5 : 1,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 700,
                            }}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => addToCart(p._id)}
                          disabled={!p.stock || p.stock < 1}
                          style={{
                            width: '100%',
                            padding: '6px',
                            background: 'var(--amber-dim)',
                            border: '1px solid rgba(245,158,11,0.2)',
                            color: 'var(--amber)',
                            borderRadius: 7,
                            cursor: !p.stock || p.stock < 1 ? 'not-allowed' : 'pointer',
                            opacity: !p.stock || p.stock < 1 ? 0.5 : 1,
                            fontFamily: 'DM Sans,sans-serif',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                          }}
                        >
                          {!p.stock || p.stock < 1 ? 'Out of Stock' : '+ Add'}
                        </button>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Cart & Order Checkout */}
          <div
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 14,
              overflow: 'hidden',
              position: 'sticky',
              top: 80,
            }}
          >
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontFamily: 'Sora,sans-serif', fontWeight: 700, fontSize: '0.9rem' }}>
                🛒 Order Summary
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--amber)', marginTop: 2 }}>
                For: {selectedRetailerObj?.businessName || selectedRetailerObj?.name}
              </div>
            </div>
            <div
              style={{
                padding: 14,
                minHeight: 140,
                maxHeight: 260,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              {cartCount === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '0.82rem',
                    padding: '24px 0',
                  }}
                >
                  No items in cart
                </div>
              ) : (
                cartItems.map((item) => (
                  <div
                    key={item._id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '0.78rem',
                    }}
                  >
                    <span style={{ color: 'var(--text-muted)' }}>
                      {item.name} x{item.qty}
                    </span>
                    <span style={{ color: 'var(--amber)', fontWeight: 600 }}>
                      {formatAmount(item.price * item.qty)}
                    </span>
                  </div>
                ))
              )}
            </div>

            {cartCount > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', padding: 14 }}>
                <div style={{ marginBottom: 12 }}>
                  <label
                    style={{
                      fontSize: '0.72rem',
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      display: 'block',
                      marginBottom: 4,
                    }}
                  >
                    Payment Method
                  </label>
                  <select
                    value={paymentType}
                    onChange={(e) => setPaymentType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      background: 'var(--card-2)',
                      border: '1px solid var(--border)',
                      borderRadius: 7,
                      color: 'var(--text)',
                      fontSize: '0.8rem',
                      fontFamily: 'DM Sans,sans-serif',
                    }}
                  >
                    <option value="cash">Cash on Delivery</option>
                    <option value="upi">UPI / Online</option>
                    <option value="credit">Store Credit</option>
                  </select>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 12,
                  }}
                >
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Total</span>
                  <span
                    style={{
                      fontFamily: 'Sora,sans-serif',
                      fontWeight: 800,
                      color: 'var(--amber)',
                    }}
                  >
                    {formatAmount(cartTotal)}
                  </span>
                </div>
                <button
                  onClick={handlePlaceOrder}
                  disabled={submitting}
                  style={{
                    width: '100%',
                    padding: '11px',
                    background: 'var(--amber)',
                    color: '#0A1628',
                    border: 'none',
                    borderRadius: 8,
                    fontFamily: 'DM Sans,sans-serif',
                    fontWeight: 700,
                    fontSize: '0.875rem',
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  {submitting ? 'Submitting...' : 'Submit Order →'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main Salesman Dashboard Component ─────────────────────────────────────────
export default function SalesmanDashboard() {
  const { user, logout } = useAuth()
  const [active, setActive] = useState('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [preselectedRetailerId, setPreselectedRetailerId] = useState('')

  // Live Data States
  const [retailers, setRetailers] = useState([])
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refreshIndex, setRefreshIndex] = useState(0)

  useEffect(() => {
    let activeEffect = true

    const loadData = async () => {
      try {
        setLoading(true)
        const [retailersRes, productsRes, ordersRes, statsRes] = await Promise.allSettled([
          api('/retailers'),
          api('/products?limit=100'),
          api('/orders?limit=100'),
          api('/orders/stats'),
        ])

        if (activeEffect) {
          if (retailersRes.status === 'fulfilled') {
            setRetailers(retailersRes.value.retailers || [])
          }
          if (productsRes.status === 'fulfilled') {
            setProducts(productsRes.value.products || [])
          }
          if (ordersRes.status === 'fulfilled') {
            setOrders(ordersRes.value.orders || [])
          }
          if (statsRes.status === 'fulfilled') {
            setStats(statsRes.value.stats || null)
          }
        }
      } catch (err) {
        console.error('Error loading salesman data:', err)
      } finally {
        if (activeEffect) setLoading(false)
      }
    }

    loadData()
    return () => {
      activeEffect = false
    }
  }, [refreshIndex])

  const refreshAll = () => setRefreshIndex((i) => i + 1)

  const handleStartOrderForRetailer = (retailerId) => {
    setPreselectedRetailerId(retailerId)
    setActive('order')
  }

  // Calculated Metrics
  const today = new Date().toDateString()
  const todayOrders = orders.filter((o) => new Date(o.createdAt).toDateString() === today)
  const todayRevenue = todayOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0)
  const pendingOrdersCount = stats?.pending ?? orders.filter((o) => o.status === 'pending').length
  const totalAssignedRetailers = retailers.length

  const sidebarWidth = collapsed ? 68 : 240
  const pageTitle = {
    dashboard: 'Dashboard',
    retailers: 'My Retailers',
    order: 'Place Order',
    orders: 'My Orders',
    performance: 'My Performance',
    account: 'My Account',
  }[active]

  const renderPanel = () => {
    if (active === 'account') {
      return <AccountProfile />
    }

    if (active === 'retailers') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 4,
            }}
          >
            <div style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              {retailers.length} retailers assigned in your wholesaler network
            </div>
            <button
              onClick={() => {
                setPreselectedRetailerId('')
                setActive('order')
              }}
              style={{
                padding: '7px 16px',
                background: 'var(--amber)',
                color: '#0A1628',
                border: 'none',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: '0.8rem',
                cursor: 'pointer',
                fontFamily: 'DM Sans,sans-serif',
              }}
            >
              + New Order
            </button>
          </div>

          {loading ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 0' }}>
              Loading retailers...
            </div>
          ) : retailers.length === 0 ? (
            <div
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: 32,
                textAlign: 'center',
                color: 'var(--text-muted)',
              }}
            >
              No retailers linked yet. Link retailers through your wholesaler account.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))',
                gap: 14,
              }}
            >
              {retailers.map((r) => {
                const creditDue = r.credit?.currentDue || 0
                return (
                  <div
                    key={r._id}
                    style={{
                      background: 'var(--card)',
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 20,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                      transition: 'all 0.2s',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(245,158,11,0.25)'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'var(--border)'
                      e.currentTarget.style.transform = 'translateY(0)'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '0.95rem',
                            color: 'var(--text)',
                            marginBottom: 3,
                          }}
                        >
                          {r.businessName || r.name}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                          📍 {r.city || 'Local Store'}
                        </div>
                      </div>
                      <Badge status={r.status || 'active'} />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <div>
                        <div
                          style={{
                            fontSize: '0.68rem',
                            color: 'var(--text-muted)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: 2,
                          }}
                        >
                          Contact
                        </div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text)' }}>
                          {r.phone || '-'}
                        </div>
                      </div>
                      <div>
                        <div
                          style={{
                            fontSize: '0.68rem',
                            color: 'var(--text-muted)',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: 2,
                          }}
                        >
                          Credit Due
                        </div>
                        <div
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            color: creditDue > 0 ? 'var(--red)' : 'var(--green)',
                          }}
                        >
                          {formatAmount(creditDue)}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleStartOrderForRetailer(r._id)}
                      style={{
                        width: '100%',
                        padding: '8px',
                        background: 'var(--amber-dim)',
                        border: '1px solid rgba(245,158,11,0.2)',
                        color: 'var(--amber)',
                        borderRadius: 8,
                        cursor: 'pointer',
                        fontFamily: 'DM Sans,sans-serif',
                        fontWeight: 600,
                        fontSize: '0.8rem',
                      }}
                    >
                      📦 Place Order
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )
    }

    if (active === 'order') {
      return (
        <PlaceOrderForRetailer
          retailers={retailers}
          products={products}
          preselectedRetailerId={preselectedRetailerId}
          onOrderPlaced={refreshAll}
        />
      )
    }

    if (active === 'orders') {
      return (
        <div
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '18px 22px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: 'Sora,sans-serif',
                  fontWeight: 700,
                  fontSize: '0.95rem',
                  marginBottom: 3,
                }}
              >
                📋 Orders Placed By You
              </div>
              <div style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>
                All orders created on behalf of retailers
              </div>
            </div>
            <span
              style={{
                background: 'var(--amber-dim)',
                color: 'var(--amber)',
                fontSize: '0.8rem',
                fontWeight: 700,
                padding: '4px 14px',
                borderRadius: 999,
              }}
            >
              {orders.length} orders
            </span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.83rem' }}>
              <thead>
                <tr style={{ background: 'var(--card-2)', borderBottom: '1px solid var(--border)' }}>
                  {['Order ID', 'Retailer', 'Items', 'Amount', 'Date', 'Payment', 'Status'].map(
                    (h) => (
                      <th
                        key={h}
                        style={{
                          padding: '11px 18px',
                          textAlign: 'left',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: 'var(--text-muted)',
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      style={{
                        padding: '30px 18px',
                        textAlign: 'center',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {loading ? 'Loading orders...' : 'No orders placed yet.'}
                    </td>
                  </tr>
                ) : (
                  orders.map((o) => (
                    <tr
                      key={o._id}
                      style={{
                        borderBottom: '1px solid rgba(255,255,255,0.04)',
                        transition: 'background 0.15s',
                      }}
                      onMouseEnter={(e) =>
                        (e.currentTarget.style.background = 'rgba(255,255,255,0.02)')
                      }
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <td
                        style={{
                          padding: '13px 18px',
                          fontFamily: 'Sora,sans-serif',
                          fontWeight: 600,
                          color: 'var(--amber)',
                        }}
                      >
                        {o.orderNumber || `#${o._id?.slice(-6)}`}
                      </td>
                      <td style={{ padding: '13px 18px', color: 'var(--text)', fontWeight: 500 }}>
                        {o.retailer?.businessName || o.retailer?.name || 'Retailer'}
                      </td>
                      <td style={{ padding: '13px 18px', color: 'var(--text-muted)' }}>
                        {Array.isArray(o.items) ? o.items.length : 0} items
                      </td>
                      <td style={{ padding: '13px 18px', color: 'var(--text)', fontWeight: 600 }}>
                        {formatAmount(o.totalAmount)}
                      </td>
                      <td
                        style={{
                          padding: '13px 18px',
                          color: 'var(--text-muted)',
                          fontSize: '0.78rem',
                        }}
                      >
                        {formatDateTime(o.createdAt)}
                      </td>
                      <td
                        style={{
                          padding: '13px 18px',
                          textTransform: 'capitalize',
                          color: 'var(--text-muted)',
                        }}
                      >
                        {o.paymentType || 'cash'}
                      </td>
                      <td style={{ padding: '13px 18px' }}>
                        <Badge status={o.status} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )
    }

    if (active === 'performance') {
      const deliveredCount = stats?.delivered ?? orders.filter((o) => o.status === 'delivered').length
      const approvedCount = stats?.approved ?? orders.filter((o) => o.status === 'approved').length
      const totalRevenue = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0)

      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))',
              gap: 16,
            }}
          >
            <StatCard
              icon="📦"
              label="Total Orders"
              value={String(orders.length)}
              delta="Lifetime created"
              deltaType="neutral"
              color="amber"
            />
            <StatCard
              icon="💰"
              label="Total Revenue"
              value={formatCompactAmount(totalRevenue)}
              delta="Gross sales volume"
              deltaType="up"
              color="green"
            />
            <StatCard
              icon="🏪"
              label="Retailers"
              value={String(totalAssignedRetailers)}
              delta="Assigned accounts"
              deltaType="neutral"
              color="teal"
            />
            <StatCard
              icon="✅"
              label="Fulfilled"
              value={String(deliveredCount)}
              delta={`${approvedCount} in transit/approved`}
              deltaType="up"
              color="purple"
            />
          </div>

          {/* Status Breakdown */}
          <div
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: 14,
              padding: 22,
            }}
          >
            <div
              style={{
                fontFamily: 'Sora,sans-serif',
                fontWeight: 700,
                marginBottom: 16,
                fontSize: '0.95rem',
              }}
            >
              📊 Order Pipeline Breakdown
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))',
                gap: 12,
              }}
            >
              {[
                { label: 'Pending', count: stats?.pending ?? 0, color: 'var(--amber)' },
                { label: 'Approved', count: stats?.approved ?? 0, color: 'var(--teal)' },
                { label: 'Dispatched', count: stats?.dispatched ?? 0, color: 'var(--purple)' },
                { label: 'Delivered', count: stats?.delivered ?? 0, color: 'var(--green)' },
                { label: 'Cancelled', count: stats?.cancelled ?? 0, color: 'var(--red)' },
              ].map((b) => (
                <div
                  key={b.label}
                  style={{
                    background: 'var(--card-2)',
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: 14,
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                    {b.label}
                  </div>
                  <div
                    style={{
                      fontFamily: 'Sora,sans-serif',
                      fontSize: '1.4rem',
                      fontWeight: 800,
                      color: b.color,
                    }}
                  >
                    {b.count}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )
    }

    // ── Default: Dashboard Overview ──
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Stat Cards */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))',
            gap: 16,
          }}
        >
          <StatCard
            icon="📦"
            label="Today's Orders"
            value={String(todayOrders.length)}
            delta={`${orders.length} total orders`}
            deltaType="neutral"
            color="amber"
          />
          <StatCard
            icon="💰"
            label="Today's Revenue"
            value={formatCompactAmount(todayRevenue)}
            delta="Placed today"
            deltaType="up"
            color="green"
          />
          <StatCard
            icon="🏪"
            label="Assigned Retailers"
            value={String(totalAssignedRetailers)}
            delta="In your network"
            deltaType="neutral"
            color="teal"
          />
          <StatCard
            icon="⏳"
            label="Pending Approvals"
            value={String(pendingOrdersCount)}
            delta="Awaiting wholesaler"
            deltaType={pendingOrdersCount > 0 ? 'down' : 'neutral'}
            color="purple"
          />
        </div>

        {/* Assigned Retailers Quick Access */}
        <div
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 14,
            padding: 22,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <div style={{ fontFamily: 'Sora,sans-serif', fontWeight: 700, fontSize: '0.95rem' }}>
              🏪 Assigned Retailers ({retailers.length})
            </div>
            <button
              onClick={() => setActive('retailers')}
              style={{
                fontSize: '0.78rem',
                color: 'var(--amber)',
                background: 'transparent',
                border: '1px solid var(--border)',
                borderRadius: 7,
                padding: '5px 14px',
                cursor: 'pointer',
                fontFamily: 'DM Sans,sans-serif',
                fontWeight: 600,
              }}
            >
              View All →
            </button>
          </div>

          {retailers.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
              No retailers currently linked. Ask your wholesaler to connect your account.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {retailers.slice(0, 5).map((r, i) => (
                <div
                  key={r._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '12px 16px',
                    background: 'var(--card-2)',
                    borderRadius: 10,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: 'rgba(245,158,11,0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--amber)',
                      flexShrink: 0,
                    }}
                  >
                    {i + 1}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--text)' }}>
                      {r.businessName || r.name}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      📍 {r.city || 'Local Store'} · 📞 {r.phone || '-'}
                    </div>
                  </div>
                  <Badge status={r.status || 'active'} />
                  <button
                    onClick={() => handleStartOrderForRetailer(r._id)}
                    style={{
                      padding: '5px 12px',
                      background: 'var(--amber-dim)',
                      border: '1px solid rgba(245,158,11,0.25)',
                      color: 'var(--amber)',
                      borderRadius: 7,
                      cursor: 'pointer',
                      fontFamily: 'DM Sans,sans-serif',
                      fontWeight: 600,
                      fontSize: '0.75rem',
                    }}
                  >
                    Order
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Orders Preview */}
        <div
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 14,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '16px 22px',
              borderBottom: '1px solid var(--border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ fontFamily: 'Sora,sans-serif', fontWeight: 700, fontSize: '0.95rem' }}>
              📦 Recent Orders
            </div>
            <button
              onClick={() => setActive('orders')}
              style={{
                fontSize: '0.78rem',
                color: 'var(--amber)',
                background: 'transparent',
                border: '1px solid var(--border)',
                borderRadius: 7,
                padding: '5px 14px',
                cursor: 'pointer',
                fontFamily: 'DM Sans,sans-serif',
                fontWeight: 600,
              }}
            >
              View All →
            </button>
          </div>
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {orders.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center', padding: '16px 0' }}>
                No recent orders placed.
              </div>
            ) : (
              orders.slice(0, 5).map((o) => (
                <div
                  key={o._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    background: 'var(--card-2)',
                    borderRadius: 9,
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontFamily: 'Sora,sans-serif',
                        fontWeight: 600,
                        color: 'var(--amber)',
                        fontSize: '0.82rem',
                        marginRight: 10,
                      }}
                    >
                      {o.orderNumber || `#${o._id?.slice(-6)}`}
                    </span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text)' }}>
                      {o.retailer?.businessName || o.retailer?.name || 'Retailer'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontWeight: 700, color: 'var(--text)', fontSize: '0.875rem' }}>
                      {formatAmount(o.totalAmount)}
                    </span>
                    <Badge status={o.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    )
  }

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : 'SM'

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        background: 'var(--navy)',
        fontFamily: 'DM Sans,sans-serif',
      }}
    >
      <SalesmanSidebar
        active={active}
        setActive={setActive}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        user={user}
        onLogout={logout}
      />

      <div
        style={{
          marginLeft: sidebarWidth,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          transition: 'margin-left 0.3s ease',
          minWidth: 0,
        }}
      >
        {/* Topbar */}
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 32px',
            height: 64,
            background: 'rgba(10,22,40,0.92)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <div>
            <h1
              style={{
                fontFamily: 'Sora,sans-serif',
                fontSize: '1.1rem',
                fontWeight: 700,
                color: 'var(--text)',
              }}
            >
              {pageTitle}
            </h1>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 1 }}>
              {user?.name || 'Sales Representative'} · Field Sales Operations
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              onClick={() => {
                setPreselectedRetailerId('')
                setActive('order')
              }}
              style={{
                padding: '8px 18px',
                background: 'var(--amber)',
                color: '#0A1628',
                border: 'none',
                borderRadius: 8,
                fontFamily: 'DM Sans,sans-serif',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer',
              }}
            >
              📦 New Order
            </button>
            <div
              onClick={() => setActive('account')}
              title="My Account"
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'var(--amber-dim)',
                border: '2px solid var(--amber)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.7rem',
                fontWeight: 800,
                color: 'var(--amber)',
                cursor: 'pointer',
              }}
            >
              {initials}
            </div>
          </div>
        </header>

        <main style={{ padding: '28px 32px 48px', flex: 1 }}>{renderPanel()}</main>
      </div>
    </div>
  )
}
