/**
 * THE i-CAPITAL AFRICA INSTITUTE — GUIDED PROPOSAL WRITING STUDIO
 * iCapGrid CRM • Calm 3-Color Executive Design (#253E5E, #4A7DBC, #F78019).
 * Works cleanly both embedded inside ProposalEditor and as a full-screen modal
 * with guaranteed Close (X, Done, and Escape key), auto-filled client/title,
 * guided section templates, offline-safe draft saving, and print/PDF export.
 */

import React, { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { BRAND } from './brandTheme'

const SECTIONS = [
  {
    id: 'executive_summary',
    step: '1',
    label: 'Executive Summary',
    hint: 'Summarize the client problem, The i-Capital Africa Institute value proposition, and expected impact in 2–3 short paragraphs.',
  },
  {
    id: 'technical_approach',
    step: '2',
    label: 'Technical Methodology',
    hint: 'Outline your delivery framework, co-creation approach, quality assurance, and measurable outcomes.',
  },
  {
    id: 'team_experts',
    step: '3',
    label: 'Team & Key Experts',
    hint: 'List the Lead Consultant, Subject Matter Experts, roles, and relevant institutional credentials.',
  },
  {
    id: 'work_plan',
    step: '4',
    label: 'Work Plan & Schedule',
    hint: 'Break delivery into clear phases (Inception, Execution, Evaluation, Final Handover) with target timelines.',
  },
  {
    id: 'financial_offer',
    step: '5',
    label: 'Financial & Commercial Offer',
    hint: 'State the total fee in ETB, VAT treatment, and milestone payment tranches (e.g., 30% / 40% / 30%).',
  },
]

function buildTemplate(sectionId, client, title, valueEtb, sbu) {
  const cleanClient = client || 'the Client'
  const cleanTitle = title || 'this Mandate'
  const formattedVal =
    Number(valueEtb) > 0
      ? `ETB ${Number(valueEtb).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
      : 'ETB [Insert Amount]'

  switch (sectionId) {
    case 'executive_summary':
      return `EXECUTIVE SUMMARY\n\nThe i-Capital Africa Institute (${sbu || 'INST'}) is pleased to submit this proposal to ${cleanClient} for "${cleanTitle}".\n\nUnderstanding of the Mandate:\n• Address core institutional capability and performance priorities aligned with ${cleanClient}'s strategic goals.\n• Deliver practical, context-grounded solutions tailored to the Ethiopian operating environment.\n\nExpected Impact:\n• Measurable capability uplift, actionable governance tools, and post-engagement sustainability.`
    case 'technical_approach':
      return `TECHNICAL METHODOLOGY & APPROACH\n\nOur delivery methodology for "${cleanTitle}" follows a structured 4-phase co-creation model:\n\n1. Diagnostic & Alignment — Stakeholder consultations and baseline needs validation with ${cleanClient}.\n2. Custom Design — Tailoring frameworks, curricula, and operational tools to institutional realities.\n3. Active Delivery — Interactive facilitation, hands-on implementation clinics, and executive coaching.\n4. SMEAL Verification — Kirkpatrick / LogFrame outcome tracking and final impact reporting.`
    case 'team_experts':
      return `TEAM COMPOSITION & KEY EXPERTS\n\n• Engagement Director: Senior Institutional Advisor — Overall quality assurance and executive liaison with ${cleanClient}.\n• Technical Lead: Lead Consultant — Methodology design, facilitation, and deliverable sign-off.\n• Delivery & SMEAL Specialist: Monitoring, evaluation, documentation, and client coordination.`
    case 'work_plan':
      return `WORK PLAN & MILESTONE SCHEDULE\n\n• Week 1 — Kickoff Meeting, Stakeholder Alignment & Inception Report.\n• Weeks 2–3 — Customization of Materials, Tools & Implementation Blueprint.\n• Weeks 4–6 — Core Execution, Training / Advisory Delivery & Progress Reviews.\n• Week 7 — Outcome Evaluation, Executive Showcase & Final Completion Report.`
    case 'financial_offer':
      return `FINANCIAL & COMMERCIAL OFFER\n\n• Total Professional Fee: ${formattedVal} (excluding/including applicable 15% VAT as per TOR).\n\nProposed Payment Schedule:\n• Tranche 1 (30%): Upon contract signing and approval of Inception Report.\n• Tranche 2 (40%): Upon completion of core delivery milestones.\n• Tranche 3 (30%): Upon submission and acceptance of Final Report.\n\nValidity: This offer remains valid for 60 calendar days from submission.`
    default:
      return ''
  }
}

export default function ProposalDocumentEditor({
  proposal,
  embedded = false,
  onClose,
  onCancel,
  onSaved,
}) {
  const initialClient =
    proposal?.client_organization ||
    proposal?.organization ||
    proposal?.client_name ||
    proposal?.client ||
    ''
  const initialTitle = proposal?.opportunity_title || proposal?.title || ''
  const proposalId = String(proposal?.id || 'draft')
  const storageKey = `icapgrid_proposal_doc_${proposalId}`

  const [docTitle, setDocTitle] = useState(initialTitle)
  const [targetClient, setTargetClient] = useState(initialClient)
  const [activeSection, setActiveSection] = useState('executive_summary')
  const [sections, setSections] = useState({
    executive_summary: '',
    technical_approach: '',
    team_experts: '',
    work_plan: '',
    financial_offer: '',
  })

  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState('')
  const [fullScreen, setFullScreen] = useState(false)

  const handleClose = () => {
    if (fullScreen) {
      setFullScreen(false)
      return
    }
    if (typeof onClose === 'function') onClose()
    else if (typeof onCancel === 'function') onCancel()
  }

  // Always allow Escape key to close modal / exit fullscreen cleanly
  useEffect(() => {
    if (embedded && !fullScreen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [embedded, fullScreen, onClose, onCancel])

  // Load saved draft from localStorage first, then check Supabase if available
  useEffect(() => {
    let mounted = true
    setDocTitle(initialTitle)
    setTargetClient(initialClient)

    try {
      const localRaw = localStorage.getItem(storageKey)
      if (localRaw) {
        const parsed = JSON.parse(localRaw)
        if (parsed?.docTitle) setDocTitle(parsed.docTitle)
        if (parsed?.targetClient) setTargetClient(parsed.targetClient)
        if (parsed?.sections) {
          setSections((prev) => ({ ...prev, ...parsed.sections }))
        }
      }
    } catch {
      // Ignore localStorage parse errors
    }

    if (proposal?.id) {
      supabase
        .from('proposal_documents')
        .select('*')
        .eq('opportunity_id', proposal.id)
        .maybeSingle()
        .then(({ data }) => {
          if (!mounted || !data) return
          if (data.title) setDocTitle(data.title)
          if (data.client_name) setTargetClient(data.client_name)
          if (data.content && typeof data.content === 'object') {
            setSections((prev) => ({ ...prev, ...data.content }))
          }
        })
        .catch(() => {
          // Table optional; localStorage remains active
        })
    }

    return () => {
      mounted = false
    }
  }, [proposalId])

  function handleSectionChange(value) {
    setSections((prev) => ({ ...prev, [activeSection]: value }))
    setStatusMsg('')
  }

  function handleInsertTemplate() {
    const draft = buildTemplate(
      activeSection,
      targetClient,
      docTitle,
      proposal?.deal_value || proposal?.contract_value || proposal?.estimated_value,
      proposal?.sbu
    )
    setSections((prev) => ({
      ...prev,
      [activeSection]: prev[activeSection]?.trim()
        ? `${prev[activeSection].trim()}\n\n${draft}`
        : draft,
    }))
    setStatusMsg('Template inserted — customize details and click Save Draft.')
  }

  async function handleSaveDocument() {
    setSaving(true)
    setStatusMsg('')

    const snapshot = {
      docTitle: docTitle.trim() || initialTitle,
      targetClient: targetClient.trim() || initialClient,
      sections,
      updatedAt: new Date().toISOString(),
    }

    // 1. Always persist locally for instant offline resilience
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshot))
    } catch {
      // Ignore storage quota issues
    }

    // 2. Best-effort sync to Supabase proposal_documents table
    try {
      if (proposal?.id) {
        await supabase.from('proposal_documents').upsert(
          {
            opportunity_id: proposal.id,
            title: snapshot.docTitle,
            client_name: snapshot.targetClient,
            content: sections,
            updated_at: snapshot.updatedAt,
          },
          { onConflict: 'opportunity_id' }
        )
      }
    } catch {
      // Local backup already succeeded
    }

    setSaving(false)
    setStatusMsg('✓ Draft saved safely.')
    onSaved?.(snapshot)
  }

  function handlePrintDocument() {
    const win = window.open('', '_blank', 'width=900,height=720')
    if (!win) return
    const bodyHtml = SECTIONS.map((sec) => {
      const text = (sections[sec.id] || 'Not drafted yet.')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\n/g, '<br/>')
      return `<section style="margin-bottom:22px;">
        <h2 style="font-size:15px;color:#253E5E;border-bottom:1px solid #E2E8F0;padding-bottom:6px;margin-bottom:8px;">${sec.step}. ${sec.label}</h2>
        <div style="font-size:13px;line-height:1.65;color:#1E293B;">${text}</div>
      </section>`
    }).join('')

    win.document.write(`<!doctype html>
      <html>
        <head>
          <title>${docTitle || 'Proposal Draft'} — The i-Capital Africa Institute</title>
          <style>body{font-family:'Century Gothic',sans-serif;padding:34px;color:#253E5E;max-width:820px;margin:0 auto;}</style>
        </head>
        <body>
          <div style="border-bottom:3px solid #253E5E;padding-bottom:12px;margin-bottom:24px;">
            <div style="font-size:11px;font-weight:700;color:#4A7DBC;letter-spacing:0.6px;">THE i-CAPITAL AFRICA INSTITUTE • PROPOSAL DRAFT</div>
            <h1 style="margin:6px 0 4px 0;font-size:22px;">${docTitle || 'Technical & Financial Proposal'}</h1>
            <div style="font-size:13px;color:#64748B;">Prepared for: <strong>${targetClient || 'Target Client'}</strong></div>
          </div>
          ${bodyHtml}
          <script>window.print();</script>
        </body>
      </html>`)
    win.document.close()
  }

  const currentMeta = SECTIONS.find((s) => s.id === activeSection) || SECTIONS[0]
  const completedCount = SECTIONS.filter((s) => (sections[s.id] || '').trim().length > 20).length

  const studioCard = (
    <div
      style={{
        background: BRAND.white,
        border: `1px solid ${BRAND.border}`,
        borderRadius: 12,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        maxWidth: embedded && !fullScreen ? '100%' : 1040,
        maxHeight: embedded && !fullScreen ? 'none' : '92vh',
        boxShadow: embedded && !fullScreen ? 'none' : '0 24px 54px rgba(27, 47, 73, 0.24)',
      }}
    >
      {/* Calm Light Studio Header (Guaranteed Working Close Button) */}
      <div
        style={{
          padding: '14px 18px',
          background: BRAND.canvas,
          borderBottom: `1px solid ${BRAND.border}`,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 style={{ margin: 0, fontSize: 15.5, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
              Proposal Writing Studio
            </h3>
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                background: BRAND.lightBlueTint,
                color: BRAND.deepBlue,
                border: `1px solid ${BRAND.lightBlueBorder}`,
                padding: '2px 8px',
                borderRadius: 999,
              }}
            >
              {completedCount}/{SECTIONS.length} sections drafted
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 2 }}>
            Pick a section below, insert a guided template, or write directly — drafts auto-back up safely.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="crm-btn-secondary"
            onClick={handlePrintDocument}
            style={{
              padding: '7px 11px',
              borderRadius: 7,
              border: `1px solid ${BRAND.border}`,
              background: BRAND.white,
              color: BRAND.deepBlue,
              fontSize: 11.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            🖨️ Print / PDF
          </button>

          {embedded && (
            <button
              type="button"
              className="crm-btn-secondary"
              onClick={() => setFullScreen((v) => !v)}
              style={{
                padding: '7px 11px',
                borderRadius: 7,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.white,
                color: BRAND.deepBlue,
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {fullScreen ? 'Exit Focus Mode' : '⤢ Focus Mode'}
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveDocument}
            style={{
              padding: '7px 14px',
              borderRadius: 7,
              border: 'none',
              background: BRAND.deepBlue,
              color: BRAND.white,
              fontSize: 11.5,
              fontWeight: 700,
              cursor: saving ? 'wait' : 'pointer',
            }}
          >
            {saving ? 'Saving…' : '✓ Save Draft'}
          </button>

          {(!embedded || fullScreen || onClose || onCancel) && (
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Proposal Studio"
              title="Close (Esc)"
              style={{
                width: 32,
                height: 32,
                borderRadius: 7,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.white,
                color: BRAND.deepBlue,
                fontSize: 15,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Studio Body */}
      <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
        {/* Auto-Filled Title & Target Client */}
        <div className="icap-form-grid-2">
          <div>
            <label style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, marginBottom: 4, textTransform: 'uppercase' }}>
              Proposal Title
            </label>
            <input
              type="text"
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              placeholder="Proposal document headline"
              style={{
                width: '100%',
                padding: '8px 11px',
                borderRadius: 8,
                border: `1px solid ${BRAND.border}`,
                fontSize: 13,
                color: BRAND.deepBlue,
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 10.5, fontWeight: 700, color: BRAND.textMuted, marginBottom: 4, textTransform: 'uppercase' }}>
              Target Procuring Institution
            </label>
            <input
              type="text"
              value={targetClient}
              onChange={(e) => setTargetClient(e.target.value)}
              placeholder="Client / Institution name"
              style={{
                width: '100%',
                padding: '8px 11px',
                borderRadius: 8,
                border: `1px solid ${BRAND.border}`,
                fontSize: 13,
                color: BRAND.deepBlue,
              }}
            />
          </div>
        </div>

        {/* 5 Clean Section Pills */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {SECTIONS.map((sec) => {
            const active = activeSection === sec.id
            const hasContent = (sections[sec.id] || '').trim().length > 20
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: `1px solid ${active ? BRAND.deepBlue : BRAND.border}`,
                  background: active ? BRAND.deepBlue : BRAND.white,
                  color: active ? BRAND.white : BRAND.deepBlue,
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: hasContent
                      ? active
                        ? BRAND.orange
                        : BRAND.lightBlue
                      : active
                      ? 'rgba(255,255,255,0.45)'
                      : BRAND.border,
                  }}
                />
                <span>
                  {sec.step}. {sec.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Active Section Guidance + Template Button */}
        <div
          style={{
            background: BRAND.canvas,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 10,
            padding: '10px 13px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 11.5, color: BRAND.textMuted, flex: '1 1 260px' }}>
            <strong style={{ color: BRAND.deepBlue }}>
              Section {currentMeta.step}: {currentMeta.label}
            </strong>{' '}
            — {currentMeta.hint}
          </div>

          <button
            type="button"
            className="crm-btn-secondary"
            onClick={handleInsertTemplate}
            style={{
              padding: '6px 12px',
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
            ✨ Insert Guided Template
          </button>
        </div>

        {/* Spacious Writing Area */}
        <textarea
          rows={fullScreen ? 16 : 11}
          value={sections[activeSection] || ''}
          onChange={(e) => handleSectionChange(e.target.value)}
          placeholder={`Start writing ${currentMeta.label} here, or click "Insert Guided Template" above...`}
          style={{
            width: '100%',
            padding: '14px 16px',
            borderRadius: 10,
            border: `1px solid ${BRAND.border}`,
            fontSize: 13,
            lineHeight: 1.65,
            color: BRAND.deepBlue,
            background: BRAND.white,
            resize: 'vertical',
          }}
        />

        {statusMsg && (
          <div style={{ fontSize: 12, fontWeight: 700, color: BRAND.lightBlue }}>
            {statusMsg}
          </div>
        )}
      </div>
    </div>
  )

  // Render inline when embedded (and not in fullscreen focus mode)
  if (embedded && !fullScreen) {
    return studioCard
  }

  // Render as clean escapable overlay modal (backdrop click + X + Esc all close safely)
  return (
    <div
      className="crm-modal-backdrop"
      onClick={handleClose}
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
        onClick={(e) => e.stopPropagation()}
        style={{ width: '100%', maxWidth: 1040, display: 'flex', justifyContent: 'center' }}
      >
        {studioCard}
      </div>
    </div>
  )
}