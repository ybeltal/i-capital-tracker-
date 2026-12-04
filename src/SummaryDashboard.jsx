/**
 * THE i-CAPITAL AFRICA INSTITUTE — EXECUTIVE COMMAND CENTER (SummaryDashboard)
 * iCapGrid CRM • Strict 3-Color Brand Identity (#253E5E, #4A7DBC, #F78019).
 * - Resolves true ETB deal values across all standard & custom Supabase columns
 * - Adds ETB | % Quota pill toggle on the 4-SBU Target Quota vs. Pipeline chart
 * - Syncs with the sidebar SBU Quick Filter while preserving liquid animations
 */

import React, { useState, useEffect, useMemo } from 'react'
import { supabase } from './supabase'
import { BRAND } from './brandTheme'
import { useLiquidIndicator, AnimatedNumber } from './motion'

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

  // Dynamic fallback for any custom numeric money column in Supabase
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

  const periodMotion = useLiquidIndicator(period, [loading], { radius: 7 })
  const chartModeMotion = useLiquidIndicator(chartMode, [loading], { radius: 6 })

  useEffect(() => {
    fetchAllCommandData(false)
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

  // Merge opportunities & proposals while preserving highest valid ETB value and final outcome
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

    // Always calculate all 4 SBUs for the 4-SBU chart (even when one SBU is highlighted)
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
    const maxSbuPct = Math.max(
      100,
      ...sbuRows.flatMap((r) => [r.pipePct, r.wonPct])
    )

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
          padding: 40,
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginBottom: 20 }}>
      {/* Active SBU Filter Banner */}
      {activeSbuFilter !== 'ALL' && (
        <div
          className="crm-page-enter"
          style={{
            background: BRAND.lightBlueTint,
            border: `1px solid ${BRAND.lightBlueBorder}`,
            borderRadius: 10,
            padding: '9px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.deepBlue }}>
            🎯 Filtered to SBU: <span style={{ color: BRAND.lightBlue }}>{activeSbuFilter}</span> —{' '}
            {SBU_META.find((s) => s.code === activeSbuFilter)?.name}
          </div>
          <button
            type="button"
            onClick={() => onSelectSbu?.('ALL')}
            style={{
              padding: '4px 10px',
              borderRadius: 6,
              border: `1px solid ${BRAND.lightBlue}`,
              background: BRAND.white,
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

      {/* 1. HERO EXECUTIVE COMMAND BANNER */}
      <section
        style={{
          background: `linear-gradient(135deg, ${BRAND.deepBlueDark} 0%, ${BRAND.deepBlue} 100%)`,
          color: BRAND.white,
          borderRadius: 16,
          padding: '22px 26px',
          borderTop: `4px solid ${BRAND.orange}`,
          boxShadow: '0 14px 32px rgba(26, 45, 69, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 6 }}>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  letterSpacing: '0.7px',
                  background: 'rgba(247, 128, 25, 0.18)',
                  color: BRAND.orange,
                  border: `1px solid ${BRAND.orange}`,
                  padding: '3px 9px',
                  borderRadius: 999,
                }}
              >
                • LIVE COMMERCIAL &amp; DELIVERY COMMAND
              </span>
              <span style={{ fontSize: 11.5, color: BRAND.lightBlueBorder, fontWeight: 600 }}>
                {periodMeta.subtitle} • {activeSbuFilter === 'ALL' ? 'All 4 SBUs' : activeSbuFilter}
              </span>
            </div>

            <h1
              style={{
                margin: 0,
                fontSize: 23,
                fontWeight: 700,
                color: BRAND.white,
                fontFamily: BRAND.fontHeading,
                letterSpacing: '0.2px',
              }}
            >
              The i-Capital Africa Institute — Executive Command Center
            </h1>
            <p style={{ margin: '4px 0 0 0', fontSize: 12.5, color: BRAND.lightBlueTint }}>
              Real-time revenue realization, 4-SBU pipeline health, SMEAL delivery governance, and consortium intelligence.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setShowBriefingModal(true)}
              style={{
                padding: '8px 13px',
                borderRadius: 8,
                border: 'none',
                background: BRAND.orange,
                color: BRAND.white,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🖨️ Board Briefing (PDF)
            </button>

            <button
              type="button"
              onClick={() => {
                setQuotaDraft(sbuQuotas)
                setShowQuotaModal(true)
              }}
              style={{
                padding: '8px 13px',
                borderRadius: 8,
                border: `1px solid ${BRAND.lightBlue}`,
                background: 'rgba(74, 125, 188, 0.22)',
                color: BRAND.white,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🎯 SBU Quotas
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              style={{
                padding: '8px 13px',
                borderRadius: 8,
                border: `1px solid ${BRAND.lightBlue}`,
                background: 'rgba(74, 125, 188, 0.22)',
                color: BRAND.white,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              📥 Export CSV
            </button>

            <button
              type="button"
              disabled={refreshing}
              onClick={() => fetchAllCommandData(true)}
              style={{
                padding: '8px 13px',
                borderRadius: 8,
                border: 'none',
                background: BRAND.lightBlue,
                color: BRAND.white,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: refreshing ? 'wait' : 'pointer',
              }}
            >
              {refreshing ? 'Refreshing…' : '🔄 Refresh'}
            </button>
          </div>
        </div>

        {/* 4 Executive Metrics + Fiscal Period Switcher */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28 }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.lightBlueBorder, letterSpacing: '0.6px' }}>
                PERIOD REVENUE TARGET
              </div>
              <div style={{ fontSize: 24, fontWeight: 700, color: BRAND.white, marginTop: 3, fontFamily: BRAND.fontHeading }}>
                <AnimatedNumber value={metrics.periodTarget} format={formatEtbShort} />
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.lightBlueBorder, letterSpacing: '0.6px' }}>
                SIGNED WON REALIZED
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 3 }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: BRAND.orange, fontFamily: BRAND.fontHeading }}>
                  <AnimatedNumber value={metrics.wonValue} format={formatEtbShort} />
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: BRAND.orangeBorder }}>
                  (<AnimatedNumber value={metrics.realizedPct} format={(v) => `${v.toFixed(1)}%`} />)
                </span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.lightBlueBorder, letterSpacing: '0.6px' }}>
                WEIGHTED FORECAST
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 3 }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: BRAND.lightBlueTint, fontFamily: BRAND.fontHeading }}>
                  <AnimatedNumber value={metrics.weightedForecast} format={formatEtbShort} />
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: BRAND.lightBlueBorder }}>
                  (<AnimatedNumber value={metrics.weightedPct} format={(v) => `${v.toFixed(1)}%`} />)
                </span>
              </div>
            </div>

            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.lightBlueBorder, letterSpacing: '0.6px' }}>
                PIPELINE COVERAGE RATIO
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 3 }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: BRAND.orange, fontFamily: BRAND.fontHeading }}>
                  <AnimatedNumber value={metrics.coverageRatio} format={(v) => `${v.toFixed(2)}×`} />
                </span>
                <span style={{ fontSize: 12, color: BRAND.lightBlueBorder }}>/ 3.0× Goal</span>
              </div>
            </div>
          </div>

          {/* Fiscal Period Selector */}
          <div
            ref={periodMotion.containerRef}
            style={{
              position: 'relative',
              display: 'flex',
              gap: 4,
              background: 'rgba(26, 45, 69, 0.65)',
              border: '1px solid rgba(74, 125, 188, 0.4)',
              padding: 4,
              borderRadius: 10,
            }}
          >
            <div
              ref={periodMotion.indicatorRef}
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                opacity: 0,
                background: BRAND.lightBlue,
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
                    padding: '6px 12px',
                    borderRadius: 7,
                    border: 'none',
                    background: 'transparent',
                    color: active ? BRAND.white : BRAND.lightBlueBorder,
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Realization Progress Bar */}
        <div>
          <div
            style={{
              height: 10,
              width: '100%',
              background: 'rgba(255, 255, 255, 0.14)',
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
                transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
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
                animationDelay: '120ms',
                transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
              marginTop: 8,
              fontSize: 11,
              color: BRAND.lightBlueBorder,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: BRAND.orange }} />
                Signed Won ({formatEtbFull(metrics.wonValue)})
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: BRAND.lightBlue }} />
                Weighted Forecast ({formatEtbFull(metrics.weightedForecast)})
              </span>
            </div>
            <div>Target Baseline: {formatEtbFull(metrics.annualBaseline)}</div>
          </div>
        </div>
      </section>

      {/* 2. FIVE CORE EXECUTIVE KPI CARDS */}
      <section
        className="crm-stagger-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
        }}
      >
        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            borderTop: `3px solid ${BRAND.orange}`,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.4px' }}>
            🏆 SIGNED REVENUE WON
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: BRAND.deepBlue, marginTop: 6, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={metrics.wonValue} format={formatEtbShort} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.orangeDark, fontWeight: 700, marginTop: 4 }}>
            {metrics.wonCount} contracted mandates
          </div>
        </div>

        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            borderTop: `3px solid ${BRAND.lightBlue}`,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.4px' }}>
            💼 ACTIVE BID PIPELINE
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: BRAND.deepBlue, marginTop: 6, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={metrics.activeValue} format={formatEtbShort} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.lightBlue, fontWeight: 700, marginTop: 4 }}>
            {metrics.activeCount} open bids • {metrics.activeLeadsCount} leads in intake
          </div>
        </div>

        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            borderTop: `3px solid ${BRAND.deepBlue}`,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.4px' }}>
            🎯 TRUE DECISION WIN RATE
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: BRAND.deepBlue, marginTop: 6, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={metrics.trueWinRate} format={(v) => `${Math.round(v)}%`} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, fontWeight: 600, marginTop: 4 }}>
            {metrics.wonCount} Won vs {metrics.lostCount} Lost ({metrics.cancelledCount} Cancelled)
          </div>
        </div>

        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            borderTop: `3px solid ${BRAND.lightBlue}`,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.4px' }}>
            🚀 SIGNED PROJECTS DELIVERY
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: BRAND.deepBlue, marginTop: 6, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={metrics.totalProjects} format={(v) => `${Math.round(v)} Projects`} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.lightBlue, fontWeight: 700, marginTop: 4 }}>
            {metrics.activeProjects} Active • {formatEtbShort(metrics.signedProjectsValue)}
          </div>
        </div>

        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 12,
            padding: '15px 18px',
            border: `1px solid ${BRAND.border}`,
            borderTop: `3px solid ${BRAND.deepBlue}`,
          }}
        >
          <div style={{ fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.4px' }}>
            🏢 TARGET ACCOUNT COVERAGE
          </div>
          <div style={{ fontSize: 24, fontWeight: 700, color: BRAND.deepBlue, marginTop: 6, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={metrics.clientsCount} format={(v) => `${Math.round(v)} Accounts`} />
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, fontWeight: 600, marginTop: 4 }}>
            {metrics.partnersCount} JV Partners • {metrics.pendingFollowUps} Follow-ups
          </div>
        </div>
      </section>

      {/* 3. FOUR CLICKABLE GOVERNANCE & ACTION ALERT CARDS */}
      <section
        className="crm-stagger-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
        }}
      >
        {[
          {
            title: '🛡️ PENDING SMEAL APPROVALS',
            desc: 'Signed agreements awaiting SMEAL sign-off',
            count: metrics.pendingSmeal,
            tab: 'projects',
            urgent: metrics.pendingSmeal > 0,
          },
          {
            title: '📑 WON AWAITING HANDOFF',
            desc: 'Attach PDF/Word agreement to start delivery',
            count: metrics.wonAwaitingHandoff,
            tab: 'projects',
            urgent: metrics.wonAwaitingHandoff > 0,
          },
          {
            title: '⏰ URGENT DEADLINES (≤7D)',
            desc: 'Active bids due soon or overdue',
            count: metrics.urgentDeadlines,
            tab: 'proposals',
            urgent: metrics.urgentDeadlines > 0,
          },
          {
            title: '🤝 PARTNER MOU ALERTS',
            desc: 'Consortium MOUs expiring within 30d',
            count: metrics.partnerMouAlerts,
            tab: 'partners',
            urgent: metrics.partnerMouAlerts > 0,
          },
        ].map((card) => (
          <button
            key={card.title}
            type="button"
            className="crm-hover-card"
            onClick={() => onNavigateTab?.(card.tab)}
            style={{
              textAlign: 'left',
              background: card.urgent ? BRAND.orangeTint : BRAND.white,
              border: card.urgent
                ? `1px solid ${BRAND.orangeBorder}`
                : `1px solid ${BRAND.border}`,
              borderLeft: `4px solid ${card.urgent ? BRAND.orange : BRAND.lightBlue}`,
              borderRadius: 11,
              padding: '13px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 12,
              cursor: 'pointer',
            }}
          >
            <div>
              <div style={{ fontSize: 10.5, fontWeight: 700, color: card.urgent ? BRAND.orangeDark : BRAND.deepBlue }}>
                {card.title}
              </div>
              <div style={{ fontSize: 11, color: BRAND.textMuted, marginTop: 3 }}>
                {card.desc}
              </div>
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: card.urgent ? BRAND.orange : BRAND.deepBlue,
                fontFamily: BRAND.fontHeading,
                flexShrink: 0,
              }}
            >
              <AnimatedNumber value={card.count} format={(v) => String(Math.round(v))} />
            </div>
          </button>
        ))}
      </section>

      {/* 4. TWO-COLUMN ANALYTICS: STAGE FUNNEL + 4-SBU QUOTA VS. PIPELINE */}
      <section
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))',
          gap: 16,
        }}
      >
        {/* Left: Commercial Pipeline Stage Funnel */}
        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 14,
            padding: 20,
            border: `1px solid ${BRAND.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                Commercial Pipeline Stage Funnel
              </h3>
              <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 2 }}>
                Live deal volume &amp; conversion weighting from TOR Intake to Signed Win
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab?.('proposals')}
              style={{
                padding: '6px 11px',
                borderRadius: 7,
                border: `1px solid ${BRAND.lightBlueBorder}`,
                background: BRAND.lightBlueTint,
                color: BRAND.deepBlue,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Open Board →
            </button>
          </div>

          <div key={`funnel-${period}-${activeSbuFilter}`} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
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
                      fontSize: 12,
                      marginBottom: 5,
                    }}
                  >
                    <span style={{ fontWeight: 700, color: BRAND.deepBlue }}>
                      {stage.label}{' '}
                      <span style={{ color: BRAND.textMuted, fontWeight: 600 }}>
                        ({stage.count} {stage.count === 1 ? 'deal' : 'deals'})
                      </span>
                    </span>
                    <span
                      style={{
                        fontWeight: 700,
                        color: isWonStage ? BRAND.orange : BRAND.deepBlue,
                      }}
                    >
                      {formatEtbShort(stage.value)}
                    </span>
                  </div>
                  <div
                    style={{
                      height: 10,
                      width: '100%',
                      background: BRAND.deepBlueTint,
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
                        animationDelay: `${idx * 75}ms`,
                        transition: 'width 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right: 4-SBU Target Quota vs. Commercial Pipeline (ETB | % Quota Toggle) */}
        <div
          className="crm-hover-card"
          style={{
            background: BRAND.white,
            borderRadius: 14,
            padding: 20,
            border: `1px solid ${BRAND.border}`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                4-SBU Target Quota vs. Commercial Pipeline
              </h3>
              <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 2 }}>
                {chartMode === 'PCT'
                  ? `Pipeline & Signed Won scaled as % of each SBU's ${periodMeta.label} quota`
                  : `Values shown in Million ETB (M) for ${periodMeta.label}`}
              </div>
            </div>

            {/* Segmented Toggle: ETB | % Quota */}
            <div
              ref={chartModeMotion.containerRef}
              role="group"
              aria-label="4-SBU Chart Unit Toggle"
              style={{
                position: 'relative',
                display: 'inline-flex',
                background: BRAND.canvas,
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
                  background: BRAND.lightBlue,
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
                      color: active ? BRAND.white : BRAND.deepBlue,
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
              height: 195,
              padding: '12px 10px 6px 10px',
              borderBottom: `1px solid ${BRAND.border}`,
              background: BRAND.canvas,
              borderRadius: '10px 10px 0 0',
            }}
          >
            {metrics.sbuRows.map((row, idx) => {
              const quotaH =
                chartMode === 'PCT'
                  ? Math.max(8, Math.round((100 / metrics.maxSbuPct) * 140))
                  : Math.max(8, Math.round((row.quota / metrics.maxSbuEtb) * 140))

              const pipeH =
                chartMode === 'PCT'
                  ? row.pipePct > 0
                    ? Math.max(10, Math.round((Math.min(row.pipePct, metrics.maxSbuPct) / metrics.maxSbuPct) * 140))
                    : 4
                  : row.pipeline > 0
                  ? Math.max(8, Math.round((row.pipeline / metrics.maxSbuEtb) * 140))
                  : 4

              const wonH =
                chartMode === 'PCT'
                  ? row.wonPct > 0
                    ? Math.max(10, Math.round((Math.min(row.wonPct, metrics.maxSbuPct) / metrics.maxSbuPct) * 140))
                    : 4
                  : row.won > 0
                  ? Math.max(8, Math.round((row.won / metrics.maxSbuEtb) * 140))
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
                    opacity: activeSbuFilter !== 'ALL' && !row.isSelected ? 0.45 : 1,
                  }}
                >
                  <div
                    style={{
                      fontSize: 9.5,
                      fontWeight: 700,
                      color: row.won > 0 ? BRAND.orangeDark : BRAND.lightBlue,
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
                      gap: 5,
                      height: 142,
                      width: '100%',
                    }}
                  >
                    <div
                      className="crm-bar-grow-y"
                      title={`${row.code} Quota: ${chartMode === 'PCT' ? '100%' : formatEtbShort(row.quota)}`}
                      style={{
                        width: 18,
                        height: quotaH,
                        background: BRAND.deepBlue,
                        borderRadius: '5px 5px 0 0',
                        animationDelay: `${baseDelay}ms`,
                      }}
                    />
                    <div
                      className="crm-bar-grow-y"
                      title={`${row.code} Active Pipeline: ${pipeLabel} (${formatEtbShort(row.pipeline)})`}
                      style={{
                        width: 18,
                        height: pipeH,
                        background: BRAND.lightBlue,
                        borderRadius: '5px 5px 0 0',
                        animationDelay: `${baseDelay + 60}ms`,
                      }}
                    />
                    <div
                      className="crm-bar-grow-y"
                      title={`${row.code} Signed Won: ${wonLabel} (${formatEtbShort(row.won)})`}
                      style={{
                        width: 18,
                        height: wonH,
                        background: BRAND.orange,
                        borderRadius: '5px 5px 0 0',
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
              color: BRAND.deepBlue,
              fontWeight: 700,
            }}
          >
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: BRAND.deepBlue }} />
                {chartMode === 'PCT' ? 'Quota (100%)' : 'Target Quota'}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: BRAND.lightBlue }} />
                Active Pipeline
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 2, background: BRAND.orange }} />
                Signed Won
              </span>
            </div>

            <span style={{ color: BRAND.textMuted, fontWeight: 600 }}>
              4 SBUs • {metrics.wonCount + metrics.activeCount} active/won deals
            </span>
          </div>
        </div>
      </section>

      {/* MODAL 1: SBU REVENUE QUOTAS EDITOR */}
      {showQuotaModal && (
        <div
          className="crm-modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(26, 45, 69, 0.76)',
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
              borderTop: `4px solid ${BRAND.orange}`,
              width: '100%',
              maxWidth: 500,
              padding: 24,
              boxShadow: '0 25px 50px rgba(26, 45, 69, 0.45)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
                🎯 Annual SBU Revenue Quotas (ETB)
              </h3>
              <button
                type="button"
                onClick={() => setShowQuotaModal(false)}
                style={{ background: BRAND.lightBlueTint, border: 'none', borderRadius: 6, width: 30, height: 30, fontSize: 16, color: BRAND.deepBlue, cursor: 'pointer' }}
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
                  background: BRAND.lightBlueTint,
                  border: `1px solid ${BRAND.lightBlueBorder}`,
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
            backgroundColor: 'rgba(26, 45, 69, 0.8)',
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
              borderTop: `5px solid ${BRAND.deepBlue}`,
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
                    background: BRAND.orange,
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
                borderBottom: `3px solid ${BRAND.deepBlue}`,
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
              <div style={{ padding: 12, background: BRAND.orangeTint, border: `1px solid ${BRAND.orangeBorder}`, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.orangeDark }}>SIGNED WON</div>
                <div style={{ fontSize: 17, fontWeight: 700, color: BRAND.orange, marginTop: 3, fontFamily: BRAND.fontHeading }}>
                  {formatEtbShort(metrics.wonValue)} ({metrics.realizedPct.toFixed(1)}%)
                </div>
              </div>
              <div style={{ padding: 12, background: BRAND.lightBlueTint, border: `1px solid ${BRAND.lightBlueBorder}`, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.lightBlue }}>ACTIVE PIPELINE</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3, fontFamily: BRAND.fontHeading }}>{formatEtbShort(metrics.activeValue)}</div>
              </div>
              <div style={{ padding: 12, background: BRAND.deepBlue, color: BRAND.white, borderRadius: 8 }}>
                <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.lightBlueBorder }}>WIN RATE / COVERAGE</div>
                <div style={{ fontSize: 17, fontWeight: 700, marginTop: 3, fontFamily: BRAND.fontHeading }}>
                  {metrics.trueWinRate}% • {metrics.coverageRatio.toFixed(2)}×
                </div>
              </div>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5, border: `1px solid ${BRAND.border}`, marginBottom: 16 }}>
              <thead>
                <tr style={{ background: BRAND.deepBlue, color: BRAND.white }}>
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
                      <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: BRAND.orangeDark }}>{formatEtbFull(r.won)}</td>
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