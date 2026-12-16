/**
 * THE i-CAPITAL AFRICA INSTITUTE — WIN RATE PIE CHART & STAGE VELOCITY
 * iCapGrid CRM • Calm 3-Color Executive Visual Analytics (#253E5E, #4A7DBC, #F78019).
 * 1. Interactive SVG Pipeline Outcome Pie Chart (Signed Won, Under Review, In-Flight Prep, Lost)
 * 2. Animated SVG Win-Rate Donut Ring + 4-Node Stage Velocity & Dwell Timeline
 */

import React, { useState, useEffect, useMemo } from 'react'
import { supabase } from '../supabase'
import { BRAND } from '../brandTheme'
import { AnimatedNumber } from '../motion'

function normalizeSbuCode(raw) {
  const s = String(raw || '').toLowerCase().trim()
  if (!s || s === 'all') return 'INST'
  if (s === 'iip' || s.includes('invest')) return 'IIP'
  if (s === 'das' || s.includes('digital') || s.includes('ai')) return 'DAS'
  if (s === 'cbs' || s.includes('cross')) return 'CBS'
  return 'INST'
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

function classifyDeal(deal) {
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
  if (
    combined.includes('submit') ||
    combined.includes('review') ||
    combined.includes('evaluat') ||
    combined.includes('awaiting') ||
    combined.includes('3.')
  ) {
    return 'under_review'
  }
  if (
    combined.includes('draft') ||
    combined.includes('prep') ||
    combined.includes('writing') ||
    combined.includes('in progress') ||
    combined.includes('2.')
  ) {
    return 'drafting'
  }
  return 'tor_intake'
}

function polarToCartesian(cx, cy, radius, angleInDegrees) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0
  return {
    x: cx + radius * Math.cos(angleInRadians),
    y: cy + radius * Math.sin(angleInRadians),
  }
}

function describePieSlice(cx, cy, radius, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, radius, startAngle)
  const end = polarToCartesian(cx, cy, radius, endAngle)
  const largeArcFlag = endAngle - startAngle > 180 ? '1' : '0'
  return [
    'M', cx, cy,
    'L', start.x, start.y,
    'A', radius, radius, 0, largeArcFlag, 1, end.x, end.y,
    'Z',
  ].join(' ')
}

export default function WinRateVelocityPanel({ selectedSbu = 'ALL' }) {
  const [deals, setDeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeSlice, setActiveSlice] = useState('won') // 'won' | 'review' | 'inflight' | 'lost'

  useEffect(() => {
    let mounted = true
    async function load() {
      const [oppRes, propRes] = await Promise.allSettled([
        supabase.from('opportunities').select('*'),
        supabase.from('proposals').select('*'),
      ])
      if (!mounted) return

      const opps =
        oppRes.status === 'fulfilled' && Array.isArray(oppRes.value?.data)
          ? oppRes.value.data.filter((d) => !d.is_deleted)
          : []
      const props =
        propRes.status === 'fulfilled' && Array.isArray(propRes.value?.data)
          ? propRes.value.data.filter((d) => !d.is_deleted)
          : []

      const rank = (cat) => {
        if (cat === 'won') return 6
        if (cat === 'lost') return 5
        if (cat === 'cancelled') return 4
        if (cat === 'under_review') return 3
        if (cat === 'drafting') return 2
        return 1
      }

      const byKey = new Map()
      const standalone = []

      for (const item of [...props, ...opps]) {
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
          if (rank(classifyDeal(item)) > rank(classifyDeal(existing))) {
            byKey.set(key, item)
          }
        }
      }

      setDeals([...Array.from(byKey.values()), ...standalone])
      setLoading(false)
    }
    load()
    return () => {
      mounted = false
    }
  }, [])

  const activeSbuFilter =
    selectedSbu && selectedSbu !== 'ALL' ? normalizeSbuCode(selectedSbu) : 'ALL'

  const stats = useMemo(() => {
    let won = 0
    let lost = 0
    let cancelled = 0
    let underReview = 0
    let drafting = 0
    let torIntake = 0
    let dwellSum = 0
    let dwellCount = 0

    const scoped = deals.filter(
      (d) => activeSbuFilter === 'ALL' || normalizeSbuCode(d.sbu) === activeSbuFilter
    )

    const now = Date.now()
    for (const d of scoped) {
      const cat = classifyDeal(d)
      if (cat === 'won') won += 1
      else if (cat === 'lost') lost += 1
      else if (cat === 'cancelled') cancelled += 1
      else if (cat === 'under_review') underReview += 1
      else if (cat === 'drafting') drafting += 1
      else torIntake += 1

      if (cat === 'tor_intake' || cat === 'drafting' || cat === 'under_review') {
        const refDate = d.updated_at || d.created_at
        if (refDate) {
          const dt = new Date(refDate).getTime()
          if (!Number.isNaN(dt)) {
            const days = Math.max(1, Math.round((now - dt) / (1000 * 60 * 60 * 24)))
            dwellSum += days
            dwellCount += 1
          }
        }
      }
    }

    const activePrep = torIntake + drafting
    const concluded = won + lost
    const inFlightTotal = activePrep + underReview
    const winRatePct = concluded > 0 ? Math.round((won / concluded) * 100) : 0
    const avgDwell = dwellCount > 0 ? Math.round(dwellSum / dwellCount) : 0
    const totalPieDeals = won + underReview + activePrep + lost

    return {
      won,
      lost,
      cancelled,
      concluded,
      winRatePct,
      underReview,
      drafting,
      torIntake,
      activePrep,
      inFlightTotal,
      avgDwell,
      totalPieDeals,
    }
  }, [deals, activeSbuFilter])

  const pieSlices = useMemo(() => {
    const raw = [
      {
        id: 'won',
        label: 'Signed Won',
        count: stats.won,
        color: BRAND.orange,
        labelTextColor: BRAND.white,
        detail: `${stats.won} of ${stats.concluded} concluded mandates converted into signed contracts (${stats.winRatePct}% True Decision Win Rate).`,
      },
      {
        id: 'review',
        label: 'Submitted / Under Review',
        count: stats.underReview,
        color: BRAND.lightBlue,
        labelTextColor: BRAND.white,
        detail: `Submitted bids awaiting client evaluation. Excluded from the Win Rate denominator until formally decided.`,
      },
      {
        id: 'inflight',
        label: 'In-Flight Prep (TOR & Drafting)',
        count: stats.activePrep,
        color: '#C7DAF0',
        labelTextColor: BRAND.deepBlue,
        detail: `${stats.torIntake} in TOR / Go-No-Go + ${stats.drafting} in Proposal Drafting. Active pipeline not yet submitted.`,
      },
      {
        id: 'lost',
        label: 'Lost Decisions',
        count: stats.lost,
        color: BRAND.deepBlue,
        labelTextColor: BRAND.white,
        detail: `${stats.lost} concluded bid${stats.lost === 1 ? '' : 's'} not awarded. Combined with Signed Won (${stats.concluded} total) to calculate true win rate.`,
      },
    ]

    const total = stats.totalPieDeals
    let runningAngle = 0

    return raw.map((item) => {
      const pct = total > 0 ? (item.count / total) * 100 : 0
      const sweep = total > 0 ? (item.count / total) * 360 : 0
      const startAngle = runningAngle
      const endAngle = runningAngle + sweep
      runningAngle = endAngle

      return {
        ...item,
        pct,
        startAngle,
        endAngle,
        midAngle: startAngle + sweep / 2,
      }
    })
  }, [stats])

  if (loading) {
    return (
      <div
        style={{
          background: BRAND.white,
          borderRadius: 14,
          padding: 36,
          border: `1px solid ${BRAND.border}`,
          textAlign: 'center',
          color: BRAND.textMuted,
          fontSize: 12.5,
        }}
      >
        Rendering Win Rate Pie Chart &amp; Stage Velocity…
      </div>
    )
  }

  // Pie Chart geometry
  const pieCx = 108
  const pieCy = 108
  const pieR = 88
  const nonZeroSlices = pieSlices.filter((s) => s.count > 0)
  const currentInspector = pieSlices.find((s) => s.id === activeSlice) || pieSlices[0]

  // Donut Ring geometry (Right card)
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - Math.min(100, Math.max(0, stats.winRatePct)) / 100)

  const velocityNodes = [
    { step: '01', label: 'TOR / Intake', count: stats.torIntake, color: BRAND.lightBlue },
    { step: '02', label: 'Drafting', count: stats.drafting, color: BRAND.lightBlue },
    { step: '03', label: 'Under Review', count: stats.underReview, color: BRAND.deepBlue },
    { step: '04', label: 'Signed Win', count: stats.won, color: BRAND.orange },
  ]

  return (
    <section
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(390px, 1fr))',
        gap: 18,
      }}
    >
      {/* ====================================================================
          LEFT CARD: INTERACTIVE PIPELINE DECISION PIE CHART (SVG)
      ==================================================================== */}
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
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
              Pipeline Decision Mix (Pie Chart)
            </h3>
            <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 3 }}>
              Hover or click any slice to inspect bid share across concluded and open stages
            </div>
          </div>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              background: BRAND.canvas,
              color: BRAND.textMuted,
              border: `1px solid ${BRAND.border}`,
              padding: '3px 9px',
              borderRadius: 999,
            }}
          >
            {stats.totalPieDeals} Tracked Bids
          </span>
        </div>

        {/* Pie Chart + Interactive Legend Side-by-Side */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 20,
          }}
        >
          <div style={{ flex: '0 0 auto', margin: '0 auto' }}>
            <svg
              width="216"
              height="216"
              viewBox="0 0 216 216"
              role="img"
              aria-label="Pipeline Decision Pie Chart showing Signed Won, Submitted Under Review, In-Flight Prep, and Lost counts"
              style={{ overflow: 'visible', display: 'block' }}
            >
              {nonZeroSlices.length === 0 ? (
                <g>
                  <circle cx={pieCx} cy={pieCy} r={pieR} fill={BRAND.surfaceSubtle} stroke={BRAND.border} strokeWidth="1.5" />
                  <text
                    x={pieCx}
                    y={pieCy + 4}
                    textAnchor="middle"
                    fill={BRAND.textMuted}
                    fontSize="12"
                    fontWeight="600"
                    style={{ fontFamily: BRAND.fontBody }}
                  >
                    No deals
                  </text>
                </g>
              ) : nonZeroSlices.length === 1 ? (
                (() => {
                  const s = nonZeroSlices[0]
                  const isActive = activeSlice === s.id
                  return (
                    <g
                      onMouseEnter={() => setActiveSlice(s.id)}
                      onClick={() => setActiveSlice(s.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle
                        cx={pieCx}
                        cy={pieCy}
                        r={isActive ? pieR + 4 : pieR}
                        fill={s.color}
                        stroke={BRAND.white}
                        strokeWidth="2"
                        style={{ transition: 'r 0.2s ease' }}
                      />
                      <text
                        x={pieCx}
                        y={pieCy + 5}
                        textAnchor="middle"
                        fill={s.labelTextColor}
                        fontSize="15"
                        fontWeight="700"
                        style={{ fontFamily: BRAND.fontHeading, pointerEvents: 'none' }}
                      >
                        100%
                      </text>
                    </g>
                  )
                })()
              ) : (
                nonZeroSlices.map((s) => {
                  const isActive = activeSlice === s.id
                  const r = isActive ? pieR + 5 : pieR
                  const pathD = describePieSlice(pieCx, pieCy, r, s.startAngle, s.endAngle)
                  const labelPos = polarToCartesian(pieCx, pieCy, r * 0.62, s.midAngle)

                  return (
                    <g
                      key={s.id}
                      onMouseEnter={() => setActiveSlice(s.id)}
                      onClick={() => setActiveSlice(s.id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <path
                        d={pathD}
                        fill={s.color}
                        stroke={BRAND.white}
                        strokeWidth="2"
                        opacity={activeSlice && !isActive ? 0.84 : 1}
                        style={{ transition: 'all 0.2s ease' }}
                      />
                      {s.pct >= 9 && (
                        <text
                          x={labelPos.x}
                          y={labelPos.y + 4}
                          textAnchor="middle"
                          fill={s.labelTextColor}
                          fontSize="11.5"
                          fontWeight="700"
                          style={{ fontFamily: BRAND.fontBody, pointerEvents: 'none' }}
                        >
                          {Math.round(s.pct)}%
                        </text>
                      )}
                    </g>
                  )
                })
              )}
            </svg>
          </div>

          {/* Interactive Legend Rows */}
          <div style={{ flex: '1 1 185px', display: 'flex', flexDirection: 'column', gap: 7 }}>
            {pieSlices.map((s) => {
              const isActive = activeSlice === s.id
              return (
                <button
                  key={s.id}
                  type="button"
                  onMouseEnter={() => setActiveSlice(s.id)}
                  onClick={() => setActiveSlice(s.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '8px 10px',
                    borderRadius: 9,
                    border: `1px solid ${isActive ? BRAND.lightBlueBorder : BRAND.border}`,
                    background: isActive ? BRAND.lightBlueTint : BRAND.white,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: 3,
                        background: s.color,
                        flexShrink: 0,
                      }}
                    />
                    <span
                      style={{
                        fontSize: 11.5,
                        fontWeight: isActive ? 700 : 600,
                        color: BRAND.deepBlue,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {s.label}
                    </span>
                  </span>

                  <span style={{ fontSize: 11.5, fontWeight: 700, color: BRAND.deepBlue, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                    {s.count}{' '}
                    <span style={{ color: BRAND.textMuted, fontWeight: 600 }}>
                      ({s.pct.toFixed(0)}%)
                    </span>
                  </span>
                </button>
              )
            })}

            {stats.cancelled > 0 && (
              <div style={{ fontSize: 10.5, color: BRAND.textMuted, paddingLeft: 4 }}>
                • {stats.cancelled} Cancelled mandate{stats.cancelled === 1 ? '' : 's'} excluded
              </div>
            )}
          </div>
        </div>

        {/* Live Slice Inspector Caption */}
        <div
          style={{
            background: BRAND.canvas,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 10,
            padding: '10px 13px',
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 700, color: BRAND.deepBlue }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: currentInspector.color }} />
              {currentInspector.label}
            </span>
            <span style={{ fontSize: 12, fontWeight: 700, color: BRAND.deepBlue }}>
              {currentInspector.count} bids ({currentInspector.pct.toFixed(1)}%)
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, lineHeight: 1.45 }}>
            {currentInspector.detail}
          </div>
        </div>
      </div>

      {/* ====================================================================
          RIGHT CARD: WIN-RATE DONUT GAUGE + STAGE VELOCITY TIMELINE
      ==================================================================== */}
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
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
            Win-Rate Gauge &amp; Stage Velocity
          </h3>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 3 }}>
            Concluded conversion efficiency paired with active stage dwell pace
          </div>
        </div>

        {/* Top Half: Donut Ring + Concise Metric Breakdown */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 22,
            flexWrap: 'wrap',
            background: BRAND.canvas,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 12,
            padding: '14px 18px',
          }}
        >
          <div style={{ position: 'relative', width: 124, height: 124, flexShrink: 0 }}>
            <svg width="124" height="124" viewBox="0 0 124 124">
              <circle
                cx="62"
                cy="62"
                r={radius}
                fill="none"
                stroke={BRAND.border}
                strokeWidth="10"
              />
              <circle
                cx="62"
                cy="62"
                r={radius}
                fill="none"
                stroke={BRAND.orange}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                transform="rotate(-90 62 62)"
                style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontSize: 26, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading, lineHeight: 1 }}>
                <AnimatedNumber value={stats.winRatePct} format={(v) => `${Math.round(v)}%`} />
              </span>
              <span style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.textMuted, marginTop: 3, textTransform: 'uppercase' }}>
                Win Rate
              </span>
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 6 }}>
              <span style={{ color: BRAND.textMuted }}>Concluded Decisions</span>
              <strong style={{ color: BRAND.deepBlue }}>{stats.concluded} ({stats.won}W / {stats.lost}L)</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, borderBottom: `1px solid ${BRAND.border}`, paddingBottom: 6 }}>
              <span style={{ color: BRAND.textMuted }}>Avg. Open Stage Dwell</span>
              <strong style={{ color: BRAND.deepBlue }}>
                <AnimatedNumber value={stats.avgDwell} format={(v) => `${Math.round(v)} Days`} />
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
              <span style={{ color: BRAND.textMuted }}>Active Mandates In Flight</span>
              <strong style={{ color: BRAND.lightBlue }}>{stats.inFlightTotal} open</strong>
            </div>
          </div>
        </div>

        {/* Bottom Half: Horizontal 4-Stage Velocity Timeline */}
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 12 }}>
            Stage Progression &amp; Deal Distribution
          </div>

          <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 16,
                left: '12%',
                right: '12%',
                height: 2,
                background: BRAND.border,
                zIndex: 0,
              }}
            />

            {velocityNodes.map((node) => (
              <div
                key={node.step}
                style={{
                  position: 'relative',
                  zIndex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: '50%',
                    background: BRAND.white,
                    border: `2px solid ${node.count > 0 ? node.color : BRAND.border}`,
                    color: BRAND.deepBlue,
                    fontSize: 12.5,
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {node.count}
                </div>
                <div style={{ fontSize: 11, fontWeight: 600, color: BRAND.deepBlue, marginTop: 7 }}>
                  {node.label}
                </div>
                <div style={{ fontSize: 9.5, color: BRAND.textMuted, marginTop: 1 }}>
                  Stage {node.step}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}