import { createElement, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowLeftRight,
  ChartNoAxesCombined,
  CircleHelp,
  Landmark,
  LayoutDashboard,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react'
import { fetchOptionalFeatures, optionalEnabled } from '../api/optional.js'

const LINKS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: ChartNoAxesCombined },
  { to: '/accounts', label: 'Accounts', icon: Landmark },
]

export default function Layout() {
  const [apiStatus, setApiStatus] = useState('checking')
  const [showTools, setShowTools] = useState(false)
  const location = useLocation()
  const current =
    LINKS.find((link) => link.to === location.pathname)?.label ??
    'Optional tools'
  useEffect(() => {
    let active = true
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(() => {
        if (active) setApiStatus('ok')
      })
      .catch(() => {
        if (active) setApiStatus('offline')
      })
    fetchOptionalFeatures()
      .then((features) => {
        if (active) setShowTools(optionalEnabled(features))
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return (
    <div className="layout">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar">
        <NavLink to="/" className="brand">
          <span className="brand-symbol">
            <Wallet size={21} aria-hidden="true" />
          </span>
          <span>
            Finance<span className="brand-subtitle">PERSONAL TRACKER</span>
          </span>
        </NavLink>
        <p className="nav-caption">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {LINKS.map(({ to, label, icon, end }) => (
            <NavLink key={to} to={to} end={end} className="nav-link">
              {createElement(icon, { size: 18, 'aria-hidden': true })}
              <span>{label}</span>
            </NavLink>
          ))}
          {showTools && (
            <NavLink to="/tools" className="nav-link">
              <SlidersHorizontal size={18} aria-hidden="true" />
              Optional tools
            </NavLink>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="local-note">
            <ShieldCheck size={18} aria-hidden="true" />
            <div>
              <strong>Your finances, locally.</strong>
              <p>Stored on this device.</p>
            </div>
          </div>
          <p className={`api-status api-${apiStatus}`} role="status">
            <span className="status-dot" />
            {apiStatus === 'ok'
              ? 'Backend connected'
              : apiStatus === 'checking'
                ? 'Connecting to backend'
                : 'Backend unavailable'}
          </p>
        </div>
      </aside>
      <div className="main-area">
        <div className="workspace-bar">
          <span>
            Personal workspace <span className="breadcrumb-divider">/</span>{' '}
            <strong>{current}</strong>
          </span>
          <span className="workspace-context">
            <CircleHelp size={15} aria-hidden="true" /> Local workspace
          </span>
        </div>
        <main id="main-content" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
