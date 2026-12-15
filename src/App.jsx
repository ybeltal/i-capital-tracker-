import React, { useState, useEffect, useRef } from 'react'
import { supabase } from './supabase'
import './index.css'
import { BRAND, ROLE_CONFIGS } from './brandTheme'
import { useLiquidIndicator } from './motion'

// Core Governance & Dashboards
import SummaryDashboard from './SummaryDashboard'
import RoleManagerModal from './RoleManagerModal'
import UserGuideModal from './UserManualModal'
import SpotlightTour from './SpotlightTour'
import CrmAssistantChat from './CrmAssistantChat'
import NotificationBell from './NotificationBell'

// Real Feature Components
import ProposalList from './ProposalList'
import ProposalForm from './ProposalForm'
import ProposalEditor from './ProposalEditor'
import ProjectTracker from './ProjectTracker'
import PartnerTracker from './PartnerTracker'
import LeadList from './LeadList'
import LeadForm from './LeadForm'
import LeadEditor from './LeadEditor'
import DigitalMarketingLeads from './DigitalMarketingLeads'
import ClientDirectory from './ClientDirectory'
import ClientForm from './ClientForm'
import FollowUpQueue from './FollowUpQueue'
import AiTenderParser from './AiTenderParser'

const TABS = [
  { id: 'dashboard', label: 'Executive Dashboard', icon: '📊' },
  { id: 'proposals', label: 'Deals & Proposals', icon: '📑' },
  { id: 'projects', label: 'Project Delivery', icon: '🚀' },
  { id: 'leads', label: 'Lead Intake', icon: '🎯' },
  { id: 'marketing', label: 'Digital Marketing Leads', icon: '📣' },
  { id: 'clients', label: 'Client Directory', icon: '🏢' },
  { id: 'partners', label: 'Partners & Consortiums', icon: '🤝' },
  { id: 'queue', label: 'Follow-up Queue', icon: '⏰' },
]

const SBU_QUICK_FILTERS = [
  { id: 'ALL', label: 'All' },
  { id: 'INST', label: 'INST' },
  { id: 'IIP', label: 'IIP' },
  { id: 'DAS', label: 'DAS' },
  { id: 'CBS', label: 'CBS' },
]

export default function App() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  const [activeTab, setActiveTab] = useState('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [selectedSbu, setSelectedSbu] = useState('ALL')
  const [previewRole, setPreviewRole] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [globalToast, setGlobalToast] = useState('')

  // Compact Header Dropdowns
  const [showQuickCreate, setShowQuickCreate] = useState(false)
  const [showAccountMenu, setShowAccountMenu] = useState(false)
  const quickCreateRef = useRef(null)
  const accountMenuRef = useRef(null)

  const [notifCounts, setNotifCounts] = useState({ total: 0, smealReview: 0 })
  const [focusProjectId, setFocusProjectId] = useState(null)

  const [showRoleManager, setShowRoleManager] = useState(false)
  const [showUserGuide, setShowUserGuide] = useState(false)
  const [showTour, setShowTour] = useState(false)
  const [showNewProposalModal, setShowNewProposalModal] = useState(false)
  const [showNewLeadModal, setShowNewLeadModal] = useState(false)
  const [showNewClientModal, setShowNewClientModal] = useState(false)
  const [showAiParserModal, setShowAiParserModal] = useState(false)

  const [selectedProposal, setSelectedProposal] = useState(null)
  const [selectedLead, setSelectedLead] = useState(null)

  const [emailInput, setEmailInput] = useState('')
  const [passwordInput, setPasswordInput] = useState('')
  const [loginError, setLoginError] = useState('')
  const [submittingLogin, setSubmittingLogin] = useState(false)

  const sidebarMotion = useLiquidIndicator(activeTab, [sidebarCollapsed, Boolean(session)], {
    radius: 8,
  })

  const triggerRefresh = () => setRefreshVersion((v) => v + 1)

  const showToast = (msg) => {
    setGlobalToast(msg)
    setTimeout(() => setGlobalToast(''), 4500)
  }

  // Close header dropdowns cleanly on outside click or Escape
  useEffect(() => {
    function handleOutsideClick(e) {
      if (quickCreateRef.current && !quickCreateRef.current.contains(e.target)) {
        setShowQuickCreate(false)
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setShowAccountMenu(false)
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') {
        setShowQuickCreate(false)
        setShowAccountMenu(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        fetchUserProfile(session.user)
      } else {
        setAuthLoading(false)
      }
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      if (event === 'SIGNED_IN') {
        setActiveTab('dashboard')
      }
      if (session?.user) {
        fetchUserProfile(session.user)
      } else {
        setProfile(null)
        setAuthLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  async function fetchUserProfile(user) {
    try {
      const email = user.email?.toLowerCase() || ''
      const isSuperAdmin =
        email === 'ybeltalsemagn8899@gmail.com' ||
        email === 'ybeltal@icapitalafrica.org'

      const { data, error } = await supabase
        .from('user_profiles')
        .select('*')
        .eq('id', user.id)
        .single()

      if (error && !data) {
        setProfile({
          id: user.id,
          email: user.email,
          full_name: isSuperAdmin ? 'Ybeltal Semagn' : user.email.split('@')[0],
          role: isSuperAdmin ? 'admin' : 'read_only',
          assigned_sbu: 'All',
          is_active: true,
        })
      } else if (data) {
        setProfile({
          ...data,
          role: isSuperAdmin ? 'admin' : data.role || 'read_only',
          assigned_sbu: isSuperAdmin ? 'All' : data.assigned_sbu || 'All',
        })
      }
    } catch (err) {
      console.error('Profile fetch failed:', err)
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleEmailLogin(e) {
    e.preventDefault()
    setLoginError('')
    setSubmittingLogin(true)
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailInput.trim(),
        password: passwordInput,
      })
      if (error) throw error
      if (data?.session) {
        setSession(data.session)
        setActiveTab('dashboard')
      }
    } catch (err) {
      setLoginError(err.message || 'Invalid credentials. Please verify your email and password.')
    } finally {
      setSubmittingLogin(false)
    }
  }

  async function handleGoogleLogin() {
    setLoginError('')
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      })
      if (error) throw error
    } catch (err) {
      setLoginError(err.message || 'Could not initiate Google authentication.')
    }
  }

  async function handleSignOut() {
    setShowAccountMenu(false)
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
    setPreviewRole('')
    setSelectedSbu('ALL')
    setActiveTab('dashboard')
  }

  const effectiveRole = previewRole || profile?.role || 'read_only'
  const activeRoleConfig = ROLE_CONFIGS[effectiveRole] || ROLE_CONFIGS.read_only
  const isActualAdmin =
    profile?.role === 'admin' ||
    profile?.email === 'ybeltalsemagn8899@gmail.com' ||
    profile?.email === 'ybeltal@icapitalafrica.org'
  const isEffectiveSuperAdmin = effectiveRole === 'admin'
  const activeTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0]
  const displayName = profile?.full_name || profile?.email?.split('@')[0] || 'User'
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: BRAND.deepBlue,
          color: BRAND.lightBlueTint,
          fontFamily: BRAND.fontBody,
        }}
      >
        <div style={{ fontSize: 32, marginBottom: 12, color: BRAND.orange }}>⚡</div>
        <div style={{ fontSize: 18, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>
          iCapGrid CRM • THE i-CAPITAL AFRICA INSTITUTE
        </div>
        <div style={{ fontSize: 12, marginTop: 4, color: BRAND.lightBlueBorder }}>
          Authenticating institutional session…
        </div>
      </div>
    )
  }

  // Dual-Panel Horizontal Login Gateway (Preserved)
  if (!session) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: BRAND.deepBlueDark,
          backgroundImage: `radial-gradient(ellipse at 50% 20%, ${BRAND.deepBlue} 0%, ${BRAND.deepBlueDark} 100%)`,
          padding: 16,
          fontFamily: BRAND.fontBody,
        }}
      >
        <div
          className="crm-modal-card"
          style={{
            width: '100%',
            maxWidth: 960,
            background: BRAND.white,
            borderRadius: 18,
            overflow: 'hidden',
            display: 'flex',
            flexWrap: 'wrap',
            boxShadow: '0 25px 50px -12px rgba(26, 45, 69, 0.65)',
            borderTop: `4px solid ${BRAND.orange}`,
          }}
        >
          {/* Left Column */}
          <div
            style={{
              flex: '1 1 420px',
              background: `linear-gradient(155deg, ${BRAND.deepBlue} 0%, ${BRAND.deepBlueDark} 100%)`,
              color: BRAND.white,
              padding: '42px 38px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 26, flexWrap: 'wrap' }}>
                <div
                  style={{
                    background: BRAND.white,
                    padding: '6px 12px',
                    borderRadius: 8,
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                  }}
                >
                  <img
                    src="/logo.png"
                    alt="The i-Capital Africa Institute"
                    onError={(e) => {
                      e.target.style.display = 'none'
                      e.target.parentNode.innerText = 'The i-Capital'
                    }}
                    style={{ height: 32, width: 64, objectFit: 'contain' }}
                  />
                  <span style={{ fontSize: 8.5, color: BRAND.deepBlue, fontWeight: 700, letterSpacing: '0.4px' }}>
                    ... transforming people ...
                  </span>
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: '0.5px',
                    background: 'rgba(247, 128, 25, 0.16)',
                    color: BRAND.orange,
                    padding: '4px 10px',
                    borderRadius: 12,
                    border: `1px solid ${BRAND.orange}`,
                  }}
                >
                  • iCapGrid GOVERNANCE GATEWAY
                </span>
              </div>

              <h2 style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.25, margin: '0 0 10px 0', fontFamily: BRAND.fontHeading }}>
                iCapGrid CRM — The i-Capital Africa Institute
              </h2>
              <p style={{ fontSize: 13, color: BRAND.lightBlueTint, lineHeight: 1.55, margin: '0 0 28px 0' }}>
                Multi-SBU commercial pipeline tracking, post-win project delivery governance, and SMEAL reporting for The Firm (icapitalafrica.org).
              </p>

              <div className="crm-stagger-grid" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ background: 'rgba(74, 125, 188, 0.25)', border: `1px solid ${BRAND.lightBlue}`, padding: 8, borderRadius: 8, fontSize: 16 }}>🏛️</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>4 Strategic Business Units</div>
                    <div style={{ fontSize: 11.5, color: BRAND.lightBlueBorder }}>INST • IIP • DAS • CBS</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ background: 'rgba(74, 125, 188, 0.25)', border: `1px solid ${BRAND.lightBlue}`, padding: 8, borderRadius: 8, fontSize: 16 }}>✨</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>Gemini Multimodal Document Engine</div>
                    <div style={{ fontSize: 11.5, color: BRAND.lightBlueBorder }}>Automated PDF/Word TOR &amp; RFP Extraction</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ background: 'rgba(247, 128, 25, 0.22)', border: `1px solid ${BRAND.orange}`, padding: 8, borderRadius: 8, fontSize: 16 }}>📈</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>ETB 256.6M Target Realization</div>
                    <div style={{ fontSize: 11.5, color: BRAND.lightBlueBorder }}>3× Pipeline Coverage, SMEAL Sign-Off &amp; Audit Governance</div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 36, borderTop: '1px solid rgba(74, 125, 188, 0.35)', paddingTop: 18 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: BRAND.orange,
                  color: BRAND.white,
                  fontWeight: 800,
                  fontSize: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: BRAND.fontHeading,
                }}
              >
                YS
              </div>
              <div style={{ fontSize: 11, color: BRAND.lightBlueBorder }}>
                <div style={{ color: BRAND.white, fontWeight: 700 }}>Developed by Ybeltal Semagn</div>
                <div>The i-Capital Africa Institute • Addis Ababa, Ethiopia</div>
              </div>
            </div>
          </div>

          {/* Right Form */}
          <div
            style={{
              flex: '1 1 360px',
              padding: '42px 38px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              backgroundColor: BRAND.white,
            }}
          >
            <h3 style={{ margin: '0 0 4px 0', fontSize: 24, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
              Sign In
            </h3>
            <p style={{ margin: '0 0 20px 0', fontSize: 12, color: BRAND.textMuted }}>
              Access your executive dashboard, proposals, signed projects, and SMEAL reports.
            </p>

            {loginError && (
              <div
                role="alert"
                style={{
                  background: BRAND.orangeTint,
                  border: `1px solid ${BRAND.orange}`,
                  color: BRAND.deepBlue,
                  padding: '10px 12px',
                  borderRadius: 6,
                  fontSize: 11.5,
                  fontWeight: 700,
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ color: BRAND.orange }}>⚠️</span>
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 8,
                border: `1px solid ${BRAND.lightBlueBorder}`,
                background: BRAND.lightBlueTint,
                color: BRAND.deepBlue,
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                marginBottom: 16,
              }}
            >
              <span style={{ fontWeight: 900, color: BRAND.lightBlue }}>G</span>
              <span>Continue with Google / Gmail</span>
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '6px 0 16px 0' }}>
              <div style={{ flex: 1, height: 1, background: BRAND.border }} />
              <span style={{ fontSize: 10, fontWeight: 800, color: BRAND.textMuted }}>OR SIGN IN WITH EMAIL</span>
              <div style={{ flex: 1, height: 1, background: BRAND.border }} />
            </div>

            <form onSubmit={handleEmailLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: BRAND.deepBlue, marginBottom: 4 }}>
                  Corporate Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="firstname@icapitalafrica.org"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 6,
                    border: `1px solid ${BRAND.border}`,
                    fontSize: 13,
                    color: BRAND.deepBlue,
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: BRAND.deepBlue, marginBottom: 4 }}>
                  Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 6,
                    border: `1px solid ${BRAND.border}`,
                    fontSize: 13,
                    color: BRAND.deepBlue,
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={submittingLogin}
                style={{
                  marginTop: 6,
                  padding: '11px',
                  borderRadius: 6,
                  border: 'none',
                  background: BRAND.deepBlue,
                  color: BRAND.white,
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: submittingLogin ? 'not-allowed' : 'pointer',
                  fontFamily: BRAND.fontHeading,
                  letterSpacing: '0.3px',
                }}
              >
                {submittingLogin ? 'Verifying Credentials…' : 'Sign In to Platform →'}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // Authenticated Platform — Clean Executive Shell
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        backgroundColor: BRAND.canvas,
        fontFamily: BRAND.fontBody,
        color: BRAND.deepBlue,
      }}
    >
      {/* ========================================================= */}
      {/* 1. VERTICAL LEFT SIDEBAR (DEEP BLUE, QUIET UTILITIES)     */}
      {/* ========================================================= */}
      <aside
        style={{
          width: sidebarCollapsed ? 74 : 248,
          flexShrink: 0,
          background: `linear-gradient(180deg, ${BRAND.deepBlueDark} 0%, ${BRAND.deepBlue} 100%)`,
          color: BRAND.white,
          borderRight: `2px solid rgba(247, 128, 25, 0.7)`,
          position: 'sticky',
          top: 0,
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflowY: 'auto',
          transition: 'width 0.24s cubic-bezier(0.22, 1, 0.36, 1)',
          zIndex: 50,
        }}
      >
        <div>
          {/* Top Brand Block */}
          <div
            style={{
              padding: sidebarCollapsed ? '14px 10px' : '15px 15px 13px 15px',
              borderBottom: '1px solid rgba(74, 125, 188, 0.24)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCollapsed ? 'center' : 'space-between',
              gap: 8,
            }}
          >
            {!sidebarCollapsed && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div
                  style={{
                    background: BRAND.white,
                    padding: '3px 7px',
                    borderRadius: 5,
                    display: 'flex',
                    alignItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <img
                    src="/logo.png"
                    alt="The i-Capital Africa Institute"
                    onError={(e) => {
                      e.target.style.display = 'none'
                      e.target.parentNode.innerText = 'i-C'
                    }}
                    style={{ height: 22, width: 44, objectFit: 'contain' }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      letterSpacing: '0.4px',
                      fontFamily: BRAND.fontHeading,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    iCapGrid CRM
                  </div>
                  <div style={{ fontSize: 9.5, color: BRAND.lightBlueBorder }}>
                    icapitalafrica.org
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              style={{
                background: 'rgba(74, 125, 188, 0.2)',
                border: '1px solid rgba(74, 125, 188, 0.45)',
                borderRadius: 6,
                width: 28,
                height: 28,
                color: BRAND.white,
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {sidebarCollapsed ? '☰' : '«'}
            </button>
          </div>

          {/* Subtle Role Pill */}
          {!sidebarCollapsed && (
            <div style={{ padding: '10px 15px 4px 15px' }}>
              <span
                style={{
                  display: 'inline-block',
                  fontSize: 9.5,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  background: activeRoleConfig.badgeBg,
                  color: activeRoleConfig.badgeText,
                  border: activeRoleConfig.badgeBorder,
                  padding: '2px 8px',
                  borderRadius: 4,
                  letterSpacing: '0.4px',
                }}
              >
                {activeRoleConfig.label}
              </span>
            </div>
          )}

          {/* Vertical Navigation Tabs with Liquid Clip-Path Pill */}
          <nav
            ref={sidebarMotion.containerRef}
            style={{
              position: 'relative',
              padding: '8px 8px 10px 8px',
              display: 'flex',
              flexDirection: 'column',
              gap: 3,
            }}
          >
            <div
              ref={sidebarMotion.indicatorRef}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                background: `linear-gradient(90deg, ${BRAND.orange} 0px, ${BRAND.orange} 10px, ${BRAND.lightBlue} 10px, ${BRAND.lightBlue} 100%)`,
                pointerEvents: 'none',
                zIndex: 0,
                willChange: 'clip-path',
              }}
            />

            {!sidebarCollapsed && (
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: '0.85px',
                  color: BRAND.lightBlueBorder,
                  padding: '2px 10px 5px 10px',
                  textTransform: 'uppercase',
                  position: 'relative',
                  zIndex: 1,
                  opacity: 0.85,
                }}
              >
                Workspace Modules
              </div>
            )}

            {TABS.map((tab) => {
              const isActive = activeTab === tab.id
              const showProjectsBadge = tab.id === 'projects' && notifCounts.total > 0

              return (
                <button
                  key={tab.id}
                  ref={sidebarMotion.registerItem(tab.id)}
                  type="button"
                  title={sidebarCollapsed ? tab.label : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  style={{
                    width: '100%',
                    padding: sidebarCollapsed ? '10px 0' : '9px 12px 9px 14px',
                    border: 'none',
                    borderRadius: 8,
                    background: 'transparent',
                    color: isActive ? BRAND.white : BRAND.lightBlueTint,
                    fontWeight: isActive ? 700 : 600,
                    fontSize: 12.5,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: sidebarCollapsed ? 'center' : 'space-between',
                    gap: 10,
                    textAlign: 'left',
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span style={{ fontSize: 14.5, flexShrink: 0 }}>{tab.icon}</span>
                    {!sidebarCollapsed && (
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {tab.label}
                      </span>
                    )}
                  </span>

                  {showProjectsBadge && (
                    <span
                      style={{
                        background: BRAND.orange,
                        color: BRAND.white,
                        fontSize: 10,
                        fontWeight: 800,
                        padding: '1px 6px',
                        borderRadius: 999,
                        lineHeight: '14px',
                        position: sidebarCollapsed ? 'absolute' : 'static',
                        top: sidebarCollapsed ? 4 : undefined,
                        right: sidebarCollapsed ? 8 : undefined,
                      }}
                    >
                      {notifCounts.total}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Compact SBU Quick Filter Widget (Expanded Only) */}
          {!sidebarCollapsed && (
            <div
              style={{
                margin: '4px 12px 12px 12px',
                padding: '10px 11px',
                borderRadius: 10,
                background: 'rgba(26, 45, 69, 0.48)',
                border: '1px solid rgba(74, 125, 188, 0.28)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: '0.75px',
                  color: BRAND.lightBlueBorder,
                  textTransform: 'uppercase',
                  marginBottom: 8,
                }}
              >
                <span>SBU Quick Filter</span>
                {selectedSbu !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedSbu('ALL')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: BRAND.orange,
                      fontSize: 9.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                    }}
                  >
                    Reset
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {SBU_QUICK_FILTERS.map((sbu) => {
                  const active = selectedSbu === sbu.id
                  return (
                    <button
                      key={sbu.id}
                      type="button"
                      onClick={() => {
                        setSelectedSbu(sbu.id)
                        if (activeTab !== 'dashboard') setActiveTab('dashboard')
                      }}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 6,
                        border: active
                          ? `1px solid ${BRAND.orange}`
                          : '1px solid rgba(74, 125, 188, 0.3)',
                        background: active ? BRAND.orange : 'rgba(74, 125, 188, 0.12)',
                        color: BRAND.white,
                        fontSize: 10.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {sbu.label}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Quiet Bottom Governance & Help Links + Developer Credit */}
        <div
          style={{
            padding: sidebarCollapsed ? '10px 8px' : '10px 12px 12px 12px',
            borderTop: '1px solid rgba(74, 125, 188, 0.22)',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {!sidebarCollapsed && (
            <div
              style={{
                fontSize: 9,
                fontWeight: 700,
                letterSpacing: '0.8px',
                color: BRAND.lightBlueBorder,
                padding: '0 8px 4px 8px',
                textTransform: 'uppercase',
                opacity: 0.75,
              }}
            >
              Governance &amp; Help
            </div>
          )}

          <button
            type="button"
            className="crm-sidebar-util"
            title="Take 60s Tour"
            onClick={() => setShowTour(true)}
            style={{
              width: '100%',
              padding: sidebarCollapsed ? '8px 0' : '7px 9px',
              backgroundColor: 'transparent',
              color: BRAND.lightBlueTint,
              border: 'none',
              borderRadius: 7,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 11.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              gap: 9,
            }}
          >
            <span style={{ opacity: 0.9 }}>⚡</span>
            {!sidebarCollapsed && <span>Take 60s Tour</span>}
          </button>

          <button
            type="button"
            className="crm-sidebar-util"
            title="User Manual & SOP"
            onClick={() => setShowUserGuide(true)}
            style={{
              width: '100%',
              padding: sidebarCollapsed ? '8px 0' : '7px 9px',
              backgroundColor: 'transparent',
              color: BRAND.lightBlueTint,
              border: 'none',
              borderRadius: 7,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 11.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
              gap: 9,
            }}
          >
            <span style={{ opacity: 0.9 }}>📘</span>
            {!sidebarCollapsed && <span>User Manual &amp; SOP</span>}
          </button>

          {isActualAdmin && (
            <button
              type="button"
              className="crm-sidebar-util"
              title="Manage Roles"
              onClick={() => setShowRoleManager(true)}
              style={{
                width: '100%',
                padding: sidebarCollapsed ? '8px 0' : '7px 9px',
                backgroundColor: 'transparent',
                color: BRAND.orangeBorder,
                border: 'none',
                borderRadius: 7,
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 11.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: sidebarCollapsed ? 'center' : 'flex-start',
                gap: 9,
              }}
            >
              <span>🛡️</span>
              {!sidebarCollapsed && <span>Manage Roles</span>}
            </button>
          )}

          {!sidebarCollapsed && (
            <div
              style={{
                marginTop: 6,
                paddingTop: 8,
                borderTop: '1px solid rgba(74, 125, 188, 0.18)',
                fontSize: 10,
                color: BRAND.lightBlueBorder,
                opacity: 0.78,
                textAlign: 'center',
              }}
            >
              Developed by Ybeltal Semagn
            </div>
          )}
        </div>
      </aside>

      {/* ========================================================= */}
      {/* 2. RIGHT WORKSPACE COLUMN (SINGLE CONSOLIDATED HEADER)    */}
      {/* ========================================================= */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header
          style={{
            background: BRAND.white,
            color: BRAND.deepBlue,
            padding: '10px 26px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            borderBottom: `1px solid ${BRAND.border}`,
            position: 'sticky',
            top: 0,
            zIndex: 40,
            boxShadow: '0 1px 4px rgba(37, 62, 94, 0.04)',
          }}
        >
          {/* Left: Module Title + Subtle Greeting */}
          <div key={activeTab} className="crm-page-enter" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 17 }}>{activeTabMeta.icon}</span>
              <span
                style={{
                  fontSize: 17,
                  fontWeight: 700,
                  fontFamily: BRAND.fontHeading,
                  color: BRAND.deepBlue,
                }}
              >
                {activeTabMeta.label}
              </span>
            </div>

            <span
              style={{
                height: 16,
                width: 1,
                background: BRAND.border,
                display: 'inline-block',
              }}
            />

            <span style={{ fontSize: 12, color: BRAND.textMuted, fontWeight: 600 }}>
              Welcome back, <strong style={{ color: BRAND.deepBlue }}>{displayName}</strong>
            </span>

            {previewRole && (
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  background: BRAND.orangeTint,
                  color: BRAND.orangeDark,
                  border: `1px solid ${BRAND.orangeBorder}`,
                  padding: '2px 8px',
                  borderRadius: 999,
                }}
              >
                Previewing: {activeRoleConfig.label}
              </span>
            )}
          </div>

          {/* Right: AI Parser + Quick Create Dropdown + Notifications + Account Menu */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setShowAiParserModal(true)}
              style={{
                padding: '7px 12px',
                background: BRAND.lightBlueTint,
                color: BRAND.deepBlue,
                border: `1px solid ${BRAND.lightBlueBorder}`,
                borderRadius: 8,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>✨</span>
              <span>AI Parser</span>
            </button>

            {/* + Quick Create Dropdown */}
            <div ref={quickCreateRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowQuickCreate((v) => !v)
                  setShowAccountMenu(false)
                }}
                style={{
                  padding: '7px 14px',
                  background: BRAND.orange,
                  color: BRAND.white,
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  boxShadow: '0 3px 10px rgba(247, 128, 25, 0.25)',
                }}
              >
                <span>+ Quick Create</span>
                <span style={{ fontSize: 10, opacity: 0.9 }}>▾</span>
              </button>

              {showQuickCreate && (
                <div
                  className="crm-dropdown-menu"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 6px)',
                    width: 230,
                    background: BRAND.white,
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 10,
                    boxShadow: '0 14px 32px rgba(26, 45, 69, 0.16)',
                    padding: 6,
                    zIndex: 200,
                  }}
                >
                  {[
                    {
                      icon: '📑',
                      label: 'New Proposal Mandate',
                      sub: 'Stage-gate bid tracker',
                      action: () => setShowNewProposalModal(true),
                    },
                    {
                      icon: '🎯',
                      label: 'New Pre-Tender Lead',
                      sub: 'Capture & migrate to pipeline',
                      action: () => setShowNewLeadModal(true),
                    },
                    {
                      icon: '🏢',
                      label: 'New Client / Entity',
                      sub: 'Add procuring organization',
                      action: () => setShowNewClientModal(true),
                    },
                    {
                      icon: '✨',
                      label: 'AI TOR / RFP Parser',
                      sub: 'Extract from PDF or Word',
                      action: () => setShowAiParserModal(true),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      className="crm-dropdown-item"
                      onClick={() => {
                        setShowQuickCreate(false)
                        item.action()
                      }}
                      style={{
                        width: '100%',
                        textAlign: 'left',
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 7,
                        padding: '8px 10px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                        cursor: 'pointer',
                      }}
                    >
                      <span style={{ fontSize: 15, marginTop: 1 }}>{item.icon}</span>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.deepBlue }}>
                          {item.label}
                        </div>
                        <div style={{ fontSize: 10.5, color: BRAND.textMuted }}>{item.sub}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Notification Bell inside Deep Blue Pill for Contrast */}
            <div
              style={{
                background: BRAND.deepBlue,
                borderRadius: 8,
                padding: '2px 4px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <NotificationBell
                userProfile={profile}
                effectiveRole={effectiveRole}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onNavigateToProject={(projectId) => {
                  setFocusProjectId(projectId)
                  setActiveTab('projects')
                }}
                onUnreadCountChange={(counts) => setNotifCounts(counts)}
              />
            </div>

            {/* Compact Account Menu (Role Switcher + Scope + Sign Out) */}
            <div ref={accountMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowAccountMenu((v) => !v)
                  setShowQuickCreate(false)
                }}
                style={{
                  padding: '4px 10px 4px 5px',
                  background: BRAND.canvas,
                  border: `1px solid ${BRAND.border}`,
                  borderRadius: 999,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  color: BRAND.deepBlue,
                }}
              >
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: '50%',
                    background: BRAND.deepBlue,
                    color: BRAND.white,
                    fontSize: 10.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: BRAND.fontHeading,
                  }}
                >
                  {initials || 'U'}
                </span>
                <span style={{ fontSize: 11.5, fontWeight: 700 }}>
                  {profile?.email?.split('@')[0]}
                </span>
                <span style={{ fontSize: 10, color: BRAND.textMuted }}>▾</span>
              </button>

              {showAccountMenu && (
                <div
                  className="crm-dropdown-menu"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 6px)',
                    width: 250,
                    background: BRAND.white,
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 12,
                    boxShadow: '0 16px 36px rgba(26, 45, 69, 0.16)',
                    padding: 12,
                    zIndex: 200,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 9 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: BRAND.deepBlue }}>
                      {displayName}
                    </div>
                    <div style={{ fontSize: 11, color: BRAND.textMuted }}>{profile?.email}</div>
                    <div style={{ fontSize: 10.5, color: BRAND.lightBlue, fontWeight: 700, marginTop: 3 }}>
                      Scope: {profile?.assigned_sbu || 'All SBUs'}
                    </div>
                  </div>

                  {isActualAdmin && (
                    <div>
                      <label
                        style={{
                          display: 'block',
                          fontSize: 10,
                          fontWeight: 700,
                          color: BRAND.textMuted,
                          textTransform: 'uppercase',
                          marginBottom: 4,
                        }}
                      >
                        Preview Role View
                      </label>
                      <select
                        value={previewRole || profile?.role || 'admin'}
                        onChange={(e) =>
                          setPreviewRole(e.target.value === profile?.role ? '' : e.target.value)
                        }
                        style={{
                          width: '100%',
                          padding: '7px 9px',
                          borderRadius: 7,
                          border: `1px solid ${BRAND.border}`,
                          background: BRAND.canvas,
                          color: BRAND.deepBlue,
                          fontSize: 11.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        <option value="admin">Executive Admin</option>
                        <option value="exec_mgmt">Senior Management</option>
                        <option value="smeal">SMEAL Team</option>
                        <option value="bd_manager">BD Manager</option>
                        <option value="tech_lead">Technical Lead</option>
                        <option value="sales_officer">Sales Officer</option>
                        <option value="read_only">Reporting Viewer</option>
                      </select>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleSignOut}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 7,
                      border: `1px solid ${BRAND.border}`,
                      background: BRAND.white,
                      color: BRAND.deepBlue,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* SMEAL LIVE ACTION BANNER (Shown Only When Pending Approvals Exist) */}
        {notifCounts.smealReview > 0 && activeRoleConfig.canApproveSmeal && activeTab !== 'projects' && (
          <div
            className="crm-page-enter"
            style={{
              background: BRAND.orangeTint,
              borderBottom: `1px solid ${BRAND.orangeBorder}`,
              padding: '8px 26px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.deepBlue }}>
              <span style={{ color: BRAND.orange }}>🛡️ SMEAL Approval Required:</span>{' '}
              {notifCounts.smealReview} signed agreement{notifCounts.smealReview === 1 ? '' : 's'} awaiting verification to unlock project delivery.
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              style={{
                padding: '4px 11px',
                borderRadius: 6,
                border: 'none',
                background: BRAND.orange,
                color: BRAND.white,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Open SMEAL Desk →
            </button>
          </div>
        )}

        {/* Generous Main Workspace Content */}
        <main style={{ padding: '22px 26px 40px 26px', width: '100%', maxWidth: 1400, margin: '0 auto' }}>
          <div key={activeTab} className="crm-page-enter">
            {activeTab === 'dashboard' && (
              <div key={`dash-${refreshVersion}-${selectedSbu}`}>
                <SummaryDashboard
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  selectedSbu={selectedSbu}
                  onSelectSbu={setSelectedSbu}
                />
              </div>
            )}

            {activeTab === 'proposals' && (
              <div>
                {selectedProposal ? (
                  <ProposalEditor
                    proposal={selectedProposal}
                    userProfile={profile}
                    effectiveRole={effectiveRole}
                    isSuperAdmin={isEffectiveSuperAdmin}
                    onRefresh={triggerRefresh}
                    onClose={() => setSelectedProposal(null)}
                  />
                ) : (
                  <ProposalList
                    userProfile={profile}
                    effectiveRole={effectiveRole}
                    isSuperAdmin={isEffectiveSuperAdmin}
                    refreshVersion={refreshVersion}
                    onRefresh={triggerRefresh}
                    onNavigateTab={(tab) => setActiveTab(tab)}
                    onSelectProposal={(p) => setSelectedProposal(p)}
                    onNewProposal={() => setShowNewProposalModal(true)}
                  />
                )}
              </div>
            )}

            {activeTab === 'projects' && (
              <ProjectTracker
                userProfile={profile}
                effectiveRole={effectiveRole}
                isSuperAdmin={isEffectiveSuperAdmin}
                focusProjectId={focusProjectId}
                onClearFocusProject={() => setFocusProjectId(null)}
                onRefresh={triggerRefresh}
              />
            )}

            {activeTab === 'leads' && (
              <div>
                {selectedLead ? (
                  <LeadEditor
                    lead={selectedLead}
                    userProfile={profile}
                    onClose={() => setSelectedLead(null)}
                  />
                ) : (
                  <LeadList
                    key={`leads-${refreshVersion}`}
                    userProfile={profile}
                    onSelectLead={(l) => setSelectedLead(l)}
                    onNewLead={() => setShowNewLeadModal(true)}
                  />
                )}
              </div>
            )}

            {activeTab === 'marketing' && (
              <DigitalMarketingLeads
                userProfile={profile}
                onRefresh={triggerRefresh}
              />
            )}

            {activeTab === 'clients' && (
              <ClientDirectory
                userProfile={profile}
                refreshVersion={refreshVersion}
                onRefresh={triggerRefresh}
                onNewClient={() => setShowNewClientModal(true)}
              />
            )}

            {activeTab === 'partners' && (
              <PartnerTracker
                userProfile={profile}
                effectiveRole={effectiveRole}
                isSuperAdmin={isEffectiveSuperAdmin}
                onRefresh={triggerRefresh}
              />
            )}

            {activeTab === 'queue' && (
              <FollowUpQueue key={`queue-${refreshVersion}`} userProfile={profile} />
            )}
          </div>
        </main>
      </div>

      {/* 3. PROTECTED FLOATING MODALS */}
      {showAiParserModal && (
        <div
          className="crm-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(26, 45, 69, 0.76)',
            backdropFilter: 'blur(4px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <div
            className="crm-modal-card"
            style={{
              background: BRAND.white,
              borderRadius: 14,
              borderTop: `4px solid ${BRAND.lightBlue}`,
              width: '100%',
              maxWidth: 960,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(26, 45, 69, 0.5)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>✨</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  AI TOR / RFP Tender Document Parser
                </h3>
                <span style={{ fontSize: 10, fontWeight: 700, background: BRAND.lightBlueTint, color: BRAND.lightBlue, padding: '2px 8px', borderRadius: 10 }}>
                  Gemini Multimodal Engine
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAiParserModal(false)}
                title="Close"
                style={{ background: BRAND.lightBlueTint, border: 'none', borderRadius: 6, width: 30, height: 30, fontSize: 18, color: BRAND.deepBlue, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <AiTenderParser
              userProfile={profile}
              onClose={() => {
                setShowAiParserModal(false)
                triggerRefresh()
              }}
            />
          </div>
        </div>
      )}

      {showNewProposalModal && (
        <div
          className="crm-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(26, 45, 69, 0.76)',
            backdropFilter: 'blur(4px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <div
            className="crm-modal-card"
            style={{
              background: BRAND.white,
              borderRadius: 14,
              borderTop: `4px solid ${BRAND.orange}`,
              width: '100%',
              maxWidth: 1080,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(26, 45, 69, 0.5)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>📑</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Register New Proposal Mandate
                </h3>
                <span style={{ fontSize: 10, fontWeight: 700, background: BRAND.orangeTint, color: BRAND.orangeDark, padding: '2px 8px', borderRadius: 10 }}>
                  Stage-Gate Verification
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProposalModal(false)}
                title="Close"
                style={{ background: BRAND.lightBlueTint, border: 'none', borderRadius: 6, width: 30, height: 30, fontSize: 18, color: BRAND.deepBlue, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <ProposalForm
              userProfile={profile}
              onClose={() => {
                setShowNewProposalModal(false)
                triggerRefresh()
              }}
            />
          </div>
        </div>
      )}

      {showNewLeadModal && (
        <div
          className="crm-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(26, 45, 69, 0.76)',
            backdropFilter: 'blur(4px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <div
            className="crm-modal-card"
            style={{
              background: BRAND.white,
              borderRadius: 14,
              borderTop: `4px solid ${BRAND.lightBlue}`,
              width: '100%',
              maxWidth: 780,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(26, 45, 69, 0.5)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🎯</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Capture Pre-Tender Lead
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewLeadModal(false)}
                title="Close"
                style={{ background: BRAND.lightBlueTint, border: 'none', borderRadius: 6, width: 30, height: 30, fontSize: 18, color: BRAND.deepBlue, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <LeadForm
              userProfile={profile}
              onSuccess={(msg) => {
                showToast(msg)
                triggerRefresh()
              }}
              onClose={() => {
                setShowNewLeadModal(false)
                triggerRefresh()
              }}
            />
          </div>
        </div>
      )}

      {showNewClientModal && (
        <div
          className="crm-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(26, 45, 69, 0.76)',
            backdropFilter: 'blur(4px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <div
            className="crm-modal-card"
            style={{
              background: BRAND.white,
              borderRadius: 14,
              borderTop: `4px solid ${BRAND.deepBlue}`,
              width: '100%',
              maxWidth: 780,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 25px 50px -12px rgba(26, 45, 69, 0.5)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 20 }}>🏢</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Register New Client / Procuring Entity
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewClientModal(false)}
                title="Close"
                style={{ background: BRAND.lightBlueTint, border: 'none', borderRadius: 6, width: 30, height: 30, fontSize: 18, color: BRAND.deepBlue, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <ClientForm
              userProfile={profile}
              onClose={() => {
                setShowNewClientModal(false)
                triggerRefresh()
              }}
            />
          </div>
        </div>
      )}

      <SpotlightTour isOpen={showTour} onClose={() => setShowTour(false)} />
      <UserGuideModal isOpen={showUserGuide} onClose={() => setShowUserGuide(false)} />
      <RoleManagerModal isOpen={showRoleManager} onClose={() => setShowRoleManager(false)} />

      {globalToast && (
        <div
          role="status"
          className="crm-toast-enter"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: BRAND.deepBlue,
            color: BRAND.white,
            borderLeft: `5px solid ${BRAND.orange}`,
            padding: '13px 18px',
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 700,
            boxShadow: '0 12px 30px rgba(26, 45, 69, 0.3)',
            zIndex: 1000000,
          }}
        >
          {globalToast}
        </div>
      )}

      <CrmAssistantChat />
    </div>
  )
}