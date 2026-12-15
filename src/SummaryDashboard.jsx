/**
 * THE i-CAPITAL AFRICA INSTITUTE — EXECUTIVE COMMAND CENTER (SummaryDashboard)
 * iCapGrid CRM • Calm Light-Surface Executive Design with 3-Tier Visual Hierarchy.
 * 1st Glance: Signed Won Realized (Spotlight Card, Josefin Sans 34px Bold)
 * 2nd Glance: Target & Forecast Cards (Century Gothic 24px Semi-Light)
 * 3rd Glance: Coverage & Supporting KPI Cards (Century Gothic 21px Medium)
 */

import React, { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from './supabase'
import { BRAND } from './brandTheme'
import { useLiquidIndicator, AnimatedNumber } from './motion'
import WinRateVelocityPanel from './components/WinRateVelocityPanel.jsx'

const DEFAULT_SBU_QUOTAS = {
  INST: 112595000,
  IIP: 62000000,
  DAS: 52000000,
  CBS: 30000000,
}

const SBU_META = [
  { code: 'INST', name: 'The i-Capital Institute' },
  { code: 'IIP', name: 'Investment Partners' },
  { code: 'DAS', name: 'Digital & AI Solutions' },
  { code: 'CBS', name: 'Cross Border Solutions' },
]

const PERIOD_OPTIONS = [
  { id: 'FY', label: 'Full Year', subtitle: 'Full Year (Jul 1 – Jun 30)', factor: 1 },
  { id: 'Q1', label: 'Q1', subtitle: 'Q1 (Jul – Sep)', factor: 0.25 },
  { id: 'Q2', label: 'Q2', subtitle: 'Q2 (Oct – Dec)', factor: 0.25 },
  { id: 'Q3', label: 'Q3', subtitle: 'Q3 (Jan – Mar)', factor: 0.25 },
  { id: 'Q4', label: 'Q4', subtitle: 'Q4 (Apr – Jun)', factor: 0.25 },
]

const STAGE_BUCKETS = [
  { key: 's1', label: '1. TOR / Go/No-Go', defaultProb: 20 },
  { key: 's2', label: '2. Proposal Drafting', defaultProb: 40 },
  { key: 's3', label: '3. Submitted / Review', defaultProb: 60 },
  { key: 's4', label: '4. Shortlisted / Negotiation', defaultProb: 80 },
  { key: 's5', label: '5. Signed Win', defaultProb: 100 },
]

const QUOTA_STORAGE_KEY = 'icapital_sbu_quotas_v1'

export function normalizeSbuCode(raw) {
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
  const str = String(val).trim()
  if (!str) return 0
  const cleaned = str.replace(/[^0-9.-]/g, '')
  if (!cleaned || cleaned === '-' || cleaned === '.') return 0
  const num = parseFloat(cleaned)
  return Number.isFinite(num) ? num : 0
}

function getNumericValue(row) {
  if (!row || typeof row !== 'object') return 0
  if (typeof row._resolvedValue === 'number' && row._resolvedValue > 0) {
    return row._resolvedValue
  }

  const priorityKeys = [
    'awarded_value',
    'awarded_value_etb',
    'won_value',
    'won_value_etb',
    'signed_value',
    'signed_value_etb',
    'final_value',
    'final_value_etb',
    'contract_value',
    'contract_value_etb',
    'deal_value',
    'deal_value_etb',
    'proposal_value',
    'proposal_value_etb',
    'financial_value',
    'financial_value_etb',
    'financial_offer',
    'financial_amount',
    'bid_value',
    'bid_amount',
    'estimated_value',
    'estimated_value_etb',
    'est_value',
    'est_value_etb',
    'value_etb',
    'amount_etb',
    'budget_etb',
    'budget',
    'total_value',
    'total_amount',
    'fee_amount',
    'proposed_fee',
    'value',
    'amount',
    'price',
  ]

  for (const key of priorityKeys) {
    if (Object.prototype.hasOwnProperty.call(row, key)) {
      const n = parseNumberSafe(row[key])
      if (n > 0) return n
    }
  }

  const includeRe = /(value|amount|budget|price|fee|offer|revenue|etb|birr|worth|contract)/i
  const excludeRe =
    /(id|pct|percent|prob|score|count|day|date|time|year|code|ref|name|title|status|stage|note|link|url|file|email|phone|type|source|currency|sbu|owner|lead|by|at)$/i

  for (const [key, val] of Object.entries(row)) {
    if (key.startsWith('_')) continue
    if (includeRe.test(key) && !excludeRe.test(key)) {
      const n = parseNumberSafe(val)
      if (n > 0) return n
    }
  }

  return 0
}

function getStageText(deal) {
  return [
    deal?.stage,
    deal?.pipeline_stage,
    deal?.current_stage,
    deal?.status,
    deal?.proposal_status,
    deal?.bid_status,
    deal?.outcome,
    deal?.result,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

function formatEtbShort(amount) {
  const num = Number(amount) || 0
  if (Math.abs(num) >= 1_000_000) return `ETB ${(num / 1_000_000).toFixed(2)}M`
  if (Math.abs(num) >= 1_000) return `ETB ${(num / 1_000).toFixed(0)}K`
  return `ETB ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

function formatEtbFull(amount) {
  const num = Number(amount) || 0
  return `ETB ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

function getDealCategory(deal) {
  const combined = getStageText(deal)
  if (
    combined.includes('cancel') ||
    combined.includes('withdraw') ||
    combined.includes('no-go') ||
    combined.includes('no go')
  ) {
    return 'cancelled'
  }
  if (
    combined.includes('lost') ||
    combined.includes('reject') ||
    combined.includes('unsuccessful') ||
    combined.includes('declined')
  ) {
    return 'lost'
  }
  if (
    combined.includes('won') ||
    combined.includes('signed') ||
    combined.includes('awarded') ||
    combined.includes('contracted')
  ) {
    return 'won'
  }
  return 'active'
}

function mapStageBucket(deal, category) {
  if (category === 'won') return 's5'
  const s = getStageText(deal)
  if (
    s.includes('shortlist') ||
    s.includes('negotiat') ||
    s.includes('final') ||
    s.includes('4.')
  ) {
    return 's4'
  }
  if (
    s.includes('submit') ||
    s.includes('review') ||
    s.includes('evaluat') ||
    s.includes('awaiting') ||
    s.includes('3.')
  ) {
    return 's3'
  }
  if (
    s.includes('draft') ||
    s.includes('prep') ||
    s.includes('writing') ||
    s.includes('in progress') ||
    s.includes('2.')
  ) {
    return 's2'
  }
  return 's1'
}

function matchesFiscalPeriod(dateStr, periodId) {
  if (periodId === 'FY') return true
  if (!dateStr) return true
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return true
  const m = d.getMonth()
  if (periodId === 'Q1') return m >= 6 && m <= 8
  if (periodId === 'Q2') return m >= 9 && m <= 11
  if (periodId === 'Q3') return m >= 0 && m <= 2
  if (periodId === 'Q4') return m >= 3 && m <= 5
  return true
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

function loadSavedQuotas() {
  try {
    const raw = localStorage.getItem(QUOTA_STORAGE_KEY)
    if (!raw) return DEFAULT_SBU_QUOTAS
    const parsed = JSON.parse(raw)
    return {
      INST: Number(parsed.INST) || DEFAULT_SBU_QUOTAS.INST,
      IIP: Number(parsed.IIP) || DEFAULT_SBU_QUOTAS.IIP,
      DAS: Number(parsed.DAS) || DEFAULT_SBU_QUOTAS.DAS,
      CBS: Number(parsed.CBS) || DEFAULT_SBU_QUOTAS.CBS,
    }
  } catch {
    return DEFAULT_SBU_QUOTAS
  }
}

export default function SummaryDashboard({
  onNavigateTab,
  selectedSbu = 'ALL',
  onSelectSbu,
}) {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [period, setPeriod] = useState('FY')
  const [chartMode, setChartMode] = useState('ETB') // 'ETB' | 'PCT'
  const [analyticsTab, setAnalyticsTab] = useState('overview') // 'overview' | 'velocity'

  const [showToolsMenu, setShowToolsMenu] = useState(false)
  const toolsMenuRef = useRef(null)

  const [opportunities, setOpportunities] = useState([])
  const [proposals, setProposals] = useState([])
  const [projects, setProjects] = useState([])
  const [leads, setLeads] = useState([])
  const [clients, setClients] = useState([])
  const [partners, setPartners] = useState([])
  const [followUps, setFollowUps] = useState([])

  const [sbuQuotas, setSbuQuotas] = useState(() => loadSavedQuotas())
  const [showQuotaModal, setShowQuotaModal] = useState(false)
  const [quotaDraft, setQuotaDraft] = useState(() => loadSavedQuotas())
  const [savingQuotas, setSavingQuotas] = useState(false)
  const [showBriefingModal, setShowBriefingModal] = useState(false)

  const periodMotion = useLiquidIndicator(period, [loading], { radius: 6 })
  const analyticsTabMotion = useLiquidIndicator(analyticsTab, [loading], { radius: 7 })
  const chartModeMotion = useLiquidIndicator(chartMode, [loading, analyticsTab], { radius: 6 })

  useEffect(() => {
    fetchAllCommandData(false)
  }, [])

  useEffect(() => {
    function handleOutside(e) {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target)) {
        setShowToolsMenu(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  async function fetchAllCommandData(isManual = false) {
    if (isManual) setRefreshing(true)
    else setLoading(true)

    const results = await Promise.allSettled([
      supabase.from('opportunities').select('*'),
      supabase.from('proposals').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('leads').select('*'),
      supabase.from('clients').select('*'),
      supabase.from('partners').select('*'),
      supabase.from('follow_up_logs').select('*'),
      supabase.from('sbu_targets').select('*'),
    ])

    const getRows = (idx) => {
      const r = results[idx]
      if (r.status === 'fulfilled' && Array.isArray(r.value?.data)) return r.value.data
      return []
    }

    setOpportunities(getRows(0))
    setProposals(getRows(1))
    setProjects(getRows(2))
    setLeads(getRows(3))
    setClients(getRows(4))
    setPartners(getRows(5))
    setFollowUps(getRows(6))

    const targetRows = getRows(7)
    if (targetRows.length > 0) {
      const nextQuotas = { ...loadSavedQuotas() }
      targetRows.forEach((row) => {
        const code = normalizeSbuCode(row.sbu || row.sbu_code || row.unit)
        const val = Number(row.annual_target || row.target_amount || row.quota || 0)
        if (val > 0) nextQuotas[code] = val
      })
      setSbuQuotas(nextQuotas)
      setQuotaDraft(nextQuotas)
    }

    setLoading(false)
    setRefreshing(false)
  }

  const unifiedDeals = useMemo(() => {
    const cleanOpp = opportunities
      .filter((o) => !o.is_deleted)
      .map((o) => ({ ...o, _src: 'opportunities', _resolvedValue: getNumericValue(o) }))
    const cleanProp = proposals
      .filter((p) => !p.is_deleted)
      .map((p) => ({ ...p, _src: 'proposals', _resolvedValue: getNumericValue(p) }))

    const byKey = new Map()
    const standalone = []

    const rankCat = (cat) => {
      if (cat === 'won') return 4
      if (cat === 'lost') return 3
      if (cat === 'cancelled') return 2
      return 1
    }

    for (const item of [...cleanProp, ...cleanOpp]) {
      const client = (
        item.client_organization ||
        item.organization ||
        item.client_name ||
        item.client ||
        ''
      )
        .toLowerCase()
        .trim()
      const title = (item.opportunity_title || item.title || '').toLowerCase().trim()
      const key = `${client}::${title}`

      if (key === '::') {
        standalone.push(item)
        continue
      }

      if (!byKey.has(key)) {
        byKey.set(key, item)
      } else {
        const existing = byKey.get(key)
        const existingVal = existing._resolvedValue || 0
        const nextVal = item._resolvedValue || 0
        const existingCat = getDealCategory(existing)
        const nextCat = getDealCategory(item)
        const keepNextStage = rankCat(nextCat) > rankCat(existingCat)

        byKey.set(key, {
          ...existing,
          ...(nextVal > existingVal ? item : {}),
          _resolvedValue: Math.max(existingVal, nextVal),
          stage: keepNextStage ? item.stage : existing.stage,
          status: keepNextStage ? item.status : existing.status,
          proposal_status: keepNextStage
            ? item.proposal_status || existing.proposal_status
            : existing.proposal_status || item.proposal_status,
        })
      }
    }

    return [...Array.from(byKey.values()), ...standalone]
  }, [opportunities, proposals])

  const periodMeta = useMemo(
    () => PERIOD_OPTIONS.find((p) => p.id === period) || PERIOD_OPTIONS[0],
    [period]
  )

  const activeSbuFilter =
    selectedSbu && selectedSbu !== 'ALL' ? normalizeSbuCode(selectedSbu) : 'ALL'

  const metrics = useMemo(() => {
    const scopedDeals = unifiedDeals.filter((d) => {
      const sbuOk = activeSbuFilter === 'ALL' || normalizeSbuCode(d.sbu) === activeSbuFilter
      const periodOk = matchesFiscalPeriod(
        d.submission_deadline || d.deadline || d.created_at || d.updated_at,
        period
      )
      return sbuOk && periodOk
    })

    const scopedProjects = projects.filter(
      (p) => activeSbuFilter === 'ALL' || normalizeSbuCode(p.sbu) === activeSbuFilter
    )
    const scopedLeads = leads.filter(
      (l) => !l.is_deleted && (activeSbuFilter === 'ALL' || normalizeSbuCode(l.sbu) === activeSbuFilter)
    )
    const scopedFollowUps = followUps.filter(
      (f) => activeSbuFilter === 'ALL' || normalizeSbuCode(f.sbu) === activeSbuFilter
    )

    const quotaSourceCodes =
      activeSbuFilter === 'ALL' ? SBU_META.map((s) => s.code) : [activeSbuFilter]

    const annualBaseline = quotaSourceCodes.reduce(
      (sum, code) => sum + (Number(sbuQuotas[code]) || 0),
      0
    )
    const periodTarget = annualBaseline * periodMeta.factor

    let wonValue = 0
    let wonCount = 0
    let activeValue = 0
    let activeCount = 0
    let lostCount = 0
    let cancelledCount = 0
    let weightedForecast = 0
    let urgentDeadlines = 0

    const funnelMap = STAGE_BUCKETS.reduce((acc, st) => {
      acc[st.key] = { ...st, count: 0, value: 0 }
      return acc
    }, {})

    const sbuMap = SBU_META.reduce((acc, s) => {
      acc[s.code] = {
        ...s,
        quota: (Number(sbuQuotas[s.code]) || 0) * periodMeta.factor,
        won: 0,
        pipeline: 0,
        deals: 0,
      }
      return acc
    }, {})

    const periodDealsAllSbus = unifiedDeals.filter((d) =>
      matchesFiscalPeriod(
        d.submission_deadline || d.deadline || d.created_at || d.updated_at,
        period
      )
    )

    for (const deal of periodDealsAllSbus) {
      const val = getNumericValue(deal)
      const cat = getDealCategory(deal)
      const sbuCode = normalizeSbuCode(deal.sbu)
      if (cat === 'won') {
        sbuMap[sbuCode].won += val
        sbuMap[sbuCode].deals += 1
      } else if (cat === 'active') {
        sbuMap[sbuCode].pipeline += val
        sbuMap[sbuCode].deals += 1
      }
    }

    for (const deal of scopedDeals) {
      const val = getNumericValue(deal)
      const cat = getDealCategory(deal)
      const bucketKey = mapStageBucket(deal, cat)
      const defaultProb = funnelMap[bucketKey]?.defaultProb || 30
      const prob = Number(deal.probability) > 0 ? Number(deal.probability) : defaultProb

      if (cat === 'won') {
        wonValue += val
        wonCount += 1
        weightedForecast += val
        funnelMap.s5.count += 1
        funnelMap.s5.value += val
      } else if (cat === 'lost') {
        lostCount += 1
      } else if (cat === 'cancelled') {
        cancelledCount += 1
      } else {
        activeValue += val
        activeCount += 1
        weightedForecast += val * (Math.min(prob, 100) / 100)
        funnelMap[bucketKey].count += 1
        funnelMap[bucketKey].value += val

        const dlDays = daysUntil(deal.submission_deadline || deal.deadline)
        if (dlDays !== null && dlDays <= 7) {
          urgentDeadlines += 1
        }
      }
    }

    const totalDecided = wonCount + lostCount
    const trueWinRate = totalDecided > 0 ? Math.round((wonCount / totalDecided) * 100) : 0
    const realizedPct = periodTarget > 0 ? (wonValue / periodTarget) * 100 : 0
    const weightedPct = periodTarget > 0 ? (weightedForecast / periodTarget) * 100 : 0
    const remainingTarget = Math.max(periodTarget - wonValue, 1)
    const coverageRatio = activeValue / remainingTarget

    const pendingSmeal = scopedProjects.filter((p) => p.smeal_approval_status !== 'Approved').length
    const activeProjects = scopedProjects.filter(
      (p) => p.delivery_stage !== '6. Closed & Certified'
    ).length
    const signedProjectsValue = scopedProjects.reduce((s, p) => s + getNumericValue(p), 0)

    const linkedOppIds = new Set(
      projects.map((p) => String(p.source_opportunity_id || '')).filter(Boolean)
    )
    const linkedPropIds = new Set(
      projects.map((p) => String(p.source_proposal_id || '')).filter(Boolean)
    )
    const wonAwaitingHandoff = scopedDeals.filter((d) => {
      if (getDealCategory(d) !== 'won') return false
      if (d._src === 'opportunities' && linkedOppIds.has(String(d.id))) return false
      if (d._src === 'proposals' && linkedPropIds.has(String(d.id))) return false
      return true
    }).length

    const partnerMouAlerts = partners.filter((p) => {
      const dLeft = daysUntil(p.mou_expiry_date || p.expiry_date || p.mou_end_date)
      return dLeft !== null && dLeft <= 30
    }).length

    const pendingFollowUps = scopedFollowUps.filter(
      (f) => String(f.status || 'Pending').toLowerCase() !== 'completed'
    ).length

    const funnelStages = Object.values(funnelMap)
    const maxFunnelVal = Math.max(...funnelStages.map((f) => f.value), 1)

    const sbuRows = Object.values(sbuMap).map((row) => {
      const q = Math.max(Number(row.quota) || 0, 1)
      const pipePct = (row.pipeline / q) * 100
      const wonPct = (row.won / q) * 100
      return {
        ...row,
        pipePct,
        wonPct,
        isSelected: activeSbuFilter === row.code,
      }
    })

    const maxSbuEtb = Math.max(
      ...sbuRows.flatMap((r) => [r.quota, r.pipeline + r.won]),
      1_000_000
    )
    const maxSbuPct = Math.max(100, ...sbuRows.flatMap((r) => [r.pipePct, r.wonPct]))

    return {
      annualBaseline,
      periodTarget,
      wonValue,
      wonCount,
      activeValue,
      activeCount,
      lostCount,
      cancelledCount,
      weightedForecast,
      realizedPct,
      weightedPct,
      coverageRatio,
      trueWinRate,
      pendingSmeal,
      wonAwaitingHandoff,
      urgentDeadlines,
      partnerMouAlerts,
      activeProjects,
      totalProjects: scopedProjects.length,
      signedProjectsValue,
      clientsCount: clients.length,
      partnersCount: partners.length,
      pendingFollowUps,
      activeLeadsCount: scopedLeads.length,
      funnelStages,
      maxFunnelVal,
      sbuRows,
      maxSbuEtb,
      maxSbuPct,
    }
  }, [
    unifiedDeals,
    projects,
    leads,
    clients,
    partners,
    followUps,
    sbuQuotas,
    period,
    periodMeta,
    activeSbuFilter,
  ])

  const activeAlerts = useMemo(() => {
    return [
      {
        id: 'smeal',
        label: 'Pending SMEAL Approvals',
        count: metrics.pendingSmeal,
        tab: 'projects',
      },
      {
        id: 'handoff',
        label: 'Won Awaiting Handoff',
        count: metrics.wonAwaitingHandoff,
        tab: 'projects',
      },
      {
        id: 'deadlines',
        label: 'Urgent Deadlines (≤7d)',
        count: metrics.urgentDeadlines,
        tab: 'proposals',
      },
      {
        id: 'mou',
        label: 'Expiring Partner MOUs',
        count: metrics.partnerMouAlerts,
        tab: 'partners',
      },
    ].filter((a) => a.count > 0)
  }, [metrics])

  async function handleSaveQuotas(e) {
    e.preventDefault()
    setSavingQuotas(true)
    const cleaned = {
      INST: Number(quotaDraft.INST) || 0,
      IIP: Number(quotaDraft.IIP) || 0,
      DAS: Number(quotaDraft.DAS) || 0,
      CBS: Number(quotaDraft.CBS) || 0,
    }
    setSbuQuotas(cleaned)
    try {
      localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(cleaned))
    } catch {
      // Ignore storage quota issues
    }
    setSavingQuotas(false)
    setShowQuotaModal(false)
  }

  function handleExportCsv() {
    const headers = ['SBU', 'Client', 'Mandate Title', 'Stage', 'Status', 'Value (ETB)', 'Deadline']
    const rows = unifiedDeals.map((d) => [
      normalizeSbuCode(d.sbu),
      `"${String(d.client_organization || d.organization || d.client_name || d.client || '').replace(/"/g, '""')}"`,
      `"${String(d.opportunity_title || d.title || '').replace(/"/g, '""')}"`,
      `"${String(d.stage || '').replace(/"/g, '""')}"`,
      `"${String(d.status || '').replace(/"/g, '""')}"`,
      getNumericValue(d),
      d.submission_deadline || d.deadline || '',
    ])

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `iCapGrid_Executive_Pipeline_${period}_${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const wonBarWidth = Math.min(metrics.realizedPct, 100)
  const forecastBarWidth = Math.min(metrics.weightedPct, 100)

  if (loading) {
    return (
      <div
        style={{
          background: BRAND.white,
          borderRadius: 14,
          padding: 44,
          border: `1px solid ${BRAND.border}`,
          textAlign: 'center',
          color: BRAND.textMuted,
          fontSize: 13,
        }}
      >
        Loading iCapGrid CRM Executive Command Center…
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Responsive grid rule for the 1st-glance asymmetric 4-card realization row */}
      <style>{`
        .icap-realization-grid {
          display: grid;
          grid-template-columns: 1.38fr 1fr 1fr 0.92fr;
          gap: 14px;
        }
        @media (max-width: 1080px) {
          .icap-realization-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        @media (max-width: 640px) {
          .icap-realization-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Active SBU Filter Strip (Only Visible When Filtered) */}
      {activeSbuFilter !== 'ALL' && (
        <div
          className="crm-page-enter"
          style={{
            background: BRAND.white,
            border: `1px solid ${BRAND.border}`,
            borderLeft: `3px solid ${BRAND.lightBlue}`,
            borderRadius: 10,
            padding: '9px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, color: BRAND.deepBlue }}>
            Filtered to <strong style={{ color: BRAND.lightBlue }}>{activeSbuFilter}</strong> —{' '}
            {SBU_META.find((s) => s.code === activeSbuFilter)?.name}
          </div>
          <button
            type="button"
            className="crm-btn-secondary"
            onClick={() => onSelectSbu?.('ALL')}
            style={{
              padding: '4px 10px',
              borderRadius: 6,
              border: `1px solid ${BRAND.border}`,
              background: BRAND.canvas,
              color: BRAND.deepBlue,
              fontSize: 11,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Show All 4 SBUs ✕
          </button>
        </div>
      )}

      {/* ====================================================================
          1. COMMERCIAL REALIZATION HEADER + 4 INDIVIDUAL HIERARCHY CARDS
      ==================================================================== */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Clean Section Control Strip */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.65px', textTransform: 'uppercase' }}>
              The i-Capital Africa Institute • {periodMeta.subtitle} • {activeSbuFilter === 'ALL' ? 'All 4 SBUs' : activeSbuFilter}
            </div>
            <h1
              style={{
                margin: '3px 0 0 0',
                fontSize: 20,
                fontWeight: 700,
                color: BRAND.deepBlue,
                fontFamily: BRAND.fontHeading,
              }}
            >
              Commercial Realization &amp; Governance Overview
            </h1>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {/* Period Switcher */}
            <div
              ref={periodMotion.containerRef}
              style={{
                position: 'relative',
                display: 'flex',
                gap: 2,
                background: BRAND.surfaceSubtle,
                border: `1px solid ${BRAND.border}`,
                padding: 3,
                borderRadius: 9,
              }}
            >
              <div
                ref={periodMotion.indicatorRef}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: 0,
                  background: BRAND.white,
                  boxShadow: '0 1px 3px rgba(37, 62, 94, 0.10)',
                  pointerEvents: 'none',
                  zIndex: 0,
                  willChange: 'clip-path',
                }}
              />
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id
                return (
                  <button
                    key={opt.id}
                    ref={periodMotion.registerItem(opt.id)}
                    type="button"
                    onClick={() => setPeriod(opt.id)}
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      padding: '5px 10px',
                      borderRadius: 6,
                      border: 'none',
                      background: 'transparent',
                      color: active ? BRAND.deepBlue : BRAND.textMuted,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              className="crm-btn-secondary"
              onClick={() => setShowBriefingModal(true)}
              style={{
                padding: '7px 12px',
                borderRadius: 8,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.white,
                color: BRAND.deepBlue,
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🖨️ Board Briefing
            </button>

            <div ref={toolsMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="crm-btn-secondary"
                onClick={() => setShowToolsMenu((v) => !v)}
                style={{
                  padding: '7px 11px',
                  borderRadius: 8,
                  border: `1px solid ${BRAND.border}`,
                  background: BRAND.white,
                  color: BRAND.textMuted,
                  fontSize: 11.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                ⋯ Tools
              </button>

              {showToolsMenu && (
                <div
                  className="crm-dropdown-menu"
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: 'calc(100% + 6px)',
                    width: 195,
                    background: BRAND.white,
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 10,
                    boxShadow: '0 12px 28px rgba(37, 62, 94, 0.12)',
                    padding: 6,
                    zIndex: 150,
                  }}
                >
                  <button
                    type="button"
                    className="crm-dropdown-item"
                    onClick={() => {
                      setShowToolsMenu(false)
                      setQuotaDraft(sbuQuotas)
                      setShowQuotaModal(true)
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: 7,
                      padding: '8px 10px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: BRAND.deepBlue,
                      cursor: 'pointer',
                    }}
                  >
                    🎯 Edit SBU Quotas
                  </button>
                  <button
                    type="button"
                    className="crm-dropdown-item"
                    onClick={() => {
                      setShowToolsMenu(false)
                      handleExportCsv()
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: 7,
                      padding: '8px 10px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: BRAND.deepBlue,
                      cursor: 'pointer',
                    }}
                  >
                    📥 Export Pipeline CSV
                  </button>
                  <button
                    type="button"
                    className="crm-dropdown-item"
                    disabled={refreshing}
                    onClick={() => {
                      setShowToolsMenu(false)
                      fetchAllCommandData(true)
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'transparent',
                      border: 'none',
                      borderRadius: 7,
                      padding: '8px 10px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: BRAND.deepBlue,
                      cursor: refreshing ? 'wait' : 'pointer',
                    }}
                  >
                    🔄 {refreshing ? 'Refreshing…' : 'Refresh Live Data'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4 Individual Cards with Deliberate 1st -> 2nd -> 3rd Glance Typography */}
        <div className="icap-realization-grid crm-stagger-grid">
          {/* CARD 1 (1ST GLANCE SPOTLIGHT): Signed Won Realized — Josefin Sans 34px Bold */}
          <div
            className="crm-hover-card"
            style={{
              background: BRAND.lightBlueTint,
              border: `1.5px solid ${BRAND.lightBlueBorder}`,
              borderRadius: 14,
              padding: '18px 20px 16px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
              boxShadow: '0 4px 14px rgba(37, 62, 94, 0.06)',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10.5, fontWeight: 700, color: BRAND.deepBlue, letterSpacing: '0.5px', textTransform: 'uppercase' }}>
                  <span style={{ width: 7, height: 7, borderRadius: '50%', background: BRAND.orange }} />
                  Signed Won Realized
                </span>
                <span
                  style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: BRAND.orangeDark,
                    background: BRAND.white,
                    border: `1px solid ${BRAND.orangeBorder}`,
                    padding: '2px 8px',
                    borderRadius: 999,
                  }}
                >
                  {metrics.realizedPct.toFixed(1)}% of goal
                </span>
              </div>

              <div
                style={{
                  fontSize: 34,
                  fontWeight: 700,
                  lineHeight: 1.1,
                  color: BRAND.deepBlue,
                  marginTop: 10,
                  fontFamily: BRAND.fontHeading,
                  letterSpacing: '-0.02em',
                }}
              >
                <AnimatedNumber value={metrics.wonValue} format={formatEtbShort} />
              </div>

              <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
                <strong style={{ color: BRAND.deepBlue }}>{metrics.wonCount}</strong> contracted mandates • Remaining: {formatEtbShort(Math.max(metrics.periodTarget - metrics.wonValue, 0))}
              </div>
            </div>

            {/* Embedded Compact Realization Progress Bar */}
            <div>
              <div
                style={{
                  height: 6,
                  width: '100%',
                  background: 'rgba(37, 62, 94, 0.10)',
                  borderRadius: 999,
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                <div
                  key={`forecast-${period}-${activeSbuFilter}`}
                  className="crm-bar-grow-x"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${forecastBarWidth}%`,
                    background: BRAND.lightBlue,
                    borderRadius: 999,
                  }}
                />
                <div
                  key={`won-${period}-${activeSbuFilter}`}
                  className="crm-bar-grow-x"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: `${wonBarWidth}%`,
                    background: BRAND.orange,
                    borderRadius: 999,
                    animationDelay: '100ms',
                  }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5, fontSize: 10, color: BRAND.textMuted }}>
                <span>● Won ({metrics.realizedPct.toFixed(1)}%)</span>
                <span>● Forecast ({metrics.weightedPct.toFixed(1)}%)</span>
              </div>
            </div>
          </div>

          {/* CARD 2 (2ND GLANCE): Period Revenue Target — Century Gothic 24px Regular/Medium */}
          <div
            className="crm-hover-card"
            style={{
              background: BRAND.white,
              border: `1px solid ${BRAND.border}`,
              borderRadius: 14,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.55px', textTransform: 'uppercase' }}>
              Period Revenue Target
            </div>

            <div
              style={{
                fontSize: 24,
                fontWeight: 500,
                color: BRAND.deepBlue,
                marginTop: 12,
                fontFamily: BRAND.fontBody,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <AnimatedNumber value={metrics.periodTarget} format={formatEtbShort} />
            </div>

            <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${BRAND.surfaceSubtle}` }}>
              Annual baseline: {formatEtbShort(metrics.annualBaseline)}
            </div>
          </div>

          {/* CARD 3 (2ND GLANCE): Weighted Forecast — Century Gothic 24px Regular/Medium */}
          <div
            className="crm-hover-card"
            style={{
              background: BRAND.white,
              border: `1px solid ${BRAND.border}`,
              borderRadius: 14,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.55px', textTransform: 'uppercase' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.lightBlue }} />
                Weighted Forecast
              </span>
              <span style={{ fontSize: 11, fontWeight: 600, color: BRAND.lightBlue }}>
                {metrics.weightedPct.toFixed(1)}%
              </span>
            </div>

            <div
              style={{
                fontSize: 24,
                fontWeight: 500,
                color: BRAND.deepBlue,
                marginTop: 12,
                fontFamily: BRAND.fontBody,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <AnimatedNumber value={metrics.weightedForecast} format={formatEtbShort} />
            </div>

            <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${BRAND.surfaceSubtle}` }}>
              Stage-probability adjusted
            </div>
          </div>

          {/* CARD 4 (3RD GLANCE): Pipeline Coverage — Century Gothic 22px Medium */}
          <div
            className="crm-hover-card"
            style={{
              background: BRAND.white,
              border: `1px solid ${BRAND.border}`,
              borderRadius: 14,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.55px', textTransform: 'uppercase' }}>
              Pipeline Coverage
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 12 }}>
              <span
                style={{
                  fontSize: 23,
                  fontWeight: 500,
                  color: BRAND.deepBlue,
                  fontFamily: BRAND.fontBody,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <AnimatedNumber value={metrics.coverageRatio} format={(v) => `${v.toFixed(2)}×`} />
              </span>
              <span style={{ fontSize: 11.5, color: BRAND.textMuted }}>/ 3.0× goal</span>
            </div>

            <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${BRAND.surfaceSubtle}` }}>
              Active pipeline vs. gap
            </div>
          </div>
        </div>
      </section>

      {/* ====================================================================
          2. QUIET "NEEDS ATTENTION" PILL BAR (ACTIVE ALERTS ONLY)
      ==================================================================== */}
      <section
        style={{
          background: BRAND.white,
          border: `1px solid ${BRAND.border}`,
          borderRadius: 12,
          padding: '9px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.6px',
              color: BRAND.textMuted,
            }}
          >
            {activeAlerts.length > 0 ? 'Needs Attention' : 'Governance Status'}
          </span>

          {activeAlerts.length === 0 ? (
            <span style={{ fontSize: 12, color: BRAND.deepBlue }}>
              All clear — no pending SMEAL approvals, overdue bids, or expiring MOUs.
            </span>
          ) : (
            activeAlerts.map((alert) => (
              <button
                key={alert.id}
                type="button"
                className="crm-alert-pill"
                onClick={() => onNavigateTab?.(alert.tab)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '4px 11px',
                  borderRadius: 999,
                  background: BRAND.canvas,
                  border: `1px solid ${BRAND.border}`,
                  color: BRAND.deepBlue,
                  fontSize: 11.5,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: BRAND.orange }} />
                <strong style={{ color: BRAND.deepBlue }}>{alert.count}</strong>
                <span>{alert.label}</span>
                <span style={{ color: BRAND.textMuted, fontSize: 11 }}>→</span>
              </button>
            ))
          )}
        </div>
      </section>

      {/* ====================================================================
          3. FOUR SUPPORTING KPI CARDS (3RD GLANCE — LIGHTER & SMALLER)
      ==================================================================== */}
      <section
        className="crm-stagger-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: 14,
        }}
      >
        <button
          type="button"
          className="crm-hover-card"
          onClick={() => onNavigateTab?.('proposals')}
          style={{
            textAlign: 'left',
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            cursor: 'pointer',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.45px' }}>
            ACTIVE BID PIPELINE
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: BRAND.deepBlue,
              marginTop: 6,
              fontFamily: BRAND.fontBody,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <AnimatedNumber value={metrics.activeValue} format={formatEtbShort} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
            <span style={{ color: BRAND.lightBlue, fontWeight: 600 }}>{metrics.activeCount} open bids</span> • {metrics.activeLeadsCount} leads
          </div>
        </button>

        <button
          type="button"
          className="crm-hover-card"
          onClick={() => setAnalyticsTab('velocity')}
          style={{
            textAlign: 'left',
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            cursor: 'pointer',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.45px' }}>
            TRUE DECISION WIN RATE
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: BRAND.deepBlue,
              marginTop: 6,
              fontFamily: BRAND.fontBody,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <AnimatedNumber value={metrics.trueWinRate} format={(v) => `${Math.round(v)}%`} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
            {metrics.wonCount} Won vs {metrics.lostCount} Lost • View Venn →
          </div>
        </button>

        <button
          type="button"
          className="crm-hover-card"
          onClick={() => onNavigateTab?.('projects')}
          style={{
            textAlign: 'left',
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            cursor: 'pointer',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.45px' }}>
            SIGNED PROJECTS DELIVERY
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: BRAND.deepBlue,
              marginTop: 6,
              fontFamily: BRAND.fontBody,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <AnimatedNumber value={metrics.totalProjects} format={(v) => `${Math.round(v)} Projects`} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
            <span style={{ color: BRAND.lightBlue, fontWeight: 600 }}>{metrics.activeProjects} Active</span> • {formatEtbShort(metrics.signedProjectsValue)}
          </div>
        </button>

        <button
          type="button"
          className="crm-hover-card"
          onClick={() => onNavigateTab?.('clients')}
          style={{
            textAlign: 'left',
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            cursor: 'pointer',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.45px' }}>
            TARGET ACCOUNT COVERAGE
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: BRAND.deepBlue,
              marginTop: 6,
              fontFamily: BRAND.fontBody,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <AnimatedNumber value={metrics.clientsCount} format={(v) => `${Math.round(v)} Accounts`} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 4 }}>
            {metrics.partnersCount} JV Partners • {metrics.pendingFollowUps} Follow-ups
          </div>
        </button>
      </section>

      {/* ====================================================================
          4. TABBED ANALYTICS WORKSPACE (OVERVIEW | VENN & VELOCITY DIAGRAM)
      ==================================================================== */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
            ref={analyticsTabMotion.containerRef}
            style={{
              position: 'relative',
              display: 'inline-flex',
              background: BRAND.surfaceSubtle,
              border: `1px solid ${BRAND.border}`,
              borderRadius: 10,
              padding: 3,
              gap: 3,
            }}
          >
            <div
              ref={analyticsTabMotion.indicatorRef}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                background: BRAND.white,
                boxShadow: '0 1px 3px rgba(37, 62, 94, 0.08)',
                pointerEvents: 'none',
                zIndex: 0,
                willChange: 'clip-path',
              }}
            />
            {[
              { id: 'overview', label: 'Commercial & SBU Overview' },
              { id: 'velocity', label: 'Win Rate Venn & Stage Velocity' },
            ].map((t) => {
              const active = analyticsTab === t.id
              return (
                <button
                  key={t.id}
                  ref={analyticsTabMotion.registerItem(t.id)}
                  type="button"
                  onClick={() => setAnalyticsTab(t.id)}
                  style={{
                    position: 'relative',
                    zIndex: 1,
                    padding: '7px 14px',
                    borderRadius: 7,
                    border: 'none',
                    background: 'transparent',
                    color: active ? BRAND.deepBlue : BRAND.textMuted,
                    fontSize: 12,
                    fontWeight: active ? 700 : 600,
                    cursor: 'pointer',
                  }}
                >
                  {t.label}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            className="crm-btn-secondary"
            onClick={() => onNavigateTab?.('proposals')}
            style={{
              padding: '7px 12px',
              borderRadius: 8,
              border: `1px solid ${BRAND.border}`,
              background: BRAND.white,
              color: BRAND.deepBlue,
              fontSize: 11.5,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Open Pipeline Board →
          </button>
        </div>

        {analyticsTab === 'overview' ? (
          <div
            key={`overview-${period}-${activeSbuFilter}`}
            className="crm-page-enter"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
              gap: 18,
            }}
          >
            {/* Left Card: Commercial Pipeline Stage Funnel */}
            <div
              className="crm-hover-card"
              style={{
                background: BRAND.white,
                borderRadius: 14,
                padding: '22px 24px',
                border: `1px solid ${BRAND.border}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                  Commercial Pipeline Stage Funnel
                </h3>
                <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 3 }}>
                  Live deal volume &amp; progression from TOR Intake to Signed Win
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
                {metrics.funnelStages.map((stage, idx) => {
                  const pct = Math.max(
                    stage.value > 0 ? 5 : 0,
                    Math.min(100, (stage.value / metrics.maxFunnelVal) * 100)
                  )
                  const isWonStage = stage.key === 's5'
                  return (
                    <div key={stage.key}>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'baseline',
                          fontSize: 12.5,
                          marginBottom: 6,
                        }}
                      >
                        <span style={{ fontWeight: 600, color: BRAND.deepBlue }}>
                          {stage.label}{' '}
                          <span style={{ color: BRAND.textMuted, fontWeight: 500, fontSize: 11.5 }}>
                            ({stage.count})
                          </span>
                        </span>
                        <span style={{ fontWeight: 600, color: BRAND.deepBlue, fontVariantNumeric: 'tabular-nums' }}>
                          {formatEtbShort(stage.value)}
                        </span>
                      </div>
                      <div
                        style={{
                          height: 8,
                          width: '100%',
                          background: BRAND.surfaceSubtle,
                          borderRadius: 999,
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          className="crm-bar-grow-x"
                          style={{
                            height: '100%',
                            width: `${pct}%`,
                            background: isWonStage ? BRAND.orange : BRAND.lightBlue,
                            borderRadius: 999,
                            animationDelay: `${idx * 70}ms`,
                            transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Right Card: 4-SBU Target Quota vs. Commercial Pipeline (ETB | % Quota) */}
            <div
              className="crm-hover-card"
              style={{
                background: BRAND.white,
                borderRadius: 14,
                padding: '22px 24px',
                border: `1px solid ${BRAND.border}`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 18,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                    4-SBU Target Quota vs. Commercial Pipeline
                  </h3>
                  <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 3 }}>
                    {chartMode === 'PCT'
                      ? `Pipeline & Signed Won scaled as % of each SBU's ${periodMeta.label} quota`
                      : `Values shown in Million ETB (M) for ${periodMeta.label}`}
                  </div>
                </div>

                {/* Soft Segmented Toggle: ETB | % Quota */}
                <div
                  ref={chartModeMotion.containerRef}
                  role="group"
                  aria-label="4-SBU Chart Unit Toggle"
                  style={{
                    position: 'relative',
                    display: 'inline-flex',
                    background: BRAND.surfaceSubtle,
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 8,
                    padding: 3,
                    gap: 2,
                  }}
                >
                  <div
                    ref={chartModeMotion.indicatorRef}
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      opacity: 0,
                      background: BRAND.white,
                      boxShadow: '0 1px 2px rgba(37, 62, 94, 0.09)',
                      pointerEvents: 'none',
                      zIndex: 0,
                      willChange: 'clip-path',
                    }}
                  />
                  {[
                    { id: 'ETB', label: 'ETB' },
                    { id: 'PCT', label: '% Quota' },
                  ].map((m) => {
                    const active = chartMode === m.id
                    return (
                      <button
                        key={m.id}
                        ref={chartModeMotion.registerItem(m.id)}
                        type="button"
                        onClick={() => setChartMode(m.id)}
                        style={{
                          position: 'relative',
                          zIndex: 1,
                          padding: '4px 10px',
                          borderRadius: 6,
                          border: 'none',
                          background: 'transparent',
                          color: active ? BRAND.deepBlue : BRAND.textMuted,
                          fontSize: 10.5,
                          fontWeight: 700,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {m.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* 3-Color Grouped Vertical Bar Chart */}
              <div
                key={`sbu-bars-${period}-${chartMode}-${activeSbuFilter}`}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: 14,
                  alignItems: 'end',
                  height: 205,
                  padding: '14px 10px 8px 10px',
                  borderBottom: `1px solid ${BRAND.border}`,
                  background: BRAND.canvas,
                  borderRadius: '10px 10px 0 0',
                }}
              >
                {metrics.sbuRows.map((row, idx) => {
                  const quotaH =
                    chartMode === 'PCT'
                      ? Math.max(8, Math.round((100 / metrics.maxSbuPct) * 142))
                      : Math.max(8, Math.round((row.quota / metrics.maxSbuEtb) * 142))

                  const pipeH =
                    chartMode === 'PCT'
                      ? row.pipePct > 0
                        ? Math.max(10, Math.round((Math.min(row.pipePct, metrics.maxSbuPct) / metrics.maxSbuPct) * 142))
                        : 4
                      : row.pipeline > 0
                      ? Math.max(8, Math.round((row.pipeline / metrics.maxSbuEtb) * 142))
                      : 4

                  const wonH =
                    chartMode === 'PCT'
                      ? row.wonPct > 0
                        ? Math.max(10, Math.round((Math.min(row.wonPct, metrics.maxSbuPct) / metrics.maxSbuPct) * 142))
                        : 4
                      : row.won > 0
                      ? Math.max(8, Math.round((row.won / metrics.maxSbuEtb) * 142))
                      : 4

                  const baseDelay = idx * 80
                  const pipeLabel =
                    chartMode === 'PCT' ? `${row.pipePct.toFixed(1)}%` : formatEtbShort(row.pipeline)
                  const wonLabel =
                    chartMode === 'PCT' ? `${row.wonPct.toFixed(1)}%` : formatEtbShort(row.won)

                  return (
                    <div
                      key={row.code}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        height: '100%',
                        opacity: activeSbuFilter !== 'ALL' && !row.isSelected ? 0.4 : 1,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 9.5,
                          fontWeight: 600,
                          color: BRAND.textMuted,
                          marginBottom: 4,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {chartMode === 'PCT'
                          ? `W:${row.wonPct.toFixed(0)}% P:${row.pipePct.toFixed(0)}%`
                          : row.won > 0
                          ? wonLabel
                          : ''}
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'center',
                          gap: 6,
                          height: 146,
                          width: '100%',
                        }}
                      >
                        <div
                          className="crm-bar-grow-y"
                          title={`${row.code} Quota: ${chartMode === 'PCT' ? '100%' : formatEtbShort(row.quota)}`}
                          style={{
                            width: 17,
                            height: quotaH,
                            background: BRAND.deepBlue,
                            borderRadius: '4px 4px 0 0',
                            animationDelay: `${baseDelay}ms`,
                          }}
                        />
                        <div
                          className="crm-bar-grow-y"
                          title={`${row.code} Active Pipeline: ${pipeLabel} (${formatEtbShort(row.pipeline)})`}
                          style={{
                            width: 17,
                            height: pipeH,
                            background: BRAND.lightBlue,
                            borderRadius: '4px 4px 0 0',
                            animationDelay: `${baseDelay + 60}ms`,
                          }}
                        />
                        <div
                          className="crm-bar-grow-y"
                          title={`${row.code} Signed Won: ${wonLabel} (${formatEtbShort(row.won)})`}
                          style={{
                            width: 17,
                            height: wonH,
                            background: BRAND.orange,
                            borderRadius: '4px 4px 0 0',
                            animationDelay: `${baseDelay + 120}ms`,
                          }}
                        />
                      </div>
                      <div style={{ marginTop: 8, fontSize: 12, fontWeight: 700, color: BRAND.deepBlue }}>
                        {row.code}
                      </div>
                      <div style={{ fontSize: 10, color: BRAND.textMuted }}>
                        {chartMode === 'PCT'
                          ? '100% quota'
                          : `${(row.quota / 1_000_000).toFixed(1)}M goal`}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  fontSize: 11,
                  color: BRAND.textMuted,
                  fontWeight: 600,
                }}
              >
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: BRAND.deepBlue }} />
                    {chartMode === 'PCT' ? 'Quota (100%)' : 'Target Quota'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: BRAND.lightBlue }} />
                    Active Pipeline
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: BRAND.orange }} />
                    Signed Won
                  </span>
                </div>

                <span>{metrics.wonCount + metrics.activeCount} active/won deals</span>
              </div>
            </div>
          </div>
        ) : (
          <div key={`velocity-${activeSbuFilter}`} className="crm-page-enter">
            <WinRateVelocityPanel selectedSbu={selectedSbu} />
          </div>
        )}
      </section>

      {/* MODAL 1: SBU REVENUE QUOTAS EDITOR */}
      {showQuotaModal && (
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
          }}
        >
          <div
            className="crm-modal-card"
            style={{
              background: BRAND.white,
              borderRadius: 14,
              border: `1px solid ${BRAND.border}`,
              width: '100%',
              maxWidth: 500,
              padding: 24,
              boxShadow: '0 24px 48px rgba(27, 47, 73, 0.22)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                🎯 Annual SBU Revenue Quotas (ETB)
              </h3>
              <button
                type="button"
                onClick={() => setShowQuotaModal(false)}
                style={{ background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 6, width: 30, height: 30, fontSize: 15, color: BRAND.textMuted, cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveQuotas} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {SBU_META.map((s) => (
                <div key={s.code}>
                  <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: BRAND.deepBlue, marginBottom: 4 }}>
                    {s.code} — {s.name}
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={quotaDraft[s.code]}
                    onChange={(e) =>
                      setQuotaDraft((prev) => ({ ...prev, [s.code]: e.target.value }))
                    }
                    style={{
                      width: '100%',
                      padding: '9px 11px',
                      borderRadius: 8,
                      border: `1px solid ${BRAND.border}`,
                      fontSize: 13,
                      color: BRAND.deepBlue,
                    }}
                  />
                </div>
              ))}

              <div
                style={{
                  background: BRAND.canvas,
                  border: `1px solid ${BRAND.border}`,
                  borderRadius: 8,
                  padding: '10px 12px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 12.5,
                  fontWeight: 700,
                  color: BRAND.deepBlue,
                }}
              >
                <span>Combined Annual Target:</span>
                <span>
                  {formatEtbFull(
                    Object.values(quotaDraft).reduce((sum, v) => sum + (Number(v) || 0), 0)
                  )}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="crm-btn-secondary"
                  onClick={() => setShowQuotaModal(false)}
                  style={{
                    padding: '9px 14px',
                    borderRadius: 7,
                    border: `1px solid ${BRAND.border}`,
                    background: BRAND.white,
                    color: BRAND.deepBlue,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingQuotas}
                  style={{
                    padding: '9px 18px',
                    borderRadius: 7,
                    border: 'none',
                    background: BRAND.deepBlue,
                    color: BRAND.white,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {savingQuotas ? 'Saving…' : 'Save Quotas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: BOARD BRIEFING PDF REPORT */}
      {showBriefingModal && (
        <div
          className="crm-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(27, 47, 73, 0.58)',
            backdropFilter: 'blur(3px)',
            zIndex: 999999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            overflowY: 'auto',
          }}
        >
          <style>{`
            @media print {
              @page { size: A4 landscape; margin: 10mm; }
              header, aside, nav, .no-print { display: none !important; }
              body * { visibility: hidden; }
              #printable-board-briefing, #printable-board-briefing * { visibility: visible; }
              #printable-board-briefing {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                max-width: 100% !important;
                max-height: none !important;
                overflow: visible !important;
                box-shadow: none !important;
                border: none !important;
                padding: 0 !important;
              }
            }
          `}</style>

          <div
            id="printable-board-briefing"
            className="crm-modal-card"
            style={{
              background: BRAND.white,
              borderRadius: 14,
              border: `1px solid ${BRAND.border}`,
              width: '100%',
              maxWidth: 980,
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: '24px 28px',
              color: BRAND.deepBlue,
            }}
          >
            <div
              className="no-print"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: `1px solid ${BRAND.border}`,
                paddingBottom: 12,
                marginBottom: 16,
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <strong style={{ fontSize: 15, fontFamily: BRAND.fontHeading }}>
                🖨️ Executive Board Commercial Briefing ({periodMeta.label})
              </strong>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => window.print()}
                  style={{
                    padding: '8px 15px',
                    borderRadius: 7,
                    border: 'none',
                    background: BRAND.deepBlue,
                    color: BRAND.white,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  🖨️ Print / Save as PDF
                </button>
                <button
                  type="button"
                  className="crm-btn-secondary"
                  onClick={() => setShowBriefingModal(false)}
                  style={{
                    padding: '8px 13px',
                    borderRadius: 7,
                    border: `1px solid ${BRAND.border}`,
                    background: BRAND.white,
                    color: BRAND.deepBlue,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  ✕ Close
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: `2px solid ${BRAND.deepBlue}`,
                paddingBottom: 10,
                marginBottom: 16,
              }}
            >
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.lightBlue, letterSpacing: '0.8px' }}>
                  THE i-CAPITAL AFRICA INSTITUTE • EXECUTIVE BOARD BRIEFING
                </div>
                <h2 style={{ margin: '3px 0 0 0', fontSize: 20, fontWeight: 700, fontFamily: BRAND.fontHeading }}>
                  Commercial Pipeline, Realization &amp; Governance Summary
                </h2>
              </div>
              <div style={{ textAlign: 'right', fontSize: 11, color: BRAND.textMuted }}>
                <div><strong>Period:</strong> {periodMeta.subtitle}</div>
                <div><strong>Generated:</strong> {new Date().toLocaleDateString('en-GB')}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 18 }}>
              <div style={{ padding: 12, background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.textMuted }}>PERIOD TARGET</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3, fontFamily: BRAND.fontHeading }}>{formatEtbShort(metrics.periodTarget)}</div>
              </div>
              <div style={{ padding: 12, background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.textMuted }}>SIGNED WON</div>
                <div style={{ fontSize: 17, fontWeight: 700, color: BRAND.deepBlue, marginTop: 3, fontFamily: BRAND.fontHeading }}>
                  {formatEtbShort(metrics.wonValue)} ({metrics.realizedPct.toFixed(1)}%)
                </div>
              </div>
              <div style={{ padding: 12, background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.textMuted }}>ACTIVE PIPELINE</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3, fontFamily: BRAND.fontHeading }}>{formatEtbShort(metrics.activeValue)}</div>
              </div>
              <div style={{ padding: 12, background: BRAND.canvas, border: `1px solid ${BRAND.border}`, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.textMuted }}>WIN RATE / COVERAGE</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3, fontFamily: BRAND.fontHeading }}>
                  {metrics.trueWinRate}% • {metrics.coverageRatio.toFixed(2)}×
                </div>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, border: `1px solid ${BRAND.border}`, marginBottom: 16 }}>
              <thead>
                <tr style={{ background: BRAND.surfaceSubtle, color: BRAND.deepBlue, borderBottom: `1px solid ${BRAND.border}` }}>
                  <th style={{ padding: '8px 10px', textAlign: 'left' }}>SBU</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Period Quota</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Signed Won</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Active Pipeline</th>
                  <th style={{ padding: '8px 10px', textAlign: 'center' }}>Realization %</th>
                </tr>
              </thead>
              <tbody>
                {metrics.sbuRows.map((r) => {
                  const pct = r.quota > 0 ? ((r.won / r.quota) * 100).toFixed(1) : '0.0'
                  return (
                    <tr key={r.code} style={{ borderBottom: `1px solid ${BRAND.border}` }}>
                      <td style={{ padding: '8px 10px', fontWeight: 700 }}>{r.code} — {r.name}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right' }}>{formatEtbFull(r.quota)}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: BRAND.deepBlue }}>{formatEtbFull(r.won)}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', color: BRAND.lightBlue, fontWeight: 700 }}>{formatEtbFull(r.pipeline)}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'center', fontWeight: 700 }}>{pct}%</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: BRAND.textMuted, borderTop: `1px solid ${BRAND.border}`, paddingTop: 8 }}>
              <span>Confidential — The i-Capital Africa Institute (icapitalafrica.org)</span>
              <span>Pending SMEAL Approvals: {metrics.pendingSmeal} • Urgent Deadlines (≤7d): {metrics.urgentDeadlines}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}