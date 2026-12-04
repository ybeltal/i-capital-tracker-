/**
 * THE i-CAPITAL AFRICA INSTITUTE — TRUE DECISION-BASED WIN RATE & STAGE VELOCITY
 * iCapGrid CRM • Strict 3-Color Brand Identity (#253E5E, #4A7DBC, #F78019).
 * Separates pending "Under Review" submissions from concluded decisions (Won + Lost).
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
  return 'active_prep'
}

export default function WinRateVelocityPanel({ selectedSbu = 'ALL' }) {
  const [deals, setDeals] = useState([])
  const [loading, setLoading] = useState(true)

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
        if (cat === 'won') return 5
        if (cat === 'lost') return 4
        if (cat === 'cancelled') return 3
        if (cat === 'under_review') return 2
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
    let activePrep = 0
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
      else activePrep += 1

      if (cat === 'active_prep' || cat === 'under_review') {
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

    const concluded = won + lost
    const winRatePct = concluded > 0 ? Math.round((won / concluded) * 100) : 0
    const avgDwell = dwellCount > 0 ? Math.round(dwellSum / dwellCount) : 0

    return {
      won,
      lost,
      cancelled,
      concluded,
      winRatePct,
      underReview,
      activePrep,
      avgDwell,
    }
  }, [deals, activeSbuFilter])

  if (loading) return null

  return (
    <section
      className="crm-hover-card"
      style={{
        background: BRAND.white,
        borderRadius: 14,
        padding: '18px 20px',
        border: `1px solid ${BRAND.border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
            📊 True Decision-Based Win Rate &amp; Stage Velocity
          </h3>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 2 }}>
            Separates pending &quot;Under Review&quot; submissions from concluded decisions (Won ÷ [Won + Lost]) to prevent metric distortion.
          </div>
        </div>

        <span
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            background: BRAND.lightBlueTint,
            color: BRAND.deepBlue,
            border: `1px solid ${BRAND.lightBlueBorder}`,
            padding: '4px 10px',
            borderRadius: 999,
          }}
        >
          Governance Formula: Won ÷ Concluded Bids
        </span>
      </div>

      <div
        className="crm-stagger-grid"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 12,
        }}
      >
        <div
          style={{
            background: BRAND.orangeTint,
            border: `1px solid ${BRAND.orangeBorder}`,
            borderRadius: 10,
            padding: '12px 14px',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.orangeDark, textTransform: 'uppercase' }}>
            True Decided Win Rate
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: BRAND.orange, marginTop: 4, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={stats.winRatePct} format={(v) => `${Math.round(v)}%`} />
          </div>
          <div style={{ fontSize: 11, color: BRAND.deepBlue, marginTop: 3, fontWeight: 600 }}>
            {stats.won} Won vs. {stats.lost} Lost ({stats.concluded} concluded)
          </div>
        </div>

        <div
          style={{
            background: BRAND.lightBlueTint,
            border: `1px solid ${BRAND.lightBlueBorder}`,
            borderRadius: 10,
            padding: '12px 14px',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.lightBlue, textTransform: 'uppercase' }}>
            Submitted / Under Review
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: BRAND.deepBlue, marginTop: 4, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={stats.underReview} />
          </div>
          <div style={{ fontSize: 11, color: BRAND.textMuted, marginTop: 3 }}>
            Excluded from win-rate denominator until client decision
          </div>
        </div>

        <div
          style={{
            background: BRAND.canvas,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 10,
            padding: '12px 14px',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.deepBlue, textTransform: 'uppercase' }}>
            Active TOR &amp; Drafting
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: BRAND.lightBlue, marginTop: 4, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={stats.activePrep} />
          </div>
          <div style={{ fontSize: 11, color: BRAND.textMuted, marginTop: 3 }}>
            Mandates currently in qualification &amp; proposal prep
          </div>
        </div>

        <div
          style={{
            background: BRAND.canvas,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 10,
            padding: '12px 14px',
          }}
        >
          <div style={{ fontSize: 10, fontWeight: 700, color: BRAND.deepBlue, textTransform: 'uppercase' }}>
            Avg. Stage Dwell Time
          </div>
          <div style={{ fontSize: 22, fontWeight: 700, color: BRAND.deepBlue, marginTop: 4, fontFamily: BRAND.fontHeading }}>
            <AnimatedNumber value={stats.avgDwell} format={(v) => `${Math.round(v)} Days`} />
          </div>
          <div style={{ fontSize: 11, color: BRAND.textMuted, marginTop: 3 }}>
            Average age across active open pipeline mandates
          </div>
        </div>
      </div>
    </section>
  )
}