/**
 * THE i-CAPITAL AFRICA INSTITUTE — DEALS & PROPOSALS WORKSPACE (ProposalList)
 * iCapGrid CRM • Calm 3-Color Executive Design (#253E5E, #4A7DBC, #F78019).
 * Features:
 * - 3-Tier Visual Hierarchy (Active Pipeline spotlight + Weighted Forecast + Attention pills)
 * - Auto-slimmed empty Kanban columns on desktop + Stage Picker Pills on mobile
 * - 4-Point Scannable Deal Cards (no email clutter, full-card click to open workspace)
 * - Single Search Bar + SBU Pills + Collapsible Filters Popover
 * - Preserves Board View, Executive Register, Lost Archive, and Admin Recovery Bin
 */

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from './supabase'
import { BRAND } from './brandTheme'
import { useLiquidIndicator, AnimatedNumber } from './motion'

const STAGES = [
  { id: 's1', label: '1. TOR & Go/No-Go', short: '1. TOR', prob: 20 },
  { id: 's2', label: '2. Proposal Drafting', short: '2. Drafting', prob: 40 },
  { id: 's3', label: '3. Submitted / Review', short: '3. Submitted', prob: 60 },
  { id: 's4', label: '4. Shortlisted / Defense', short: '4. Shortlisted', prob: 80 },
  { id: 's5', label: '5. Won / Signed', short: '5. Won', prob: 100 },
]

const SBU_CHIPS = ['ALL', 'INST', 'IIP', 'DAS', 'CBS']

function normalizeSbuCode(raw) {
  const s = String(raw || '').toLowerCase().trim()
  if (!s || s === 'all') return 'INST'
  if (s === 'iip' || s.includes('invest')) return 'IIP'
  if (s === 'das' || s.includes('digital') || s.includes('ai')) return 'DAS'
  if (s === 'cbs' || s.includes('cross')) return 'CBS'
  return 'INST'
}

function parseNumberSafe(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0
  if (val === null || val === undefined || typeof val === 'boolean') return 0
  const cleaned = String(val).replace(/[^0-9.-]/g, '')
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0
  const num = parseFloat(cleaned)
  return Number.isFinite(num) ? num : 0
}

function getNumericValue(row) {
  if (!row || typeof row !== 'object') return 0
  const keys = [
    'awarded_value',
    'won_value',
    'signed_value',
    'final_value',
    'contract_value',
    'deal_value',
    'proposal_value',
    'financial_value',
    'bid_value',
    'estimated_value',
    'value',
    'amount',
  ]
  for (const k of keys) {
    const n = parseNumberSafe(row[k])
    if (n > 0) return n
  }
  return 0
}

function formatEtb(amount) {
  const num = Number(amount) || 0
  return `ETB ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

function formatEtbCompact(amount) {
  const num = Number(amount) || 0
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`
  if (Math.abs(num) >= 1_000) return `ETB ${(num / 1_000).toFixed(0)}K`
  return `ETB ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

function getStageText(deal) {
  return [
    deal?.stage,
    deal?.pipeline_stage,
    deal?.status,
    deal?.proposal_status,
    deal?.outcome,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

function classifyOutcome(deal) {
  const s = getStageText(deal)
  if (s.includes('cancel') || s.includes('withdraw') || s.includes('no-go') || s.includes('no go')) {
    return 'cancelled'
  }
  if (s.includes('lost') || s.includes('reject') || s.includes('unsuccessful') || s.includes('declined')) {
    return 'lost'
  }
  if (s.includes('won') || s.includes('signed') || s.includes('awarded') || s.includes('contracted')) {
    return 'won'
  }
  return 'active'
}

function mapStageId(deal) {
  const outcome = classifyOutcome(deal)
  if (outcome === 'won') return 's5'
  const s = getStageText(deal)
  if (s.includes('shortlist') || s.includes('negotiat') || s.includes('defense') || s.includes('4.')) {
    return 's4'
  }
  if (s.includes('submit') || s.includes('review') || s.includes('evaluat') || s.includes('3.')) {
    return 's3'
  }
  if (s.includes('draft') || s.includes('prep') || s.includes('writing') || s.includes('2.')) {
    return 's2'
  }
  return 's1'
}

function daysUntil(dateStr) {
  if (!dateStr) return null
  const target = new Date(dateStr)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  target.setHours(0, 0, 0, 0)
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24))
}

function formatOwnerCompact(raw) {
  const str = String(raw || '').trim()
  if (!str) return { initials: 'BD', short: 'Unassigned' }
  const base = str.includes('@') ? str.split('@')[0] : str
  const cleaned = base.replace(/[._-]+/g, ' ').replace(/\d+/g, '').trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return { initials: 'BD', short: 'Officer' }
  const first = parts[0].charAt(0).toUpperCase() + parts[0].slice(1)
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : parts[0].slice(0, 2).toUpperCase()
  return { initials, short: first }
}

function getDealCode(deal) {
  return (
    deal.proposal_code ||
    deal.opportunity_code ||
    deal.lead_code ||
    deal.code ||
    `OPP-${String(deal.id || '').slice(0, 6).toUpperCase()}`
  )
}

function getClientName(deal) {
  return (
    deal.client_organization ||
    deal.organization ||
    deal.client_name ||
    deal.client ||
    'Institutional Client'
  )
}

function getMandateTitle(deal) {
  return deal.opportunity_title || deal.title || 'Untitled Mandate'
}

export default function ProposalList({
  userProfile,
  effectiveRole,
  isSuperAdmin,
  refreshVersion = 0,
  initialSbuFilter = 'ALL',
  onRefresh,
  onNavigateTab,
  onSelectProposal,
  onNewProposal,
}) {
  const [deals, setDeals] = useState([])
  const [deletedDeals, setDeletedDeals] = useState([])
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)

  // View & Interactive Controls
  const [viewMode, setViewMode] = useState('board') // 'board' | 'register' | 'archive' | 'bin'
  const [mobileStageId, setMobileStageId] = useState('s3')
  const [expandedEmptyStages, setExpandedEmptyStages] = useState({})

  // Compact Filter States
  const [searchQuery, setSearchQuery] = useState('')
  const [sbuFilter, setSbuFilter] = useState(initialSbuFilter || 'ALL')
  const [urgentOnly, setUrgentOnly] = useState(false)
  const [handoffOnly, setHandoffOnly] = useState(false)

  // Secondary Filters Popover
  const [showFiltersPopover, setShowFiltersPopover] = useState(false)
  const [ownerFilter, setOwnerFilter] = useState('ALL')
  const [initiatorFilter, setInitiatorFilter] = useState('ALL')
  const [goNoGoFilter, setGoNoGoFilter] = useState('ALL')
  const [sortBy, setSortBy] = useState('newest') // 'newest' | 'value_desc' | 'deadline_asc'
  const filtersRef = useRef(null)

  const [restoringId, setRestoringId] = useState(null)

  const activeRole = effectiveRole || userProfile?.role || 'read_only'
  const hasSuperAdmin =
    typeof isSuperAdmin === 'boolean' ? isSuperAdmin : activeRole === 'admin'

  const viewMotion = useLiquidIndicator(viewMode, [hasSuperAdmin, loading], { radius: 7 })

  useEffect(() => {
    setSbuFilter(initialSbuFilter || 'ALL')
  }, [initialSbuFilter])

  useEffect(() => {
    function handleOutside(e) {
      if (filtersRef.current && !filtersRef.current.contains(e.target)) {
        setShowFiltersPopover(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  useEffect(() => {
    loadPipelineData()
  }, [refreshVersion])

  async function loadPipelineData() {
    setLoading(true)
    const [oppRes, propRes, projRes] = await Promise.allSettled([
      supabase.from('opportunities').select('*').order('created_at', { ascending: false }),
      supabase.from('proposals').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('id, source_opportunity_id, source_proposal_id'),
    ])

    const opps =
      oppRes.status === 'fulfilled' && Array.isArray(oppRes.value?.data)
        ? oppRes.value.data.map((r) => ({ ...r, _sourceTable: 'opportunities' }))
        : []
    const props =
      propRes.status === 'fulfilled' && Array.isArray(propRes.value?.data)
        ? propRes.value.data.map((r) => ({ ...r, _sourceTable: 'proposals' }))
        : []
    const loadedProjects =
      projRes.status === 'fulfilled' && Array.isArray(projRes.value?.data)
        ? projRes.value.data
        : []

    setProjects(loadedProjects)

    const allCombined = [...props, ...opps]
    const softDeleted = allCombined.filter((r) => Boolean(r.is_deleted))
    const activeRows = allCombined.filter((r) => !r.is_deleted)

    // Deduplicate across proposals & opportunities while keeping highest value & latest outcome
    const byKey = new Map()
    const standalone = []

    const rankOutcome = (cat) => {
      if (cat === 'won') return 4
      if (cat === 'lost') return 3
      if (cat === 'cancelled') return 2
      return 1
    }

    for (const item of activeRows) {
      const key = `${getClientName(item).toLowerCase().trim()}::${getMandateTitle(item).toLowerCase().trim()}`
      if (key === '::') {
        standalone.push(item)
        continue
      }
      if (!byKey.has(key)) {
        byKey.set(key, item)
      } else {
        const existing = byKey.get(key)
        const existingVal = getNumericValue(existing)
        const nextVal = getNumericValue(item)
        const keepNextStatus = rankOutcome(classifyOutcome(item)) > rankOutcome(classifyOutcome(existing))
        byKey.set(key, {
          ...existing,
          ...(nextVal > existingVal ? item : {}),
          stage: keepNextStatus ? item.stage : existing.stage,
          status: keepNextStatus ? item.status : existing.status,
          deal_value: Math.max(existingVal, nextVal) || existing.deal_value || item.deal_value,
        })
      }
    }

    setDeals([...Array.from(byKey.values()), ...standalone])
    setDeletedDeals(softDeleted)
    setLoading(false)
  }

  const linkedProjectKeys = useMemo(() => {
    const oppIds = new Set(projects.map((p) => String(p.source_opportunity_id || '')).filter(Boolean))
    const propIds = new Set(projects.map((p) => String(p.source_proposal_id || '')).filter(Boolean))
    return { oppIds, propIds }
  }, [projects])

  function isAwaitingHandoff(deal) {
    if (classifyOutcome(deal) !== 'won') return false
    if (deal._sourceTable === 'opportunities' && linkedProjectKeys.oppIds.has(String(deal.id))) return false
    if (deal._sourceTable === 'proposals' && linkedProjectKeys.propIds.has(String(deal.id))) return false
    return true
  }

  // Dropdown options derived dynamically from live data
  const filterChoices = useMemo(() => {
    const owners = new Set()
    const initiators = new Set()
    deals.forEach((d) => {
      const o = d.owner || d.proposal_owner || d.assigned_to || d.created_by
      const i = d.initiated_by || d.created_by
      if (o) owners.add(String(o).trim())
      if (i) initiators.add(String(i).trim())
    })
    return {
      owners: Array.from(owners).sort(),
      initiators: Array.from(initiators).sort(),
    }
  }, [deals])

  // Split Active/Won deals vs Lost/Cancelled archive
  const { activeAndWonDeals, archivedDeals } = useMemo(() => {
    const activeWon = []
    const archive = []
    for (const d of deals) {
      const cat = classifyOutcome(d)
      if (cat === 'lost' || cat === 'cancelled') archive.push(d)
      else activeWon.push(d)
    }
    return { activeAndWonDeals: activeWon, archivedDeals: archive }
  }, [deals])

  // Top Summary Metrics
  const summary = useMemo(() => {
    let activePipeline = 0
    let weightedForecast = 0
    let urgentCount = 0
    let handoffCount = 0
    let activeCount = 0

    for (const d of activeAndWonDeals) {
      if (sbuFilter !== 'ALL' && normalizeSbuCode(d.sbu) !== sbuFilter) continue
      const val = getNumericValue(d)
      const stageId = mapStageId(d)
      const stageMeta = STAGES.find((s) => s.id === stageId) || STAGES[0]
      const prob = Number(d.probability) > 0 ? Number(d.probability) : stageMeta.prob

      if (stageId === 's5') {
        weightedForecast += val
        if (isAwaitingHandoff(d)) handoffCount += 1
      } else {
        activePipeline += val
        activeCount += 1
        weightedForecast += val * (Math.min(prob, 100) / 100)
        const dl = daysUntil(d.submission_deadline || d.deadline)
        if (dl !== null && dl <= 7) urgentCount += 1
      }
    }

    return { activePipeline, weightedForecast, urgentCount, handoffCount, activeCount }
  }, [activeAndWonDeals, sbuFilter, linkedProjectKeys])

  // Filtered + Sorted list for current view
  const filteredDeals = useMemo(() => {
    const source =
      viewMode === 'archive'
        ? archivedDeals
        : viewMode === 'bin'
        ? deletedDeals
        : activeAndWonDeals

    const q = searchQuery.trim().toLowerCase()

    const list = source.filter((d) => {
      if (sbuFilter !== 'ALL' && normalizeSbuCode(d.sbu) !== sbuFilter) return false

      if (urgentOnly) {
        const stageId = mapStageId(d)
        const dl = daysUntil(d.submission_deadline || d.deadline)
        if (stageId === 's5' || dl === null || dl > 7) return false
      }

      if (handoffOnly && !isAwaitingHandoff(d)) return false

      if (ownerFilter !== 'ALL') {
        const o = String(d.owner || d.proposal_owner || d.assigned_to || d.created_by || '').trim()
        if (o !== ownerFilter) return false
      }

      if (initiatorFilter !== 'ALL') {
        const i = String(d.initiated_by || d.created_by || '').trim()
        if (i !== initiatorFilter) return false
      }

      if (goNoGoFilter !== 'ALL') {
        const g = String(d.go_no_go || d.go_nogo_status || 'Pending').toLowerCase()
        if (!g.includes(goNoGoFilter.toLowerCase())) return false
      }

      if (q) {
        const hay = `${getClientName(d)} ${getMandateTitle(d)} ${getDealCode(d)} ${d.owner || ''} ${d.sbu || ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sortBy === 'value_desc') return getNumericValue(b) - getNumericValue(a)
      if (sortBy === 'deadline_asc') {
        const da = daysUntil(a.submission_deadline || a.deadline) ?? 99999
        const db = daysUntil(b.submission_deadline || b.deadline) ?? 99999
        return da - db
      }
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
    })
  }, [
    viewMode,
    activeAndWonDeals,
    archivedDeals,
    deletedDeals,
    sbuFilter,
    urgentOnly,
    handoffOnly,
    ownerFilter,
    initiatorFilter,
    goNoGoFilter,
    searchQuery,
    sortBy,
    linkedProjectKeys,
  ])

  // Stage buckets for Kanban Board & Mobile Stage Picker
  const stageColumns = useMemo(() => {
    return STAGES.map((st) => {
      const items = filteredDeals.filter((d) => mapStageId(d) === st.id)
      const total = items.reduce((s, d) => s + getNumericValue(d), 0)
      return { ...st, items, total }
    })
  }, [filteredDeals])

  // Automatically pick a non-empty stage on mobile if current selection is empty
  useEffect(() => {
    const cur = stageColumns.find((c) => c.id === mobileStageId)
    if (cur && cur.items.length === 0) {
      const firstPopulated = stageColumns.find((c) => c.items.length > 0)
      if (firstPopulated) setMobileStageId(firstPopulated.id)
    }
  }, [stageColumns, mobileStageId])

  const activeSecondaryFiltersCount =
    (ownerFilter !== 'ALL' ? 1 : 0) +
    (initiatorFilter !== 'ALL' ? 1 : 0) +
    (goNoGoFilter !== 'ALL' ? 1 : 0) +
    (sortBy !== 'newest' ? 1 : 0)

  function clearAllFilters() {
    setSearchQuery('')
    setSbuFilter('ALL')
    setUrgentOnly(false)
    setHandoffOnly(false)
    setOwnerFilter('ALL')
    setInitiatorFilter('ALL')
    setGoNoGoFilter('ALL')
    setSortBy('newest')
  }

  async function handleRestoreDeleted(deal) {
    setRestoringId(deal.id)
    await supabase
      .from(deal._sourceTable || 'opportunities')
      .update({ is_deleted: false })
      .eq('id', deal.id)
    setRestoringId(null)
    await loadPipelineData()
    onRefresh?.()
  }

  // Clean 4-Point Scannable Deal Card
  function renderDealCard(deal, isWonColumn = false) {
    const val = getNumericValue(deal)
    const sbuCode = normalizeSbuCode(deal.sbu)
    const dl = daysUntil(deal.submission_deadline || deal.deadline)
    const showDeadline = !isWonColumn && dl !== null && dl <= 7
    const isOverdue = dl !== null && dl < 0
    const ownerInfo = formatOwnerCompact(deal.owner || deal.proposal_owner || deal.created_by)
    const needsHandoff = isWonColumn && isAwaitingHandoff(deal)

    return (
      <div
        key={`${deal._sourceTable}-${deal.id}`}
        role="button"
        tabIndex={0}
        className="crm-hover-card"
        onClick={() => onSelectProposal?.(deal)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onSelectProposal?.(deal)
          }
        }}
        style={{
          background: BRAND.white,
          border: `1px solid ${BRAND.border}`,
          borderRadius: 11,
          padding: '13px 14px',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        {/* Point 1: SBU + Code + Optional Urgency Badge */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                background: BRAND.lightBlueTint,
                color: BRAND.deepBlue,
                border: `1px solid ${BRAND.lightBlueBorder}`,
                padding: '1px 6px',
                borderRadius: 5,
                flexShrink: 0,
              }}
            >
              {sbuCode}
            </span>
            <span
              style={{
                fontSize: 10,
                color: BRAND.textMuted,
                fontWeight: 600,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {getDealCode(deal)}
            </span>
          </div>

          {showDeadline && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                fontSize: 9.5,
                fontWeight: 700,
                color: isOverdue ? BRAND.orangeDark : BRAND.deepBlue,
                background: BRAND.orangeTint,
                border: `1px solid ${BRAND.orangeBorder}`,
                padding: '1px 7px',
                borderRadius: 999,
                flexShrink: 0,
              }}
            >
              <span style={{ width: 5, height: 5, borderRadius: '50%', background: BRAND.orange }} />
              {isOverdue ? `${Math.abs(dl)}d late` : dl === 0 ? 'Today' : `${dl}d left`}
            </span>
          )}
        </div>

        {/* Point 2: Client Name & 2-Line Mandate Title */}
        <div>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: BRAND.deepBlue,
              lineHeight: 1.3,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {getClientName(deal)}
          </div>
          <div
            style={{
              fontSize: 11.5,
              color: BRAND.textMuted,
              marginTop: 2,
              lineHeight: 1.38,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {getMandateTitle(deal)}
          </div>
        </div>

        {/* Point 3: ETB Value + Compact Owner Initials */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingTop: 8,
            borderTop: `1px solid ${BRAND.surfaceSubtle}`,
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 600,
              color: val > 0 ? BRAND.deepBlue : BRAND.textMuted,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {val > 0 ? formatEtbCompact(val) : 'ETB 0'}
          </span>

          <span
            title={deal.owner || deal.created_by || 'Owner'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 10.5,
              color: BRAND.textMuted,
              fontWeight: 600,
            }}
          >
            <span
              style={{
                width: 20,
                height: 20,
                borderRadius: '50%',
                background: BRAND.canvas,
                border: `1px solid ${BRAND.border}`,
                color: BRAND.deepBlue,
                fontSize: 9,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {ownerInfo.initials}
            </span>
            <span>{ownerInfo.short}</span>
          </span>
        </div>

        {/* Point 4 (Won Only): Calm Outlined Handoff CTA */}
        {needsHandoff && (
          <button
            type="button"
            className="crm-btn-secondary"
            onClick={(e) => {
              e.stopPropagation()
              onNavigateTab?.('projects')
            }}
            style={{
              width: '100%',
              marginTop: 2,
              padding: '6px 10px',
              borderRadius: 7,
              border: `1px solid ${BRAND.lightBlueBorder}`,
              background: BRAND.lightBlueTint,
              color: BRAND.deepBlue,
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Hand Off to Delivery →
          </button>
        )}
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* ====================================================================
          1. CALM 2-CARD KPI HIERARCHY + CLICKABLE ATTENTION PILLS
      ==================================================================== */}
      <section className="icap-proposal-kpi-grid crm-stagger-grid">
        {/* 1st Glance Spotlight Card */}
        <div
          className="crm-hover-card"
          style={{
            background: BRAND.lightBlueTint,
            border: `1.5px solid ${BRAND.lightBlueBorder}`,
            borderRadius: 14,
            padding: '16px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.deepBlue, letterSpacing: '0.55px', textTransform: 'uppercase' }}>
              Active Pipeline Value (Stages 1–4)
            </div>
            <div
              style={{
                fontSize: 30,
                fontWeight: 700,
                color: BRAND.deepBlue,
                marginTop: 6,
                fontFamily: BRAND.fontHeading,
                lineHeight: 1.1,
              }}
            >
              <AnimatedNumber value={summary.activePipeline} format={formatEtb} />
            </div>
            <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
              <strong style={{ color: BRAND.deepBlue }}>{summary.activeCount}</strong> open proposals across {sbuFilter === 'ALL' ? 'all 4 SBUs' : sbuFilter}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNewProposal?.()}
            style={{
              padding: '9px 15px',
              borderRadius: 8,
              border: 'none',
              background: BRAND.deepBlue,
              color: BRAND.white,
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            + New Proposal
          </button>
        </div>

        {/* 2nd Glance Card: Weighted Revenue Forecast */}
        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 14,
            padding: '16px 20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.55px', textTransform: 'uppercase' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.lightBlue }} />
            Weighted Revenue Forecast
          </div>
          <div
            style={{
              fontSize: 23,
              fontWeight: 500,
              color: BRAND.deepBlue,
              marginTop: 8,
              fontFamily: BRAND.fontBody,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <AnimatedNumber value={summary.weightedForecast} format={formatEtb} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
            Probability-weighted open bids + Signed Wins
          </div>
        </div>
      </section>

      {/* Quiet Attention Pills Strip (Toggle Urgent / Handoff Directly) */}
      {(summary.urgentCount > 0 || summary.handoffCount > 0) && (
        <div
          style={{
            background: BRAND.white,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 11,
            padding: '8px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Quick Focus
            </span>

            {summary.urgentCount > 0 && (
              <button
                type="button"
                className="crm-alert-pill"
                onClick={() => {
                  setUrgentOnly((v) => !v)
                  setHandoffOnly(false)
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background: urgentOnly ? BRAND.deepBlue : BRAND.canvas,
                  border: `1px solid ${urgentOnly ? BRAND.deepBlue : BRAND.border}`,
                  color: urgentOnly ? BRAND.white : BRAND.deepBlue,
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.orange }} />
                <strong>{summary.urgentCount}</strong>
                <span>Deadlines ≤7d / Overdue</span>
              </button>
            )}

            {summary.handoffCount > 0 && (
              <button
                type="button"
                className="crm-alert-pill"
                onClick={() => {
                  setHandoffOnly((v) => !v)
                  setUrgentOnly(false)
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background: handoffOnly ? BRAND.deepBlue : BRAND.canvas,
                  border: `1px solid ${handoffOnly ? BRAND.deepBlue : BRAND.border}`,
                  color: handoffOnly ? BRAND.white : BRAND.deepBlue,
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.lightBlue }} />
                <strong>{summary.handoffCount}</strong>
                <span>Won Awaiting Handoff</span>
              </button>
            )}
          </div>

          {(urgentOnly || handoffOnly) && (
            <button
              type="button"
              onClick={() => {
                setUrgentOnly(false)
                setHandoffOnly(false)
              }}
              style={{
                background: 'none',
                border: 'none',
                color: BRAND.lightBlue,
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Show All Deals ✕
            </button>
          )}
        </div>
      )}

      {/* ====================================================================
          2. STREAMLINED VIEW TABS + 1-BAR SEARCH & FILTERS POPOVER
      ==================================================================== */}
      <section
        style={{
          background: BRAND.white,
          border: `1px solid ${BRAND.border}`,
          borderRadius: 12,
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Row 1: View Mode Segmented Switcher + Record Counter */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div
            ref={viewMotion.containerRef}
            style={{
              position: 'relative',
              display: 'inline-flex',
              flexWrap: 'wrap',
              background: BRAND.surfaceSubtle,
              border: `1px solid ${BRAND.border}`,
              borderRadius: 9,
              padding: 3,
              gap: 2,
            }}
          >
            <div
              ref={viewMotion.indicatorRef}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                background: BRAND.white,
                boxShadow: '0 1px 3px rgba(37, 62, 94, 0.09)',
                pointerEvents: 'none',
                zIndex: 0,
                willChange: 'clip-path',
              }}
            />
            {[
              { id: 'board', label: 'Board View' },
              { id: 'register', label: 'Executive Register' },
              { id: 'archive', label: `Lost Archive (${archivedDeals.length})` },
              ...(hasSuperAdmin ? [{ id: 'bin', label: `Recovery Bin (${deletedDeals.length})` }] : []),
            ].map((tab) => {
              const active = viewMode === tab.id
              return (
                <button
                  key={tab.id}
                  ref={viewMotion.registerItem(tab.id)}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    padding: '6px 12px',
                    borderRadius: 7,
                    border: 'none',
                    background: 'transparent',
                    color: active ? BRAND.deepBlue : BRAND.textMuted,
                    fontSize: 11.5,
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          <span style={{ fontSize: 11.5, color: BRAND.textMuted, fontWeight: 600 }}>
            Showing <strong style={{ color: BRAND.deepBlue }}>{filteredDeals.length}</strong> records
          </span>
        </div>

        {/* Row 2: Search + Quick SBU Pills + Single Filters Popover */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search client, mandate title, code..."
            style={{
              flex: '1 1 220px',
              maxWidth: 360,
              padding: '7px 12px',
              borderRadius: 8,
              border: `1px solid ${BRAND.border}`,
              fontSize: 12,
              color: BRAND.deepBlue,
              background: BRAND.canvas,
            }}
          />

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {/* Quick SBU Chips */}
            <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
              {SBU_CHIPS.map((code) => {
                const active = sbuFilter === code
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSbuFilter(code)}
                    style={{
                      padding: '5px 9px',
                      borderRadius: 7,
                      border: `1px solid ${active ? BRAND.deepBlue : BRAND.border}`,
                      background: active ? BRAND.deepBlue : BRAND.white,
                      color: active ? BRAND.white : BRAND.textMuted,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {code === 'ALL' ? 'All SBUs' : code}
                  </button>
                )
              })}
            </div>

            {/* Secondary Filters Popover */}
            <div ref={filtersRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="crm-btn-secondary"
                onClick={() => setShowFiltersPopover((v) => !v)}
                style={{
                  padding: '6px 11px',
                  borderRadius: 8,
                  border: `1px solid ${activeSecondaryFiltersCount > 0 ? BRAND.lightBlue : BRAND.border}`,
                  background: activeSecondaryFiltersCount > 0 ? BRAND.lightBlueTint : BRAND.white,
                  color: BRAND.deepBlue,
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>Filters</span>
                {activeSecondaryFiltersCount > 0 && (
                  <span
                    style={{
                      background: BRAND.deepBlue,
                      color: BRAND.white,
                      fontSize: 9.5,
                      padding: '1px 5px',
                      borderRadius: 999,
                    }}
                  >
                    {activeSecondaryFiltersCount}
                  </span>
                )}
                <span style={{ fontSize: 10, color: BRAND.textMuted }}>▾</span>
              </button>

              {showFiltersPopover && (
                <div
                  className="crm-dropdown-menu"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 6px)',
                    width: 270,
                    background: BRAND.white,
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 12,
                    boxShadow: '0 14px 32px rgba(37, 62, 94, 0.14)',
                    padding: 14,
                    zIndex: 180,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: BRAND.textMuted, marginBottom: 4 }}>
                      OWNER
                    </label>
                    <select
                      value={ownerFilter}
                      onChange={(e) => setOwnerFilter(e.target.value)}
                      style={{ width: '100%', padding: '7px 9px', borderRadius: 7, border: `1px solid ${BRAND.border}`, fontSize: 12, color: BRAND.deepBlue }}
                    >
                      <option value="ALL">All Owners</option>
                      {filterChoices.owners.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: BRAND.textMuted, marginBottom: 4 }}>
                      INITIATED BY
                    </label>
                    <select
                      value={initiatorFilter}
                      onChange={(e) => setInitiatorFilter(e.target.value)}
                      style={{ width: '100%', padding: '7px 9px', borderRadius: 7, border: `1px solid ${BRAND.border}`, fontSize: 12, color: BRAND.deepBlue }}
                    >
                      <option value="ALL">All Initiators</option>
                      {filterChoices.initiators.map((i) => (
                        <option key={i} value={i}>
                          {i}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: BRAND.textMuted, marginBottom: 4 }}>
                      GO / NO-GO STATUS
                    </label>
                    <select
                      value={goNoGoFilter}
                      onChange={(e) => setGoNoGoFilter(e.target.value)}
                      style={{ width: '100%', padding: '7px 9px', borderRadius: 7, border: `1px solid ${BRAND.border}`, fontSize: 12, color: BRAND.deepBlue }}
                    >
                      <option value="ALL">All Go/No-Go</option>
                      <option value="go">Approved (Go)</option>
                      <option value="pending">Pending Review</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 10, fontWeight: 700, color: BRAND.textMuted, marginBottom: 4 }}>
                      SORT ORDER
                    </label>
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      style={{ width: '100%', padding: '7px 9px', borderRadius: 7, border: `1px solid ${BRAND.border}`, fontSize: 12, color: BRAND.deepBlue }}
                    >
                      <option value="newest">Newest First</option>
                      <option value="value_desc">Highest Value (ETB)</option>
                      <option value="deadline_asc">Soonest Deadline</option>
                    </select>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, borderTop: `1px solid ${BRAND.border}` }}>
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      style={{ background: 'none', border: 'none', color: BRAND.textMuted, fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Reset all
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFiltersPopover(false)}
                      style={{ padding: '5px 12px', borderRadius: 6, border: 'none', background: BRAND.deepBlue, color: BRAND.white, fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          3. MAIN CONTENT: BOARD VIEW / EXECUTIVE REGISTER / ARCHIVE / BIN
      ==================================================================== */}
      {loading ? (
        <div style={{ background: BRAND.white, border: `1px solid ${BRAND.border}`, borderRadius: 12, padding: 40, textAlign: 'center', color: BRAND.textMuted, fontSize: 13 }}>
          Loading Deals &amp; Proposals…
        </div>
      ) : viewMode === 'board' ? (
        <>
          {/* DESKTOP BOARD: Auto-Slimmed Empty Columns + Generous Active Columns */}
          <div className="icap-kanban-desktop">
            {stageColumns.map((col) => {
              const isEmpty = col.items.length === 0
              const isSlim = isEmpty && !expandedEmptyStages[col.id]
              const isWon = col.id === 's5'

              if (isSlim) {
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() =>
                      setExpandedEmptyStages((prev) => ({ ...prev, [col.id]: true }))
                    }
                    title={`Expand ${col.label} (0 proposals)`}
                    style={{
                      width: 58,
                      minHeight: 360,
                      flexShrink: 0,
                      background: BRAND.white,
                      border: `1px dashed ${BRAND.border}`,
                      borderRadius: 12,
                      padding: '14px 6px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 12,
                      cursor: 'pointer',
                      color: BRAND.textMuted,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        background: BRAND.canvas,
                        border: `1px solid ${BRAND.border}`,
                        padding: '2px 7px',
                        borderRadius: 999,
                        color: BRAND.textMuted,
                      }}
                    >
                      0
                    </span>
                    <span
                      style={{
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                        fontSize: 11,
                        fontWeight: 700,
                        letterSpacing: '0.3px',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {col.label}
                    </span>
                  </button>
                )
              }

              return (
                <div
                  key={col.id}
                  style={{
                    flex: '1 1 285px',
                    minWidth: 270,
                    background: BRAND.surfaceSubtle,
                    border: `1px solid ${BRAND.border}`,
                    borderTop: `3px solid ${isWon ? BRAND.orange : BRAND.lightBlue}`,
                    borderRadius: 12,
                    padding: '12px 10px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  {/* Column Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, padding: '0 4px' }}>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: BRAND.deepBlue }}>
                        {col.label}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: BRAND.textMuted, marginTop: 2 }}>
                        {formatEtbCompact(col.total)} • {col.prob}% prob
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          background: BRAND.white,
                          border: `1px solid ${BRAND.border}`,
                          color: BRAND.deepBlue,
                          padding: '2px 8px',
                          borderRadius: 999,
                        }}
                      >
                        {col.items.length}
                      </span>
                      {isEmpty && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEmptyStages((prev) => ({ ...prev, [col.id]: false }))
                          }
                          title="Collapse empty column"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: BRAND.textMuted,
                            cursor: 'pointer',
                            fontSize: 12,
                          }}
                        >
                          «
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Cards Stack */}
                  {col.items.length === 0 ? (
                    <div style={{ padding: '26px 12px', textAlign: 'center', fontSize: 11.5, color: BRAND.textMuted }}>
                      No proposals in this stage
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                      {col.items.map((deal) => renderDealCard(deal, isWon))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* MOBILE BOARD: Horizontal Stage Picker Pills + Clean Single-Column Cards */}
          <div className="icap-kanban-mobile">
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
              {stageColumns.map((col) => {
                const active = mobileStageId === col.id
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setMobileStageId(col.id)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: 999,
                      border: `1px solid ${active ? BRAND.deepBlue : BRAND.border}`,
                      background: active ? BRAND.deepBlue : BRAND.white,
                      color: active ? BRAND.white : BRAND.deepBlue,
                      fontSize: 11.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {col.short} ({col.items.length})
                  </button>
                )
              })}
            </div>

            {(() => {
              const activeCol = stageColumns.find((c) => c.id === mobileStageId) || stageColumns[0]
              if (!activeCol || activeCol.items.length === 0) {
                return (
                  <div style={{ background: BRAND.white, border: `1px solid ${BRAND.border}`, borderRadius: 12, padding: 28, textAlign: 'center', color: BRAND.textMuted, fontSize: 12 }}>
                    No proposals in {activeCol?.label || 'this stage'}.
                  </div>
                )
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 11.5, color: BRAND.textMuted, fontWeight: 600, paddingLeft: 2 }}>
                    {activeCol.label} — <strong style={{ color: BRAND.deepBlue }}>{formatEtb(activeCol.total)}</strong>
                  </div>
                  {activeCol.items.map((deal) => renderDealCard(deal, activeCol.id === 's5'))}
                </div>
              )
            })()}
          </div>
        </>
      ) : (
        /* EXECUTIVE REGISTER / LOST ARCHIVE / ADMIN RECOVERY BIN TABLE */
        <div style={{ background: BRAND.white, border: `1px solid ${BRAND.border}`, borderRadius: 12, overflowX: 'auto' }}>
          {filteredDeals.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: BRAND.textMuted, fontSize: 12.5 }}>
              No records match the current filters.
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, textAlign: 'left', minWidth: 720 }}>
              <thead>
                <tr style={{ background: BRAND.canvas, borderBottom: `1px solid ${BRAND.border}`, color: BRAND.textMuted, fontSize: 10.5, textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  <th style={{ padding: '11px 14px' }}>Code &amp; Client</th>
                  <th style={{ padding: '11px 14px' }}>Mandate Scope</th>
                  <th style={{ padding: '11px 14px' }}>SBU</th>
                  <th style={{ padding: '11px 14px' }}>Stage</th>
                  <th style={{ padding: '11px 14px', textAlign: 'right' }}>Value (ETB)</th>
                  <th style={{ padding: '11px 14px' }}>Owner</th>
                  <th style={{ padding: '11px 14px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredDeals.map((deal) => {
                  const stageMeta = STAGES.find((s) => s.id === mapStageId(deal)) || STAGES[0]
                  const owner = formatOwnerCompact(deal.owner || deal.proposal_owner || deal.created_by)
                  const isWon = stageMeta.id === 's5'
                  return (
                    <tr
                      key={`${deal._sourceTable}-${deal.id}`}
                      onClick={() => viewMode !== 'bin' && onSelectProposal?.(deal)}
                      style={{
                        borderBottom: `1px solid ${BRAND.border}`,
                        cursor: viewMode === 'bin' ? 'default' : 'pointer',
                      }}
                    >
                      <td style={{ padding: '11px 14px' }}>
                        <div style={{ fontSize: 10, color: BRAND.textMuted, fontWeight: 600 }}>
                          {getDealCode(deal)}
                        </div>
                        <div style={{ fontWeight: 700, color: BRAND.deepBlue, marginTop: 1 }}>
                          {getClientName(deal)}
                        </div>
                      </td>
                      <td style={{ padding: '11px 14px', color: BRAND.deepBlue, maxWidth: 280 }}>
                        {getMandateTitle(deal)}
                      </td>
                      <td style={{ padding: '11px 14px' }}>
                        <span style={{ fontSize: 10.5, fontWeight: 700, background: BRAND.lightBlueTint, color: BRAND.deepBlue, padding: '2px 7px', borderRadius: 5 }}>
                          {normalizeSbuCode(deal.sbu)}
                        </span>
                      </td>
                      <td style={{ padding: '11px 14px' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 11,
                            fontWeight: 600,
                            color: BRAND.deepBlue,
                          }}
                        >
                          <span
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: isWon ? BRAND.orange : BRAND.lightBlue,
                            }}
                          />
                          {viewMode === 'archive' ? deal.stage || deal.status || 'Lost' : stageMeta.short}
                        </span>
                      </td>
                      <td style={{ padding: '11px 14px', textAlign: 'right', fontWeight: 600, color: BRAND.deepBlue, fontVariantNumeric: 'tabular-nums' }}>
                        {formatEtb(getNumericValue(deal))}
                      </td>
                      <td style={{ padding: '11px 14px', color: BRAND.textMuted, fontSize: 12 }}>
                        {owner.short}
                      </td>
                      <td style={{ padding: '11px 14px', textAlign: 'right' }}>
                        {viewMode === 'bin' ? (
                          <button
                            type="button"
                            disabled={restoringId === deal.id}
                            onClick={() => handleRestoreDeleted(deal)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 6,
                              border: `1px solid ${BRAND.border}`,
                              background: BRAND.white,
                              color: BRAND.deepBlue,
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}
                          >
                            {restoringId === deal.id ? 'Restoring…' : 'Restore'}
                          </button>
                        ) : (
                          <span style={{ fontSize: 11.5, fontWeight: 700, color: BRAND.lightBlue }}>
                            Open →
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  )
}