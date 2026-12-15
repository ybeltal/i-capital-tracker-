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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [selectedSbu, setSelectedSbu] = useState('ALL')
  const [previewRole, setPreviewRole] = useState('')
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [globalToast, setGlobalToast] = useState('')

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
        setMobileMenuOpen(false)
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
    setMobileMenuOpen(false)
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

  function handleSelectTab(tabId) {
    setActiveTab(tabId)
    setMobileMenuOpen(false)
  }

  // Reusable sidebar body for both Desktop Sticky Sidebar and Mobile Slide-Out Drawer
  function renderSidebarContent(isMobileDrawer = false) {
    const collapsed = isMobileDrawer ? false : sidebarCollapsed

    return (
      <>
        <div>
          {/* Top Brand Block */}
          <div
            style={{
              padding: collapsed ? '14px 10px' : '14px 14px 12px 16px',
              borderBottom: `1px solid ${BRAND.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'space-between',
              gap: 8,
            }}
          >
            {!collapsed && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <img
                  src="/logo.png"
                  alt="The i-Capital Africa Institute"
                  onError={(e) => {
                    e.target.style.display = 'none'
                  }}
                  style={{ height: 22, width: 44, objectFit: 'contain', flexShrink: 0 }}
                />
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      letterSpacing: '0.2px',
                      color: BRAND.deepBlue,
                      fontFamily: BRAND.fontHeading,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    iCapGrid CRM
                  </div>
                  <div style={{ fontSize: 9.5, color: BRAND.textMuted }}>
                    icapitalafrica.org
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              className="crm-btn-secondary"
              onClick={() =>
                isMobileDrawer ? setMobileMenuOpen(false) : setSidebarCollapsed((c) => !c)
              }
              title={isMobileDrawer ? 'Close menu' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              style={{
                background: BRAND.canvas,
                border: `1px solid ${BRAND.border}`,
                borderRadius: 6,
                width: 28,
                height: 28,
                color: BRAND.textMuted,
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {isMobileDrawer ? '✕' : collapsed ? '☰' : '«'}
            </button>
          </div>

          {/* Quiet Role Indicator */}
          {!collapsed && (
            <div style={{ padding: '12px 16px 4px 16px' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  background: activeRoleConfig.badgeBg,
                  color: activeRoleConfig.badgeText,
                  border: activeRoleConfig.badgeBorder,
                  padding: '3px 9px',
                  borderRadius: 6,
                  letterSpacing: '0.35px',
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: activeRoleConfig.dotColor || BRAND.lightBlue,
                  }}
                />
                {activeRoleConfig.label}
              </span>
            </div>
          )}

          {/* Navigation List */}
          <nav
            ref={isMobileDrawer ? undefined : sidebarMotion.containerRef}
            style={{
              position: 'relative',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
            }}
          >
            {!isMobileDrawer && (
              <div
                ref={sidebarMotion.indicatorRef}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  background: `linear-gradient(90deg, ${BRAND.deepBlue} 0px, ${BRAND.deepBlue} 3px, ${BRAND.lightBlueTint} 3px, ${BRAND.lightBlueTint} 100%)`,
                  pointerEvents: 'none',
                  zIndex: 0,
                  willChange: 'clip-path',
                }}
              />
            )}

            {!collapsed && (
              <div
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: '0.8px',
                  color: BRAND.textMuted,
                  padding: '2px 10px 6px 10px',
                  textTransform: 'uppercase',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                Workspace
              </div>
            )}

            {TABS.map((tab) => {
              const isActive = activeTab === tab.id
              const showProjectsBadge = tab.id === 'projects' && notifCounts.total > 0

              return (
                <button
                  key={tab.id}
                  ref={isMobileDrawer ? undefined : sidebarMotion.registerItem(tab.id)}
                  type="button"
                  className="crm-nav-item"
                  title={collapsed ? tab.label : undefined}
                  onClick={() => handleSelectTab(tab.id)}
                  style={{
                    width: '100%',
                    padding: collapsed ? '10px 0' : '9px 10px 9px 12px',
                    border: 'none',
                    borderLeft:
                      isMobileDrawer && isActive
                        ? `3px solid ${BRAND.deepBlue}`
                        : '3px solid transparent',
                    borderRadius: 8,
                    background:
                      isMobileDrawer && isActive ? BRAND.lightBlueTint : 'transparent',
                    color: isActive ? BRAND.deepBlue : BRAND.textMuted,
                    fontWeight: isActive ? 700 : 600,
                    fontSize: 12.5,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'space-between',
                    gap: 10,
                    textAlign: 'left',
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span style={{ fontSize: 14, flexShrink: 0, opacity: isActive ? 1 : 0.78 }}>
                      {tab.icon}
                    </span>
                    {!collapsed && (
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
                        position: collapsed ? 'absolute' : 'static',
                        top: collapsed ? 4 : undefined,
                        right: collapsed ? 8 : undefined,
                      }}
                    >
                      {notifCounts.total}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Calm SBU Quick Filter */}
          {!collapsed && (
            <div
              style={{
                margin: '6px 12px 12px 12px',
                padding: '10px 11px',
                borderRadius: 10,
                background: BRAND.canvas,
                border: `1px solid ${BRAND.border}`,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontSize: 9.5,
                  fontWeight: 700,
                  letterSpacing: '0.7px',
                  color: BRAND.textMuted,
                  textTransform: 'uppercase',
                  marginBottom: 8,
                }}
              >
                <span>SBU Filter</span>
                {selectedSbu !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setSelectedSbu('ALL')}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: BRAND.lightBlue,
                      fontSize: 10,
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
                        if (activeTab !== 'dashboard' && activeTab !== 'proposals') {
                          setActiveTab('dashboard')
                        }
                        if (isMobileDrawer) setMobileMenuOpen(false)
                      }}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 6,
                        border: active
                          ? `1px solid ${BRAND.deepBlue}`
                          : `1px solid ${BRAND.border}`,
                        background: active ? BRAND.deepBlue : BRAND.white,
                        color: active ? BRAND.white : BRAND.textMuted,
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

        {/* Bottom Quiet Resources + Developer Credit */}
        <div
          style={{
            padding: collapsed ? '10px 8px' : '10px 10px 12px 10px',
            borderTop: `1px solid ${BRAND.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          }}
        >
          {!collapsed && (
            <div
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                letterSpacing: '0.75px',
                color: BRAND.textMuted,
                padding: '0 10px 4px 10px',
                textTransform: 'uppercase',
              }}
            >
              Resources
            </div>
          )}

          <button
            type="button"
            className="crm-sidebar-util"
            title="Take 60s Tour"
            onClick={() => {
              setMobileMenuOpen(false)
              setShowTour(true)
            }}
            style={{
              width: '100%',
              padding: collapsed ? '8px 0' : '7px 10px',
              backgroundColor: 'transparent',
              color: BRAND.textMuted,
              border: 'none',
              borderRadius: 7,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 11.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: 9,
            }}
          >
            <span>⚡</span>
            {!collapsed && <span>Take 60s Tour</span>}
          </button>

          <button
            type="button"
            className="crm-sidebar-util"
            title="User Manual & SOP"
            onClick={() => {
              setMobileMenuOpen(false)
              setShowUserGuide(true)
            }}
            style={{
              width: '100%',
              padding: collapsed ? '8px 0' : '7px 10px',
              backgroundColor: 'transparent',
              color: BRAND.textMuted,
              border: 'none',
              borderRadius: 7,
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: 11.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              gap: 9,
            }}
          >
            <span>📘</span>
            {!collapsed && <span>User Manual &amp; SOP</span>}
          </button>

          {isActualAdmin && (
            <button
              type="button"
              className="crm-sidebar-util"
              title="Manage Roles"
              onClick={() => {
                setMobileMenuOpen(false)
                setShowRoleManager(true)
              }}
              style={{
                width: '100%',
                padding: collapsed ? '8px 0' : '7px 10px',
                backgroundColor: 'transparent',
                color: BRAND.deepBlue,
                border: 'none',
                borderRadius: 7,
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: 11.5,
                display: 'flex',
                alignItems: 'center',
                justifyContent: collapsed ? 'center' : 'flex-start',
                gap: 9,
              }}
            >
              <span>🛡️</span>
              {!collapsed && <span>Manage Roles</span>}
            </button>
          )}

          {!collapsed && (
            <div
              style={{
                marginTop: 6,
                paddingTop: 8,
                borderTop: `1px solid ${BRAND.border}`,
                fontSize: 10,
                color: BRAND.textMuted,
                textAlign: 'center',
              }}
            >
              Developed by Ybeltal Semagn
            </div>
          )}
        </div>
      </>
    )
  }

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: BRAND.canvas,
          color: BRAND.deepBlue,
          fontFamily: BRAND.fontBody,
        }}
      >
        <div
          style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: BRAND.orange,
            marginBottom: 14,
          }}
        />
        <div style={{ fontSize: 18, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
          iCapGrid CRM
        </div>
        <div style={{ fontSize: 12, marginTop: 4, color: BRAND.textMuted }}>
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
          backgroundColor: BRAND.canvas,
          padding: 16,
          fontFamily: BRAND.fontBody,
        }}
      >
        <div
          className="crm-modal-card"
          style={{
            width: '100%',
            maxWidth: 940,
            background: BRAND.white,
            borderRadius: 16,
            overflow: 'hidden',
            display: 'flex',
            flexWrap: 'wrap',
            border: `1px solid ${BRAND.border}`,
            boxShadow: '0 20px 48px rgba(37, 62, 94, 0.10)',
          }}
        >
          {/* Left Column */}
          <div
            style={{
              flex: '1 1 410px',
              background: BRAND.deepBlue,
              color: BRAND.white,
              padding: '42px 38px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 28, flexWrap: 'wrap' }}>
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
                    style={{ height: 30, width: 60, objectFit: 'contain' }}
                  />
                  <span style={{ fontSize: 8.5, color: BRAND.deepBlue, fontWeight: 700, letterSpacing: '0.4px' }}>
                    ... transforming people ...
                  </span>
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: '0.5px',
                    background: 'rgba(255, 255, 255, 0.08)',
                    color: BRAND.lightBlueBorder,
                    padding: '4px 10px',
                    borderRadius: 999,
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.orange }} />
                  iCapGrid Gateway
                </span>
              </div>

              <h2 style={{ fontSize: 25, fontWeight: 700, lineHeight: 1.25, margin: '0 0 10px 0', fontFamily: BRAND.fontHeading }}>
                iCapGrid CRM
              </h2>
              <p style={{ fontSize: 13, color: '#CBD5E1', lineHeight: 1.6, margin: '0 0 28px 0' }}>
                Unified commercial pipeline, post-win project delivery governance, and consortium intelligence for The i-Capital Africa Institute.
              </p>

              <div className="crm-stagger-grid" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ background: 'rgba(255,255,255,0.08)', padding: 8, borderRadius: 8, fontSize: 15 }}>🏛️</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>4 Strategic Business Units</div>
                    <div style={{ fontSize: 11.5, color: '#CBD5E1' }}>INST • IIP • DAS • CBS</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ background: 'rgba(255,255,255,0.08)', padding: 8, borderRadius: 8, fontSize: 15 }}>✨</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>Multimodal TOR &amp; RFP Parser</div>
                    <div style={{ fontSize: 11.5, color: '#CBD5E1' }}>Automated PDF &amp; Word extraction into pipeline</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ background: 'rgba(255,255,255,0.08)', padding: 8, borderRadius: 8, fontSize: 15 }}>📈</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: BRAND.white, fontFamily: BRAND.fontHeading }}>SMEAL Governance &amp; Realization</div>
                    <div style={{ fontSize: 11.5, color: '#CBD5E1' }}>3× pipeline coverage and verified contract sign-off</div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 36, borderTop: '1px solid rgba(255, 255, 255, 0.14)', paddingTop: 18 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: BRAND.white,
                  fontWeight: 700,
                  fontSize: 11.5,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: BRAND.fontHeading,
                }}
              >
                YS
              </div>
              <div style={{ fontSize: 11, color: '#CBD5E1' }}>
                <div style={{ color: BRAND.white, fontWeight: 700 }}>Developed by Ybeltal Semagn</div>
                <div>The i-Capital Africa Institute • icapitalafrica.org</div>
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
            <h3 style={{ margin: '0 0 4px 0', fontSize: 23, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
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
                  border: `1px solid ${BRAND.orangeBorder}`,
                  color: BRAND.deepBlue,
                  padding: '10px 12px',
                  borderRadius: 8,
                  fontSize: 11.5,
                  fontWeight: 700,
                  marginBottom: 16,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.orange, flexShrink: 0 }} />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="crm-btn-secondary"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 8,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.white,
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
              <span style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted }}>OR SIGN IN WITH EMAIL</span>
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
                    borderRadius: 8,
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
                    borderRadius: 8,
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
                  borderRadius: 8,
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

  // Authenticated Platform — Responsive Light-Surface Executive Workspace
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
      {/* 1A. DESKTOP STICKY SIDEBAR */}
      <aside
        className="icap-sidebar-desktop"
        style={{
          width: sidebarCollapsed ? 72 : 246,
          flexShrink: 0,
          background: BRAND.white,
          color: BRAND.deepBlue,
          borderRight: `1px solid ${BRAND.border}`,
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
        {renderSidebarContent(false)}
      </aside>

      {/* 1B. MOBILE / TABLET SLIDE-OUT DRAWER */}
      {mobileMenuOpen && (
        <div
          className="icap-mobile-drawer-backdrop crm-modal-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(27, 47, 73, 0.45)',
            backdropFilter: 'blur(2px)',
            zIndex: 99990,
          }}
        >
          <aside
            className="crm-drawer-enter"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 268,
              maxWidth: '84vw',
              height: '100vh',
              background: BRAND.white,
              borderRight: `1px solid ${BRAND.border}`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              overflowY: 'auto',
              boxShadow: '12px 0 32px rgba(27, 47, 73, 0.18)',
            }}
          >
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* 2. RIGHT WORKSPACE COLUMN */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header
          className="icap-header-bar"
          style={{
            background: BRAND.white,
            color: BRAND.deepBlue,
            padding: '10px 28px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            borderBottom: `1px solid ${BRAND.border}`,
            position: 'sticky',
            top: 0,
            zIndex: 40,
          }}
        >
          {/* Left: Mobile Menu Button + Module Title + Greeting */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <button
              type="button"
              className="icap-mobile-menu-btn crm-btn-secondary"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.white,
                color: BRAND.deepBlue,
                fontSize: 16,
                fontWeight: 700,
                cursor: 'pointer',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              ☰
            </button>

            <div key={activeTab} className="crm-page-enter" style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                <span style={{ fontSize: 16 }}>{activeTabMeta.icon}</span>
                <span
                  style={{
                    fontSize: 16,
                    fontWeight: 700,
                    fontFamily: BRAND.fontHeading,
                    color: BRAND.deepBlue,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {activeTabMeta.label}
                </span>
              </div>

              <span
                className="icap-greeting-divider"
                style={{ height: 15, width: 1, background: BRAND.border, display: 'inline-block' }}
              />

              <span className="icap-greeting-text" style={{ fontSize: 12, color: BRAND.textMuted, fontWeight: 600 }}>
                Welcome back, <strong style={{ color: BRAND.deepBlue }}>{displayName}</strong>
              </span>
            </div>

            {previewRole && (
              <span
                className="icap-desktop-only"
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  background: BRAND.canvas,
                  color: BRAND.deepBlue,
                  border: `1px solid ${BRAND.border}`,
                  padding: '2px 8px',
                  borderRadius: 999,
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.orange }} />
                {activeRoleConfig.label}
              </span>
            )}
          </div>

          {/* Right: AI Parser + Quick Create + Notifications + Account */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="crm-btn-secondary icap-desktop-only"
              onClick={() => setShowAiParserModal(true)}
              style={{
                padding: '7px 12px',
                background: BRAND.white,
                color: BRAND.deepBlue,
                border: `1px solid ${BRAND.border}`,
                borderRadius: 8,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <span>✨</span>
              <span>AI Parser</span>
            </button>

            <div ref={quickCreateRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => {
                  setShowQuickCreate((v) => !v)
                  setShowAccountMenu(false)
                }}
                style={{
                  padding: '7px 12px',
                  background: BRAND.deepBlue,
                  color: BRAND.white,
                  border: 'none',
                  borderRadius: 8,
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  whiteSpace: 'nowrap',
                }}
              >
                <span>+ New</span>
                <span style={{ fontSize: 10, opacity: 0.85 }}>▾</span>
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
                    boxShadow: '0 12px 28px rgba(37, 62, 94, 0.12)',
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

            <div
              style={{
                background: BRAND.canvas,
                border: `1px solid ${BRAND.border}`,
                borderRadius: 8,
                padding: '1px 4px',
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

            <div ref={accountMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="crm-btn-secondary"
                onClick={() => {
                  setShowAccountMenu((v) => !v)
                  setShowQuickCreate(false)
                }}
                style={{
                  padding: '4px 9px 4px 5px',
                  background: BRAND.white,
                  border: `1px solid ${BRAND.border}`,
                  borderRadius: 999,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  cursor: 'pointer',
                  color: BRAND.deepBlue,
                }}
              >
                <span
                  style={{
                    width: 25,
                    height: 25,
                    borderRadius: '50%',
                    background: BRAND.lightBlueTint,
                    border: `1px solid ${BRAND.lightBlueBorder}`,
                    color: BRAND.deepBlue,
                    fontSize: 10,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: BRAND.fontHeading,
                  }}
                >
                  {initials || 'U'}
                </span>
                <span className="icap-desktop-only" style={{ fontSize: 11.5, fontWeight: 700 }}>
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
                    width: 248,
                    background: BRAND.white,
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 12,
                    boxShadow: '0 14px 32px rgba(37, 62, 94, 0.12)',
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
                    className="crm-btn-secondary"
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

        {/* Quiet SMEAL Action Strip */}
        {notifCounts.smealReview > 0 && activeRoleConfig.canApproveSmeal && activeTab !== 'projects' && (
          <div
            className="crm-page-enter"
            style={{
              background: BRAND.white,
              borderBottom: `1px solid ${BRAND.border}`,
              padding: '8px 28px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600, color: BRAND.deepBlue }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: BRAND.orange }} />
              <strong>SMEAL Approval Required:</strong>{' '}
              {notifCounts.smealReview} signed agreement{notifCounts.smealReview === 1 ? '' : 's'} awaiting verification.
            </div>
            <button
              type="button"
              className="crm-btn-secondary"
              onClick={() => setActiveTab('projects')}
              style={{
                padding: '4px 11px',
                borderRadius: 6,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.canvas,
                color: BRAND.deepBlue,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Open SMEAL Desk →
            </button>
          </div>
        )}

        {/* Main Workspace */}
        <main
          className="icap-main-content"
          style={{ padding: '24px 28px 44px 28px', width: '100%', maxWidth: 1380, margin: '0 auto' }}
        >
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
                    initialSbuFilter={selectedSbu}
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
            backgroundColor: 'rgba(27, 47, 73, 0.55)',
            backdropFilter: 'blur(3px)',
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
              border: `1px solid ${BRAND.border}`,
              width: '100%',
              maxWidth: 960,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 24px 48px rgba(27, 47, 73, 0.22)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 18 }}>✨</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  AI TOR / RFP Tender Document Parser
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAiParserModal(false)}
                title="Close"
                style={{ background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 6, width: 30, height: 30, fontSize: 16, color: BRAND.textMuted, cursor: 'pointer' }}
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
            backgroundColor: 'rgba(27, 47, 73, 0.55)',
            backdropFilter: 'blur(3px)',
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
              border: `1px solid ${BRAND.border}`,
              width: '100%',
              maxWidth: 820,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 24px 48px rgba(27, 47, 73, 0.22)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 18 }}>📑</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Register New Proposal Mandate
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewProposalModal(false)}
                title="Close"
                style={{ background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 6, width: 30, height: 30, fontSize: 16, color: BRAND.textMuted, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>
            <ProposalForm
              userProfile={profile}
              onSuccess={(msg) => {
                showToast(msg)
                triggerRefresh()
              }}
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
            backgroundColor: 'rgba(27, 47, 73, 0.55)',
            backdropFilter: 'blur(3px)',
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
              border: `1px solid ${BRAND.border}`,
              width: '100%',
              maxWidth: 780,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 24px 48px rgba(27, 47, 73, 0.22)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 18 }}>🎯</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Capture Pre-Tender Lead
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewLeadModal(false)}
                title="Close"
                style={{ background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 6, width: 30, height: 30, fontSize: 16, color: BRAND.textMuted, cursor: 'pointer' }}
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
            backgroundColor: 'rgba(27, 47, 73, 0.55)',
            backdropFilter: 'blur(3px)',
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
              border: `1px solid ${BRAND.border}`,
              width: '100%',
              maxWidth: 780,
              maxHeight: '92vh',
              overflowY: 'auto',
              boxShadow: '0 24px 48px rgba(27, 47, 73, 0.22)',
              padding: 24,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 18 }}>🏢</span>
                <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Register New Client / Procuring Entity
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewClientModal(false)}
                title="Close"
                style={{ background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 6, width: 30, height: 30, fontSize: 16, color: BRAND.textMuted, cursor: 'pointer' }}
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
            background: BRAND.white,
            color: BRAND.deepBlue,
            border: `1px solid ${BRAND.border}`,
            borderLeft: `4px solid ${BRAND.deepBlue}`,
            padding: '12px 16px',
            borderRadius: 10,
            fontSize: 12.5,
            fontWeight: 700,
            boxShadow: '0 12px 28px rgba(37, 62, 94, 0.14)',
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