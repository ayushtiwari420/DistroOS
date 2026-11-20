import { useState, useEffect, useCallback } from 'react'
import Badge from '../../../components/ui/Badges'
import StatCard from '../../../components/ui/StatCard'
import { apiClient } from '../../../api/client'
import { useAuth } from '../../../context/AuthContext'

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`

const formatCompactAmount = (value) => {
  const amount = Number(value || 0)
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(0)}K`
  return fmt(amount)
}

// ── Sidebar ───────────────────────────────────────────────────────────────────
const navItems = [
  { icon: '📊', label: 'Overview',      id: 'overview'     },
  { icon: '🏢', label: 'Wholesalers',   id: 'wholesalers'  },
  { icon: '💳', label: 'Subscriptions', id: 'subscriptions'},
  { icon: '📈', label: 'Analytics',     id: 'analytics'    },
  { icon: '🔔', label: 'Alerts',        id: 'alerts'       },
]

function AdminSidebar({ active, setActive, collapsed, setCollapsed, pendingCount }) {
  const { logout, user } = useAuth()

  return (
    <aside style={{
      position:'fixed', top:0, left:0, bottom:0,
      width: collapsed ? 68 : 240,
      background:'var(--navy-2)',
      borderRight:'1px solid var(--border)',
      display:'flex', flexDirection:'column',
      zIndex:50, transition:'width 0.3s ease',
      overflow:'visible',
    }}>
      {/* Logo */}
      <div style={{
        display:'flex', alignItems:'center', gap:10,
        padding: collapsed ? '18px 0' : '18px 16px',
        justifyContent: collapsed ? 'center' : 'flex-start',
        borderBottom:'1px solid var(--border)', minHeight:64, flexShrink:0,
      }}>
        <div style={{ width:34, height:34, background:'var(--amber)', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1rem', flexShrink:0 }}>📦</div>
        {!collapsed && <span style={{ fontFamily:'Sora,sans-serif', fontWeight:700, fontSize:'1.1rem', color:'var(--text)', whiteSpace:'nowrap' }}>Distro<span style={{ color:'var(--amber)' }}>OS</span></span>}
      </div>

      {/* Toggle */}
      <button onClick={() => setCollapsed(c => !c)}
        style={{ position:'absolute', top:18, right:-16, width:32, height:32, background:'var(--card)', border:'1px solid var(--border)', borderRadius:'50%', color:'var(--text-muted)', fontSize:'0.8rem', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'all 0.2s', zIndex:60, boxShadow:'0 2px 8px rgba(0,0,0,0.4)' }}
        onMouseEnter={e => { e.currentTarget.style.background='var(--amber)'; e.currentTarget.style.color='#0A1628' }}
        onMouseLeave={e => { e.currentTarget.style.background='var(--card)'; e.currentTarget.style.color='var(--text-muted)' }}
      >{collapsed ? '›' : '‹'}</button>

      {/* Nav */}
      <nav style={{ flex:1, padding:'16px 0 8px', overflowY:'auto', overflowX:'hidden' }}>
        {!collapsed && <div style={{ fontSize:'0.62rem', fontWeight:700, letterSpacing:'0.1em', color:'var(--text-muted)', padding:'0 16px 8px', opacity:0.6 }}>ADMIN PANEL</div>}
        {navItems.map(item => (
          <button key={item.id} onClick={() => setActive(item.id)}
            style={{
              width:'100%', display:'flex', alignItems:'center', gap:12,
              padding: collapsed ? '11px 0' : '10px 16px',
              justifyContent: collapsed ? 'center' : 'flex-start',
              color: active===item.id ? 'var(--amber)' : 'var(--text-muted)',
              background: active===item.id ? 'rgba(245,158,11,0.1)' : 'transparent',
              borderLeft: active===item.id ? '2px solid var(--amber)' : '2px solid transparent',
              border:'none', cursor:'pointer', fontSize:'0.875rem', fontWeight:500,
              transition:'all 0.15s', whiteSpace:'nowrap', fontFamily:'DM Sans,sans-serif',
            }}
            title={collapsed ? item.label : ''}
            onMouseEnter={e => { if (active!==item.id) { e.currentTarget.style.background='rgba(245,158,11,0.06)'; e.currentTarget.style.color='var(--text)' }}}
            onMouseLeave={e => { if (active!==item.id) { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='var(--text-muted)' }}}
          >
            <span style={{ fontSize:'1.1rem', width:22, textAlign:'center', flexShrink:0 }}>{item.icon}</span>
            {!collapsed && <span>{item.label}</span>}
            {!collapsed && item.id==='alerts' && pendingCount > 0 && (
              <span style={{ background:'var(--red)', color:'white', fontSize:'0.62rem', fontWeight:800, padding:'1px 6px', borderRadius:999, marginLeft:'auto' }}>
                {pendingCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Profile & Logout */}
      <div style={{ paddingBottom:16, borderTop:'1px solid var(--border)' }}>
        {!collapsed ? (
          <div style={{ display:'flex', alignItems:'center', gap:10, padding:'14px 16px 4px' }}>
            <div style={{ width:34, height:34, borderRadius:'50%', background:'rgba(139,92,246,0.15)', border:'2px solid #8B5CF6', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.7rem', fontWeight:800, color:'#8B5CF6', flexShrink:0 }}>SA</div>
            <div>
              <div style={{ fontSize:'0.82rem', fontWeight:600, color:'var(--text)' }}>{user?.name || 'Super Admin'}</div>
              <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>Platform Administrator</div>
            </div>
          </div>
        ) : (
          <div style={{ display:'flex', justifyContent:'center', padding:'12px 0 4px' }}>
            <div style={{ width:34, height:34, borderRadius:'50%', background:'rgba(139,92,246,0.15)', border:'2px solid #8B5CF6', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.7rem', fontWeight:800, color:'#8B5CF6' }}>SA</div>
          </div>
        )}
        <button
          onClick={logout}
          style={{
            width:'100%', display:'flex', alignItems:'center', gap:12,
            padding: collapsed ? '11px 0' : '10px 16px',
            justifyContent: collapsed ? 'center' : 'flex-start',
            color:'var(--text-muted)', background:'transparent', border:'none',
            fontSize:'0.875rem', cursor:'pointer', marginTop:4, fontFamily:'DM Sans,sans-serif'
          }}
        >
          <span style={{ fontSize:'1.1rem', width:22, textAlign:'center' }}>🚪</span>
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </aside>
  )
}

// ── Wholesalers Panel ─────────────────────────────────────────────────────────
function WholesalersPanel({ wholesalerList, loading, error, onUpdateStatus }) {
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(null)
  const [updatingId, setUpdatingId] = useState(null)

  const filtered = wholesalerList.filter(w =>
    (filter === 'All' || (w.status || '').toLowerCase() === filter.toLowerCase()) &&
    ((w.businessName || w.name || '').toLowerCase().includes(search.toLowerCase()) ||
     (w.email || '').toLowerCase().includes(search.toLowerCase()) ||
     (w.city || '').toLowerCase().includes(search.toLowerCase()))
  )

  const handleStatusChange = async (id, status) => {
    setUpdatingId(id)
    try {
      await onUpdateStatus(id, status)
      if (showModal && (showModal._id === id || showModal.id === id)) {
        setShowModal(prev => prev ? { ...prev, status } : null)
      }
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
      {error && <div style={{ color: 'var(--red)', background: 'rgba(239,68,68,0.1)', padding: 10, borderRadius: 8 }}>{error}</div>}
      {/* Toolbar */}
      <div style={{ display:'flex', gap:12, flexWrap:'wrap', alignItems:'center' }}>
        <div style={{ position:'relative', flex:1, minWidth:200 }}>
          <span style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', fontSize:'0.85rem' }}>🔍</span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search wholesalers by name, email, or city..."
            style={{ width:'100%', padding:'9px 14px 9px 36px', background:'var(--card)', border:'1px solid var(--border)', borderRadius:9, color:'var(--text)', fontFamily:'DM Sans,sans-serif', fontSize:'0.875rem', outline:'none' }} />
        </div>
        <div style={{ display:'flex', gap:6 }}>
          {['All','Active','Pending','Suspended'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              style={{ padding:'8px 14px', borderRadius:8, border:'1px solid', cursor:'pointer', fontFamily:'DM Sans,sans-serif', fontSize:'0.78rem', fontWeight:600, transition:'all 0.15s', background: filter===f ? 'var(--amber-dim)' : 'var(--card)', borderColor: filter===f ? 'rgba(245,158,11,0.4)' : 'var(--border)', color: filter===f ? 'var(--amber)' : 'var(--text-muted)' }}>{f}</button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:14, overflow:'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>Loading wholesalers from server...</div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>No wholesalers match your criteria.</div>
        ) : (
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.83rem' }}>
              <thead>
                <tr style={{ background:'var(--card-2)', borderBottom:'1px solid var(--border)' }}>
                  {['Business','Owner','Email / City','Retailers','Salesmen','Orders','Status','Actions'].map(h => (
                    <th key={h} style={{ padding:'11px 16px', textAlign:'left', fontSize:'0.72rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.05em', whiteSpace:'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(w => (
                  <tr key={w._id || w.id}
                    style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', transition:'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.02)'}
                    onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                    <td style={{ padding:'13px 16px', color:'var(--text)', fontWeight:600, whiteSpace:'nowrap' }}>{w.businessName || w.name}</td>
                    <td style={{ padding:'13px 16px', color:'var(--text-muted)', whiteSpace:'nowrap' }}>{w.name}</td>
                    <td style={{ padding:'13px 16px', color:'var(--text-muted)' }}>
                      <div>{w.email}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', opacity: 0.8 }}>{w.city || 'India'}</div>
                    </td>
                    <td style={{ padding:'13px 16px', color:'var(--text)', fontWeight:600 }}>{w.counts?.retailers || 0}</td>
                    <td style={{ padding:'13px 16px', color:'var(--text-muted)' }}>{w.counts?.salesmen || 0}</td>
                    <td style={{ padding:'13px 16px', color:'var(--green)', fontWeight:600 }}>{w.counts?.orders || 0}</td>
                    <td style={{ padding:'13px 16px' }}><Badge status={w.status} /></td>
                    <td style={{ padding:'13px 16px' }}>
                      <div style={{ display:'flex', gap:6 }}>
                        <button onClick={() => setShowModal(w)}
                          style={{ padding:'4px 10px', background:'rgba(245,158,11,0.1)', border:'1px solid rgba(245,158,11,0.2)', color:'var(--amber)', borderRadius:6, cursor:'pointer', fontSize:'0.72rem', fontWeight:600, fontFamily:'DM Sans,sans-serif' }}>View</button>
                        {w.status === 'pending' && (
                          <button
                            disabled={updatingId === (w._id || w.id)}
                            onClick={() => handleStatusChange(w._id || w.id, 'active')}
                            style={{ padding:'4px 10px', background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.2)', color:'var(--green)', borderRadius:6, cursor:'pointer', fontSize:'0.72rem', fontWeight:600, fontFamily:'DM Sans,sans-serif' }}>
                            {updatingId === (w._id || w.id) ? '...' : 'Approve'}
                          </button>
                        )}
                        {w.status === 'active' && (
                          <button
                            disabled={updatingId === (w._id || w.id)}
                            onClick={() => handleStatusChange(w._id || w.id, 'suspended')}
                            style={{ padding:'4px 10px', background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.2)', color:'var(--red)', borderRadius:6, cursor:'pointer', fontSize:'0.72rem', fontWeight:600, fontFamily:'DM Sans,sans-serif' }}>
                            {updatingId === (w._id || w.id) ? '...' : 'Suspend'}
                          </button>
                        )}
                        {w.status === 'suspended' && (
                          <button
                            disabled={updatingId === (w._id || w.id)}
                            onClick={() => handleStatusChange(w._id || w.id, 'active')}
                            style={{ padding:'4px 10px', background:'rgba(16,185,129,0.1)', border:'1px solid rgba(16,185,129,0.2)', color:'var(--green)', borderRadius:6, cursor:'pointer', fontSize:'0.72rem', fontWeight:600, fontFamily:'DM Sans,sans-serif' }}>
                            {updatingId === (w._id || w.id) ? '...' : 'Reactivate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {showModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.6)', backdropFilter:'blur(4px)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200 }}
          onClick={() => setShowModal(null)}>
          <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:18, padding:32, width:'100%', maxWidth:480, boxShadow:'0 30px 60px rgba(0,0,0,0.5)' }}
            onClick={e => e.stopPropagation()}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:24 }}>
              <div>
                <h2 style={{ fontFamily:'Sora,sans-serif', fontWeight:800, fontSize:'1.3rem', marginBottom:4 }}>{showModal.businessName || showModal.name}</h2>
                <p style={{ color:'var(--text-muted)', fontSize:'0.85rem' }}>Registered {showModal.createdAt ? new Date(showModal.createdAt).toLocaleDateString() : 'N/A'}</p>
              </div>
              <button onClick={() => setShowModal(null)} style={{ background:'rgba(255,255,255,0.08)', border:'none', borderRadius:8, width:32, height:32, cursor:'pointer', color:'var(--text-muted)', fontSize:'1rem' }}>✕</button>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:24 }}>
              {[
                { label:'Owner',      value: showModal.name },
                { label:'Email',      value: showModal.email },
                { label:'Phone',      value: showModal.phone || '-' },
                { label:'City',       value: showModal.city || '-' },
                { label:'Status',     value: <Badge status={showModal.status} /> },
                { label:'Retailers',  value: showModal.counts?.retailers || 0 },
                { label:'Salesmen',   value: showModal.counts?.salesmen || 0 },
                { label:'Orders',     value: showModal.counts?.orders || 0 },
              ].map(f => (
                <div key={f.label}>
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:3 }}>{f.label}</div>
                  <div style={{ fontSize:'0.88rem', fontWeight:600, color:'var(--text)' }}>{f.value}</div>
                </div>
              ))}
            </div>
            <div style={{ display:'flex', gap:10 }}>
              {showModal.status === 'pending' && (
                <button
                  disabled={updatingId === (showModal._id || showModal.id)}
                  onClick={() => handleStatusChange(showModal._id || showModal.id, 'active')}
                  style={{ flex:1, padding:'11px', background:'var(--green)', color:'white', border:'none', borderRadius:9, fontFamily:'DM Sans,sans-serif', fontWeight:700, cursor:'pointer' }}>
                  ✓ Approve Wholesaler
                </button>
              )}
              {showModal.status === 'active' && (
                <button
                  disabled={updatingId === (showModal._id || showModal.id)}
                  onClick={() => handleStatusChange(showModal._id || showModal.id, 'suspended')}
                  style={{ flex:1, padding:'11px', background:'rgba(239,68,68,0.1)', color:'var(--red)', border:'1px solid rgba(239,68,68,0.2)', borderRadius:9, fontFamily:'DM Sans,sans-serif', fontWeight:700, cursor:'pointer' }}>
                  Suspend Account
                </button>
              )}
              {showModal.status === 'suspended' && (
                <button
                  disabled={updatingId === (showModal._id || showModal.id)}
                  onClick={() => handleStatusChange(showModal._id || showModal.id, 'active')}
                  style={{ flex:1, padding:'11px', background:'rgba(16,185,129,0.1)', color:'var(--green)', border:'1px solid rgba(16,185,129,0.2)', borderRadius:9, fontFamily:'DM Sans,sans-serif', fontWeight:700, cursor:'pointer' }}>
                  Reactivate Account
                </button>
              )}
              <button onClick={() => setShowModal(null)} style={{ flex:1, padding:'11px', background:'var(--card-2)', color:'var(--text-muted)', border:'1px solid var(--border)', borderRadius:9, fontFamily:'DM Sans,sans-serif', fontWeight:600, cursor:'pointer' }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Subscriptions Panel ───────────────────────────────────────────────────────
function SubscriptionsPanel({ stats, wholesalerList }) {
  const activeCount = wholesalerList.filter(w => w.status === 'active').length
  const pendingCount = wholesalerList.filter(w => w.status === 'pending').length
  const suspendedCount = wholesalerList.filter(w => w.status === 'suspended').length

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:16 }}>
        <StatCard icon="💰" label="Platform Revenue"   value={formatCompactAmount(stats?.totalRevenue ?? 0)} delta="From fulfilled orders" deltaType="up" color="green" />
        <StatCard icon="🏢" label="Active Wholesalers" value={String(activeCount)} delta="Live business tenants" deltaType="up" color="amber" />
        <StatCard icon="⏳" label="Pending Wholesalers" value={String(pendingCount)} delta="Awaiting review" deltaType={pendingCount > 0 ? "neutral" : "up"} color="teal" />
        <StatCard icon="⚠️" label="Suspended Accounts" value={String(suspendedCount)} delta="Access restricted" deltaType={suspendedCount > 0 ? "down" : "neutral"} color="red" />
      </div>

      {/* Wholesaler Account Status Tiers */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', gap:16 }}>
        {[
          { name:'Active Wholesalers', count: activeCount, color:'var(--green)', features:['Full ordering access','Salesmen & Retailers linked','Live credit management','Order dispatch enabled'], status:'active' },
          { name:'Pending Approval', count: pendingCount, color:'var(--amber)', features:['Newly registered account','Awaiting admin verification','Cannot process live orders until approved'], status:'pending' },
          { name:'Suspended / Inactive', count: suspendedCount, color:'var(--red)', features:['Session access blocked (403)','Ordering suspended','Ledgers frozen'], status:'suspended' },
        ].map(plan => (
          <div key={plan.name} style={{ background:'var(--card)', border:`1px solid var(--border)`, borderRadius:16, padding:24, position:'relative', overflow:'hidden' }}>
            <div style={{ fontFamily:'Sora,sans-serif', fontWeight:800, fontSize:'1.1rem', marginBottom:4, color: plan.color }}>{plan.name}</div>
            <div style={{ fontFamily:'Sora,sans-serif', fontSize:'1.8rem', fontWeight:800, marginBottom:4 }}>{plan.count}</div>
            <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginBottom:16 }}>tenant account{plan.count!==1?'s':''} registered</div>
            <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
              {plan.features.map(f => (
                <div key={f} style={{ display:'flex', alignItems:'center', gap:8, fontSize:'0.82rem', color:'var(--text-muted)' }}>
                  <span style={{ color:plan.color, flexShrink:0 }}>✓</span> {f}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Analytics Panel ───────────────────────────────────────────────────────────
function AnalyticsPanel({ stats, wholesalerList }) {
  const monthlyData = stats?.monthlyOrders || []
  const maxVal = monthlyData.length > 0 ? Math.max(...monthlyData.map(m => m.revenue || m.count || 1)) : 1

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:20 }}>
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:16 }}>
        <StatCard icon="🏢" label="Total Wholesalers" value={String(stats?.totalWholesalers ?? 0)} delta={`${stats?.activeWholesalers ?? 0} active`} deltaType="up" color="amber" />
        <StatCard icon="🏪" label="Total Retailers" value={String(stats?.totalRetailers ?? 0)} delta="across all networks" deltaType="up" color="teal" />
        <StatCard icon="📦" label="Total Orders" value={String(stats?.totalOrders ?? 0)} delta={`${stats?.pendingOrders ?? 0} pending`} deltaType="up" color="green" />
        <StatCard icon="👥" label="Total Salesmen" value={String(stats?.totalSalesmen ?? 0)} delta="across all accounts" deltaType="up" color="purple" />
      </div>

      {/* Platform revenue chart from real monthly data */}
      <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:14, padding:22 }}>
        <div style={{ fontFamily:'Sora,sans-serif', fontWeight:700, marginBottom:4, fontSize:'0.95rem' }}>📈 Platform Monthly Trend</div>
        <div style={{ fontSize:'0.775rem', color:'var(--text-muted)', marginBottom:20 }}>Delivered order volume & revenue over recent months</div>
        {monthlyData.length === 0 ? (
          <div style={{ height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            No historical order batches recorded yet. Orders placed will populate this trend automatically.
          </div>
        ) : (
          <div style={{ display:'flex', alignItems:'flex-end', gap:12, height:180 }}>
            {monthlyData.map((m, i) => {
              const label = `${m._id?.month}/${m._id?.year}`
              const val = m.revenue || 0
              return (
                <div key={label} style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:6, height:'100%', justifyContent:'flex-end' }}>
                  <div style={{ fontSize:'0.72rem', color:'var(--amber)', fontWeight:700 }}>{formatCompactAmount(val)}</div>
                  <div style={{
                    width:'100%', borderRadius:'6px 6px 0 0',
                    background: i === monthlyData.length - 1 ? 'var(--amber)' : 'var(--card-2)',
                    border:`1px solid ${i === monthlyData.length - 1 ? 'var(--amber)' : 'var(--border)'}`,
                    height:`${Math.max(12, (val / maxVal) * 100)}%`,
                    transition:'all 0.2s', cursor:'default',
                  }} />
                  <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>{label}</div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Wholesaler performance table */}
      <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:14, overflow:'hidden' }}>
        <div style={{ padding:'18px 22px', borderBottom:'1px solid var(--border)' }}>
          <div style={{ fontFamily:'Sora,sans-serif', fontWeight:700, fontSize:'0.95rem' }}>🏆 Wholesaler Performance & Network Size</div>
        </div>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.83rem' }}>
            <thead>
              <tr style={{ background:'var(--card-2)', borderBottom:'1px solid var(--border)' }}>
                {['#','Business','City','Retailers','Salesmen','Orders','Status'].map(h => (
                  <th key={h} style={{ padding:'11px 16px', textAlign:'left', fontSize:'0.72rem', fontWeight:700, color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.05em', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {wholesalerList.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)' }}>No wholesalers registered.</td>
                </tr>
              ) : (
                [...wholesalerList]
                  .sort((a,b) => (b.counts?.orders || 0) - (a.counts?.orders || 0))
                  .map((w,i) => (
                    <tr key={w._id || w.id}
                      style={{ borderBottom:'1px solid rgba(255,255,255,0.04)', transition:'background 0.15s' }}
                      onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.02)'}
                      onMouseLeave={e => e.currentTarget.style.background='transparent'}>
                      <td style={{ padding:'13px 16px', fontFamily:'Sora,sans-serif', fontWeight:700, color: i===0 ? 'var(--amber)' : 'var(--text)' }}>{i+1}</td>
                      <td style={{ padding:'13px 16px', color:'var(--text)', fontWeight:600 }}>{w.businessName || w.name}</td>
                      <td style={{ padding:'13px 16px', color:'var(--text-muted)' }}>{w.city || '-'}</td>
                      <td style={{ padding:'13px 16px', color:'var(--text)' }}>{w.counts?.retailers || 0}</td>
                      <td style={{ padding:'13px 16px', color:'var(--text-muted)' }}>{w.counts?.salesmen || 0}</td>
                      <td style={{ padding:'13px 16px', color:'var(--green)', fontWeight:600 }}>{w.counts?.orders || 0}</td>
                      <td style={{ padding:'13px 16px' }}><Badge status={w.status} /></td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ── Alerts Panel ──────────────────────────────────────────────────────────────
function AlertsPanel({ wholesalerList, onUpdateStatus }) {
  const pendingWholesalers = wholesalerList.filter(w => w.status === 'pending')
  const suspendedWholesalers = wholesalerList.filter(w => w.status === 'suspended')

  const alerts = [
    ...pendingWholesalers.map(w => ({
      id: w._id || w.id,
      icon: '⏳',
      title: 'Wholesaler Registration Pending Approval',
      desc: `${w.businessName || w.name} (${w.email}) registered from ${w.city || 'unspecified city'} and is waiting for onboarding verification.`,
      type: 'warning',
      action: { label: 'Approve Now', handler: () => onUpdateStatus(w._id || w.id, 'active') },
    })),
    ...suspendedWholesalers.map(w => ({
      id: w._id || w.id,
      icon: '🔴',
      title: 'Suspended Wholesaler Account',
      desc: `${w.businessName || w.name} account is suspended. Sessions are revoked and orders cannot be processed.`,
      type: 'danger',
      action: { label: 'Reactivate', handler: () => onUpdateStatus(w._id || w.id, 'active') },
    })),
  ]

  const typeColors = {
    warning: { bg:'rgba(245,158,11,0.08)', border:'rgba(245,158,11,0.2)', dot:'var(--amber)' },
    danger:  { bg:'rgba(239,68,68,0.08)',  border:'rgba(239,68,68,0.2)',  dot:'var(--red)'   },
    info:    { bg:'rgba(6,182,212,0.08)',  border:'rgba(6,182,212,0.2)',  dot:'var(--teal)'  },
    success: { bg:'rgba(16,185,129,0.08)', border:'rgba(16,185,129,0.2)', dot:'var(--green)' },
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      <div style={{ fontSize:'0.875rem', color:'var(--text-muted)', marginBottom:4 }}>
        {alerts.length} active platform alert{alerts.length !== 1 ? 's' : ''}
      </div>
      {alerts.length === 0 ? (
        <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:12, padding:32, textAlign:'center', color:'var(--text-muted)' }}>
          ✅ All systems operating smoothly. No pending approvals or security alerts.
        </div>
      ) : (
        alerts.map((a, i) => {
          const c = typeColors[a.type] || typeColors.info
          return (
            <div key={i} style={{ display:'flex', gap:16, padding:'18px 20px', background:c.bg, border:`1px solid ${c.border}`, borderRadius:12, alignItems: 'center' }}>
              <div style={{ width:40, height:40, borderRadius:10, background:`${c.dot}18`, display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1.2rem', flexShrink:0 }}>{a.icon}</div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700, fontSize:'0.875rem', color:'var(--text)', marginBottom:3 }}>{a.title}</div>
                <div style={{ fontSize:'0.82rem', color:'var(--text-muted)', lineHeight:1.5 }}>{a.desc}</div>
              </div>
              {a.action && (
                <button
                  onClick={a.action.handler}
                  style={{
                    padding: '8px 16px', background: 'var(--amber)', color: '#0A1628',
                    border: 'none', borderRadius: 8, cursor: 'pointer',
                    fontWeight: 700, fontSize: '0.78rem', fontFamily: 'DM Sans,sans-serif',
                    flexShrink: 0
                  }}
                >
                  {a.action.label}
                </button>
              )}
              <div style={{ width:8, height:8, borderRadius:'50%', background:c.dot, flexShrink:0, boxShadow:`0 0 6px ${c.dot}` }} />
            </div>
          )
        })
      )}
    </div>
  )
}

// ── Main Component ────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [active, setActive]       = useState('overview')
  const [collapsed, setCollapsed] = useState(false)
  const [wholesalerList, setWholesalerList] = useState([])
  const [stats, setStats] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [wRes, sRes, aRes] = await Promise.all([
        apiClient('/admin/wholesalers').catch(() => ({ wholesalers: [] })),
        apiClient('/admin/stats').catch(() => ({ stats: null })),
        apiClient('/audit').catch(() => ({ logs: [] })),
      ])
      setWholesalerList(wRes.wholesalers || [])
      setStats(sRes.stats || null)
      setAuditLogs(aRes.logs || [])
    } catch (err) {
      setError(err.message || 'Failed to load platform data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleUpdateStatus = async (id, status) => {
    try {
      await apiClient(`/admin/wholesalers/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadData()
    } catch (err) {
      setError(err.message)
    }
  }

  const pendingWholesalers = wholesalerList.filter(w => w.status === 'pending')
  const sidebarWidth = collapsed ? 68 : 240

  const pageTitle = {
    overview:      'Platform Overview',
    wholesalers:   'Manage Wholesalers',
    subscriptions: 'Subscriptions & Tiers',
    analytics:     'Platform Analytics',
    alerts:        'Alerts & Notifications',
  }[active]

  const renderPanel = () => {
    if (active === 'wholesalers') {
      return (
        <WholesalersPanel
          wholesalerList={wholesalerList}
          loading={loading}
          error={error}
          onUpdateStatus={handleUpdateStatus}
        />
      )
    }
    if (active === 'subscriptions') {
      return <SubscriptionsPanel stats={stats} wholesalerList={wholesalerList} />
    }
    if (active === 'analytics') {
      return <AnalyticsPanel stats={stats} wholesalerList={wholesalerList} />
    }
    if (active === 'alerts') {
      return <AlertsPanel wholesalerList={wholesalerList} onUpdateStatus={handleUpdateStatus} />
    }

    // ── Overview ──
    const activeCount = wholesalerList.filter(w => w.status === 'active').length
    const suspendedCount = wholesalerList.filter(w => w.status === 'suspended').length

    return (
      <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
        {/* Stats */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:16 }}>
          <StatCard icon="🏢" label="Total Wholesalers" value={loading ? '...' : String(stats?.totalWholesalers ?? wholesalerList.length)} delta={`${activeCount} active`} deltaType="up" color="amber" />
          <StatCard icon="💰" label="Platform Revenue"  value={loading ? '...' : formatCompactAmount(stats?.totalRevenue ?? 0)} delta="From delivered orders" deltaType="up" color="green" />
          <StatCard icon="🏪" label="Total Retailers"   value={loading ? '...' : String(stats?.totalRetailers ?? 0)} delta="across all networks" deltaType="up" color="teal" />
          <StatCard icon="📦" label="Total Orders"      value={loading ? '...' : String(stats?.totalOrders ?? 0)} delta={`${stats?.pendingOrders ?? 0} pending`} deltaType="up" color="purple" />
          <StatCard icon="⏳" label="Pending Approvals" value={loading ? '...' : String(pendingWholesalers.length)} delta={pendingWholesalers.length > 0 ? "Requires review" : "All clear"} deltaType={pendingWholesalers.length > 0 ? "neutral" : "up"} color="amber" />
          <StatCard icon="👥" label="Total Salesmen"    value={loading ? '...' : String(stats?.totalSalesmen ?? 0)} delta="Field force" deltaType="up" color="teal" />
        </div>

        {/* Account distribution & recent platform activity */}
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
          <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:14, padding:22 }}>
            <div style={{ fontFamily:'Sora,sans-serif', fontWeight:700, marginBottom:18, fontSize:'0.95rem' }}>📊 Wholesaler Account Distribution</div>
            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              {[
                { label: 'Active Wholesalers', count: activeCount, color: 'var(--green)' },
                { label: 'Pending Approval', count: pendingWholesalers.length, color: 'var(--amber)' },
                { label: 'Suspended Accounts', count: suspendedCount, color: 'var(--red)' },
              ].map(p => {
                const total = wholesalerList.length || 1
                return (
                  <div key={p.label}>
                    <div style={{ display:'flex', justifyContent:'space-between', marginBottom:6 }}>
                      <span style={{ fontSize:'0.85rem', fontWeight:600, color:'var(--text)' }}>{p.label}</span>
                      <span style={{ fontSize:'0.82rem', color: p.color, fontWeight:700 }}>{p.count} accounts</span>
                    </div>
                    <div style={{ height:6, background:'var(--card-2)', borderRadius:999, overflow:'hidden' }}>
                      <div style={{ height:'100%', width:`${(p.count/total)*100}%`, background: p.color, borderRadius:999, transition:'width 0.5s ease' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Recent activity from real audit logs */}
          <div style={{ background:'var(--card)', border:'1px solid var(--border)', borderRadius:14, overflow:'hidden' }}>
            <div style={{ padding:'18px 20px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div style={{ fontFamily:'Sora,sans-serif', fontWeight:700, fontSize:'0.95rem' }}>🕐 Recent Platform Activity</div>
              <button onClick={() => setActive('alerts')} style={{ fontSize:'0.75rem', color:'var(--amber)', background:'transparent', border:'none', cursor:'pointer', fontFamily:'DM Sans,sans-serif', fontWeight:600 }}>View Alerts →</button>
            </div>
            <div style={{ padding:'8px 0', maxHeight: 240, overflowY: 'auto' }}>
              {auditLogs.length === 0 ? (
                <div style={{ padding: '24px 20px', color: 'var(--text-muted)', fontSize: '0.82rem', textAlign: 'center' }}>
                  No recent audit events logged.
                </div>
              ) : (
                auditLogs.slice(0, 5).map((a, i) => (
                  <div key={a._id || i} style={{ display:'flex', gap:12, padding:'10px 20px', transition:'background 0.15s' }}>
                    <div style={{ width:32, height:32, borderRadius:8, background:'var(--card-2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'1rem', flexShrink:0 }}>
                      {a.action?.includes('STATUS') ? '🔄' : a.action?.includes('ORDER') ? '📦' : '📋'}
                    </div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:'0.82rem', color:'var(--text)', lineHeight:1.4, marginBottom:2 }}>
                        {a.action} - {a.details ? JSON.stringify(a.details) : 'Platform action'}
                      </div>
                      <div style={{ fontSize:'0.7rem', color:'var(--text-muted)' }}>
                        {a.createdAt ? new Date(a.createdAt).toLocaleString() : 'Recent'}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Pending approvals */}
        <div style={{ background:'var(--card)', border:'1px solid rgba(245,158,11,0.2)', borderRadius:14, padding:22 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
            <div style={{ fontFamily:'Sora,sans-serif', fontWeight:700, fontSize:'0.95rem' }}>⏳ Pending Wholesaler Approvals</div>
            <span style={{ background:'var(--amber-dim)', color:'var(--amber)', fontSize:'0.78rem', fontWeight:700, padding:'3px 12px', borderRadius:999 }}>
              {pendingWholesalers.length} pending
            </span>
          </div>
          {pendingWholesalers.length === 0 ? (
            <div style={{ padding: '16px 20px', background: 'var(--card-2)', borderRadius: 10, color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center' }}>
              ✓ No pending wholesaler approvals at this time. All accounts are up to date.
            </div>
          ) : (
            pendingWholesalers.map(w => (
              <div key={w._id || w.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'14px 16px', background:'var(--card-2)', borderRadius:10, border:'1px solid var(--border)', marginBottom: 10 }}>
                <div>
                  <div style={{ fontWeight:700, color:'var(--text)', marginBottom:3 }}>{w.businessName || w.name}</div>
                  <div style={{ fontSize:'0.78rem', color:'var(--text-muted)' }}>
                    {w.name} · {w.email} · {w.city || 'India'}
                  </div>
                </div>
                <div style={{ display:'flex', gap:10 }}>
                  <button
                    onClick={() => handleUpdateStatus(w._id || w.id, 'active')}
                    style={{ padding:'8px 18px', background:'rgba(16,185,129,0.12)', border:'1px solid rgba(16,185,129,0.25)', color:'var(--green)', borderRadius:8, cursor:'pointer', fontFamily:'DM Sans,sans-serif', fontWeight:700, fontSize:'0.82rem' }}>
                    ✓ Approve
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(w._id || w.id, 'suspended')}
                    style={{ padding:'8px 18px', background:'rgba(239,68,68,0.1)', border:'1px solid rgba(239,68,68,0.2)', color:'var(--red)', borderRadius:8, cursor:'pointer', fontFamily:'DM Sans,sans-serif', fontWeight:700, fontSize:'0.82rem' }}>
                    ✕ Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    )
  }

  return (
    <div style={{ display:'flex', minHeight:'100vh', background:'var(--navy)', fontFamily:'DM Sans,sans-serif' }}>
      <AdminSidebar
        active={active}
        setActive={setActive}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        pendingCount={pendingWholesalers.length}
      />

      <div style={{ marginLeft:sidebarWidth, flex:1, display:'flex', flexDirection:'column', transition:'margin-left 0.3s ease', minWidth:0 }}>
        {/* Topbar */}
        <header style={{ position:'sticky', top:0, zIndex:40, display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 32px', height:64, background:'rgba(10,22,40,0.92)', backdropFilter:'blur(12px)', borderBottom:'1px solid var(--border)' }}>
          <div>
            <h1 style={{ fontFamily:'Sora,sans-serif', fontSize:'1.1rem', fontWeight:700, color:'var(--text)' }}>{pageTitle}</h1>
            <p style={{ fontSize:'0.78rem', color:'var(--text-muted)', marginTop:1 }}>
              {new Date().toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}
            </p>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <button onClick={() => setActive('alerts')} style={{ position:'relative', width:38, height:38, background:'var(--card)', border:'1px solid var(--border)', borderRadius:9, display:'flex', alignItems:'center', justifyContent:'center', cursor:'pointer', fontSize:'1rem' }}>
              🔔
              {pendingWholesalers.length > 0 && (
                <span style={{ position:'absolute', top:7, right:7, width:7, height:7, background:'var(--red)', borderRadius:'50%', border:'1.5px solid var(--navy)' }} />
              )}
            </button>
            <div style={{ width:36, height:36, borderRadius:'50%', background:'rgba(139,92,246,0.15)', border:'2px solid #8B5CF6', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.7rem', fontWeight:800, color:'#8B5CF6', cursor:'pointer' }}>SA</div>
          </div>
        </header>

        <main style={{ padding:'28px 32px 48px', flex:1 }}>
          {renderPanel()}
        </main>
      </div>
    </div>
  )
}
