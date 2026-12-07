import { useEffect, useMemo, useState } from 'react'
import {
  Activity, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Bell, Check,
  ChevronDown, CircleHelp, Clock3, CreditCard, Download, Eye, EyeOff,
  Fingerprint, Home, LockKeyhole, LogOut, Menu, MoreHorizontal, Plus,
  Search, Send, Shield, ShieldAlert, ShieldCheck, Smartphone, Store,
  Wallet, X, Zap
} from 'lucide-react'

const money = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2
}).format(Number(value || 0))

const initialAccount = 'abul'

export default function App() {
  const [userId, setUserId] = useState(initialAccount)
  const [dashboard, setDashboard] = useState(null)
  const [transactions, setTransactions] = useState([])
  const [accounts, setAccounts] = useState([])
  const [tab, setTab] = useState('Overview')
  const [modal, setModal] = useState('')
  const [amount, setAmount] = useState('')
  const [recipient, setRecipient] = useState('sara')
  const [note, setNote] = useState('')
  const [otp, setOtp] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [showBalance, setShowBalance] = useState(true)

  async function api(path, options = {}) {
    const response = await fetch(`/api${path}`, {
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || data.detail || 'Request failed')
    return data
  }

  async function refresh() {
    try {
      const [dash, txs, accts] = await Promise.all([
        api(`/dashboard?userId=${userId}`),
        api(`/transactions?userId=${userId}`),
        api('/demo/accounts'),
      ])
      setDashboard(dash)
      setTransactions(txs)
      setAccounts(accts)
    } catch (error) {
      setToast(`API connection failed: ${error.message}`)
    }
  }

  useEffect(() => { refresh() }, [userId])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3800)
    return () => clearTimeout(timer)
  }, [toast])

  const balance = dashboard?.account?.balance ?? 0
  const filteredTransactions = useMemo(() => transactions.filter((tx) => {
    const query = search.toLowerCase()
    return `${tx.id} ${tx.note} ${tx.counterpartyName} ${tx.status}`.toLowerCase().includes(query)
  }), [transactions, search])

  async function submitPayment(kind) {
    const parsed = Number(amount)
    if (!parsed || parsed <= 0) return setToast('Enter a valid amount.')
    setBusy(true)
    try {
      const payload = kind === 'merchant'
        ? { senderId: userId, merchantId: 'merchant01', amount: parsed, note: note || 'Merchant checkout' }
        : { senderId: userId, recipientId: recipient, amount: parsed, note: note || 'Personal transfer' }
      const result = await api(kind === 'merchant' ? '/payments/merchant' : '/payments/transfer', {
        method: 'POST', body: JSON.stringify(payload),
      })
      if (result.otpRequired) {
        setChallenge(result)
        setOtp('')
        setModal('otp')
      } else {
        setToast(result.message)
        setModal('')
        clearForm()
        await refresh()
      }
    } catch (error) {
      setToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function verifyOtp() {
    if (!challenge?.transaction?.id || otp.length !== 6) return setToast('Enter the six-digit demo OTP.')
    setBusy(true)
    try {
      const result = await api(`/payments/${challenge.transaction.id}/verify-otp`, {
        method: 'POST', body: JSON.stringify({ userId, otp }),
      })
      setToast(result.message)
      setChallenge(null)
      setModal('')
      clearForm()
      await refresh()
    } catch (error) {
      setToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  async function addDemoFunds() {
    setBusy(true)
    try {
      await api('/wallet/add', {
        method: 'POST', body: JSON.stringify({ userId, amount: Number(amount) }),
      })
      setToast('Demo funds added to wallet.')
      setModal('')
      clearForm()
      await refresh()
    } catch (error) {
      setToast(error.message)
    } finally {
      setBusy(false)
    }
  }

  function clearForm() {
    setAmount('')
    setNote('')
    setRecipient('sara')
    setOtp('')
  }

  function openPayment(kind) {
    clearForm()
    setModal(kind)
  }

  const navItems = [
    { name: 'Overview', icon: Home },
    { name: 'Transactions', icon: ArrowLeftRight },
    { name: 'Security center', icon: ShieldCheck },
  ]

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><ShieldCheck size={22} /></div>
          <div><strong>SmartPay<span>Guard</span></strong><small>PAYMENT PROTECTION</small></div>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {navItems.map(({ name, icon: Icon }) => (
            <button key={name} className={`nav-item ${tab === name ? 'active' : ''}`} onClick={() => setTab(name)}>
              <Icon size={18} /> {name}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="security-card">
            <div className="security-icon"><Shield size={18} /></div>
            <strong>Protection is on</strong>
            <p>Risk monitoring is active for demo transactions.</p>
            <span><i /> SYSTEM ACTIVE</span>
          </div>
          <div className="profile">
            <div className="avatar">{dashboard?.account?.name?.slice(0, 1) || 'A'}</div>
            <div className="profile-copy"><strong>{dashboard?.account?.name || 'Loading...'}</strong><small>Demo account</small></div>
            <button className="icon-button" title="Switch demo account" onClick={() => setUserId(userId === 'abul' ? 'sara' : 'abul')}><ChevronDown size={16}/></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><b>/</b>{tab}</div>
          <div className="top-actions">
            <span className="demo-pill"><i /> DEMO ENVIRONMENT</span>
            <button className="icon-button notification" title="Notifications"><Bell size={18}/><i /></button>
            <div className="top-avatar">{dashboard?.account?.name?.slice(0, 1) || 'A'}</div>
          </div>
        </header>

        <div className="page-content">
          {tab === 'Overview' && (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow"><span className="live-dot"/> YOUR FINANCIAL OVERVIEW</div>
                  <h1>Good afternoon, {dashboard?.account?.name?.split(' ')[0] || 'there'} <span>✦</span></h1>
                  <p>Here’s what’s happening with your demo wallet today.</p>
                </div>
                <button className="primary-button" onClick={() => openPayment('transfer')}><Send size={16}/> Send money</button>
              </section>

              <section className="stats-grid">
                <div className="balance-card">
                  <div className="card-top"><span>AVAILABLE DEMO BALANCE</span><button onClick={() => setShowBalance(!showBalance)}>{showBalance ? <Eye size={17}/> : <EyeOff size={17}/>}</button></div>
                  <div className="balance-value">{showBalance ? money(balance) : '₹ ••••••'}</div>
                  <div className="balance-foot"><span><span className="balance-dot"/> Wallet account</span><span>INR · DEMO</span></div>
                  <div className="balance-watermark"><Wallet size={120}/></div>
                </div>
                <StatCard icon={ArrowUpRight} label="Successful payments" value={dashboard?.successfulCount ?? '—'} note="Completed transactions" />
                <StatCard icon={Activity} label="Total sent" value={money(dashboard?.totalSent)} note="Successful outgoing payments" />
              </section>

              <section className="quick-actions">
                <div className="section-heading"><div><h2>Quick actions</h2><p>Move money with a few clicks</p></div></div>
                <div className="action-grid">
                  <ActionButton icon={Send} title="Transfer money" desc="Send to another user" onClick={() => openPayment('transfer')} />
                  <ActionButton icon={Store} title="Pay a merchant" desc="Simulate a checkout" onClick={() => openPayment('merchant')} />
                  <ActionButton icon={Plus} title="Add demo funds" desc="Top up your wallet" onClick={() => openPayment('add')} />
                  <ActionButton icon={Clock3} title="View history" desc="Track every transaction" onClick={() => setTab('Transactions')} />
                </div>
              </section>

              <section className="lower-grid">
                <div className="panel transactions-panel">
                  <div className="panel-heading"><div><h2>Recent transactions</h2><p>Your latest wallet activity</p></div><button className="text-button" onClick={() => setTab('Transactions')}>View all <ArrowUpRight size={14}/></button></div>
                  <TransactionList items={transactions.slice(0, 5)} userId={userId}/>
                </div>
                <div className="panel risk-panel">
                  <div className="panel-heading"><div><h2>Smart risk monitor</h2><p>Real-time demo protection</p></div><span className="shield-badge"><ShieldCheck size={17}/></span></div>
                  <div className="risk-status"><div className="risk-check"><ShieldCheck size={24}/></div><div><strong>Monitoring active</strong><span>Every payment is assessed before completion.</span></div></div>
                  <div className="risk-rule"><span className="rule-icon"><Fingerprint size={17}/></span><div><strong>Adaptive verification</strong><small>OTP challenge for high-risk payments</small></div><span className="rule-state">ON</span></div>
                  <div className="risk-rule"><span className="rule-icon"><Zap size={17}/></span><div><strong>Velocity checks</strong><small>Detect repeated rapid transactions</small></div><span className="rule-state">ON</span></div>
                  <div className="risk-note"><LockKeyhole size={15}/> Simulation only — no real money is moved.</div>
                </div>
              </section>
            </>
          )}

          {tab === 'Transactions' && (
            <section className="panel full-panel">
              <div className="panel-heading"><div><div className="eyebrow">WALLET ACTIVITY</div><h2>Transactions</h2><p>Search and review your payment history.</p></div><button className="primary-button" onClick={() => openPayment('transfer')}><Send size={16}/> New transfer</button></div>
              <div className="table-tools"><div className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search transactions..."/></div><span>{filteredTransactions.length} records</span></div>
              <TransactionList items={filteredTransactions} userId={userId} expanded/>
            </section>
          )}

          {tab === 'Security center' && (
            <section className="security-page">
              <div className="eyebrow">SMARTPAYGUARD SECURITY</div><h1>Security center</h1><p className="page-subtitle">Understand how the demo risk engine protects payment flows.</p>
              <div className="security-hero"><div className="big-shield"><ShieldCheck size={36}/></div><div><span className="rule-state">SYSTEM ACTIVE</span><h2>Risk assessment enabled</h2><p>Payment requests are checked against simple demo risk rules before they are completed.</p></div></div>
              <div className="security-rule-grid">
                <SecurityRule icon={Wallet} title="High-value payment" desc="Payments of ₹5,000 or more trigger an OTP challenge."/>
                <SecurityRule icon={Fingerprint} title="New recipient" desc="The first payment to a recipient triggers additional verification."/>
                <SecurityRule icon={Activity} title="Transaction velocity" desc="Three or more recent payments in a 60-second window trigger a challenge."/>
                <SecurityRule icon={LockKeyhole} title="OTP expiry" desc="Demo verification challenges expire after five minutes."/>
              </div>
              <div className="warning-box"><ShieldAlert size={18}/><p><strong>Demo security notice</strong><br/>This risk engine demonstrates a basic workflow only. It is not a certified fraud-detection system or a substitute for production authentication.</p></div>
            </section>
          )}
        </div>
        <footer><span>© 2026 SmartPayGuard</span><span><ShieldCheck size={14}/> Secure payment simulation <b>·</b> Built for demonstration</span></footer>
      </main>

      {modal && modal !== 'otp' && (
        <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && setModal('')}>
          <div className="modal">
            <div className="modal-head"><div><span className="eyebrow">DEMO WALLET</span><h2>{modal === 'transfer' ? 'Send money' : modal === 'merchant' ? 'Merchant payment' : 'Add demo funds'}</h2></div><button className="icon-button" onClick={() => setModal('')}><X size={19}/></button></div>
            <div className="modal-balance"><Wallet size={18}/><span>Available balance</span><strong>{money(balance)}</strong></div>
            {modal === 'transfer' && <label>Send to<select value={recipient} onChange={e => setRecipient(e.target.value)}>{accounts.filter(a => a.id !== userId && a.type === 'USER').map(a => <option key={a.id} value={a.id}>{a.name} · {a.id}</option>)}</select></label>}
            {modal === 'merchant' && <div className="merchant-preview"><div className="merchant-logo"><Store size={20}/></div><div><strong>TechMart Store</strong><small>Verified demo merchant · merchant01</small></div><ShieldCheck size={17} className="green-icon"/></div>}
            <label>Amount (INR)<div className="amount-input"><span>₹</span><input type="number" min="1" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00"/></div></label>
            {modal === 'add' && <div className="preset-amounts">{[500, 1000, 5000].map(n => <button key={n} onClick={() => setAmount(String(n))}>+ {money(n)}</button>)}</div>}
            <label>{modal === 'add' ? 'Reference note' : 'Note (optional)'}<input value={note} onChange={e => setNote(e.target.value)} placeholder="What is this payment for?"/></label>
            <div className="modal-hint"><ShieldCheck size={16}/><span>Risk checks may request an OTP before a payment is completed.</span></div>
            <button className="primary-button modal-submit" disabled={busy} onClick={() => modal === 'add' ? addDemoFunds() : submitPayment(modal)}>{busy ? 'Processing…' : modal === 'add' ? 'Add demo funds' : `Continue · ${amount ? money(amount) : money(0)}` }<ArrowUpRight size={16}/></button>
            <p className="fine-print">Demo transaction only. No bank, card or UPI network is contacted.</p>
          </div>
        </div>
      )}

      {modal === 'otp' && challenge && (
        <div className="modal-backdrop">
          <div className="modal otp-modal">
            <div className="otp-emblem"><ShieldAlert size={28}/></div>
            <span className="eyebrow">ADDITIONAL SECURITY CHECK</span>
            <h2>Verify this payment</h2>
            <p className="otp-description">Our demo risk engine flagged this payment. Enter the six-digit OTP to approve it.</p>
            <div className="risk-reasons">{challenge.riskReasons?.map(reason => <span key={reason}><ShieldAlert size={14}/>{reason}</span>)}</div>
            <div className="otp-amount">{money(challenge.transaction.amount)}</div>
            <label>6-digit demo OTP<input className="otp-input" inputMode="numeric" maxLength={6} value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="••••••"/></label>
            <div className="demo-otp"><span>LOCAL DEMO OTP</span><strong>{challenge.demoOtp}</strong><small>Shown for testing only. Real OTPs must be delivered privately.</small></div>
            <button className="primary-button modal-submit" disabled={busy || otp.length !== 6} onClick={verifyOtp}>{busy ? 'Verifying…' : 'Verify & complete payment'}<ShieldCheck size={16}/></button>
            <button className="cancel-link" onClick={() => { setModal(''); setChallenge(null); setToast('OTP challenge left pending.'); }}>Cancel payment</button>
          </div>
        </div>
      )}

      {toast && <div className="toast"><Check size={17}/>{toast}<button onClick={() => setToast('')}><X size={15}/></button></div>}
    </div>
  )
}

function StatCard({ icon: Icon, label, value, note }) {
  return <div className="stat-card"><div className="stat-icon"><Icon size={19}/></div><span>{label}</span><strong>{value}</strong><small>{note}</small></div>
}

function ActionButton({ icon: Icon, title, desc, onClick }) {
  return <button className="action-button" onClick={onClick}><div className="action-icon"><Icon size={19}/></div><div><strong>{title}</strong><small>{desc}</small></div><ArrowUpRight size={16} className="action-arrow"/></button>
}

function TransactionList({ items, userId, expanded = false }) {
  if (!items?.length) return <div className="empty-state"><ArrowLeftRight size={24}/><strong>No transactions yet</strong><span>Your payments will appear here.</span></div>
  return <div className={`transaction-list ${expanded ? 'expanded' : ''}`}>{items.map(tx => {
    const outgoing = tx.senderId === userId
    const success = tx.status === 'SUCCESS'
    return <div className="transaction-row" key={tx.id}>
      <div className={`tx-icon ${outgoing ? 'outgoing' : 'incoming'}`}>{outgoing ? <ArrowUpRight size={18}/> : <ArrowDownLeft size={18}/>}</div>
      <div className="tx-main"><strong>{tx.counterpartyName}</strong><small>{tx.note} · {tx.type.replaceAll('_', ' ')}</small>{expanded && <small className="tx-id">{tx.id} · {new Date(tx.createdAt).toLocaleString()}</small>}</div>
      <div className="tx-right"><strong className={outgoing ? 'amount-out' : 'amount-in'}>{outgoing ? '−' : '+'}{money(tx.amount)}</strong><span className={`status ${success ? 'success' : tx.status === 'PENDING_OTP' ? 'pending' : 'failed'}`}>{tx.status.replaceAll('_', ' ')}</span></div>
    </div>
  })}</div>
}

function SecurityRule({ icon: Icon, title, desc }) {
  return <div className="security-rule"><div className="rule-icon"><Icon size={20}/></div><div><strong>{title}</strong><p>{desc}</p></div><ShieldCheck className="green-icon" size={18}/></div>
}
