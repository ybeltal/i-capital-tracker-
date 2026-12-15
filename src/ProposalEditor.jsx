/**
 * THE i-CAPITAL AFRICA INSTITUTE — SIMPLE 3-TAB PROPOSAL WORKSPACE (ProposalEditor)
 * iCapGrid CRM • Calm 3-Color Executive Design (#253E5E, #4A7DBC, #F78019).
 * Replaces confusing nested popups with:
 * - Always-visible Back & Close controls
 * - 1-Click Stage Stepper (TOR -> Drafting -> Submitted -> Shortlisted -> Won / Lost)
 * - 3 Clean Tabs: 1. Deal Details | 2. Proposal Writing Studio | 3. Follow-Ups
 */

import React, { useState, useEffect } from 'react'
import { supabase } from './supabase'
import { BRAND } from './brandTheme'
import { useLiquidIndicator } from './motion'
import ProposalDocumentEditor from './ProposalDocumentEditor'

const STAGE_STEPS = [
  { id: 's1', label: '1. TOR & Go/No-Go', short: '1. TOR', prob: 20, status: 'Active' },
  { id: 's2', label: '2. Proposal Drafting', short: '2. Drafting', prob: 40, status: 'Active' },
  { id: 's3', label: '3. Submitted / Review', short: '3. Submitted', prob: 60, status: 'Active' },
  { id: 's4', label: '4. Shortlisted / Defense', short: '4. Shortlisted', prob: 80, status: 'Active' },
  { id: 's5', label: '5. Won / Signed', short: '5. Won', prob: 100, status: 'Won' },
]

const SBU_OPTIONS = [
  'The i-Capital Institute',
  'Investment Partners (IIP)',
  'Digital & AI Solutions (DAS)',
  'Cross Border Solutions (CBS)',
]

function parseNumberSafe(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0
  if (val === null || val === undefined) return 0
  const cleaned = String(val).replace(/[^0-9.-]/g, '')
  const num = parseFloat(cleaned)
  return Number.isFinite(num) ? num : 0
}

function getInitialValue(p) {
  const keys = ['awarded_value', 'contract_value', 'deal_value', 'estimated_value', 'value']
  for (const k of keys) {
    const n = parseNumberSafe(p?.[k])
    if (n > 0) return String(n)
  }
  return ''
}

function detectStageStep(p) {
  const text = `${p?.stage || ''} ${p?.status || ''}`.toLowerCase()
  if (text.includes('cancel') || text.includes('withdraw') || text.includes('no-go')) return 'cancelled'
  if (text.includes('lost') || text.includes('reject')) return 'lost'
  if (text.includes('won') || text.includes('signed') || text.includes('awarded')) return 's5'
  if (text.includes('shortlist') || text.includes('defense') || text.includes('negotiat')) return 's4'
  if (text.includes('submit') || text.includes('review') || text.includes('evaluat')) return 's3'
  if (text.includes('draft') || text.includes('prep')) return 's2'
  return 's1'
}

// Column-safe update so saving never breaks on optional schema differences
async function safeUpdateRow(table, id, rawPayload) {
  const payload = { ...rawPayload }
  for (let attempt = 0; attempt < 10; attempt++) {
    const { data, error } = await supabase.from(table).update(payload).eq('id', id).select()
    if (!error) return { data, error: null }

    const msg = error.message || ''
    const pgrstMatch = msg.match(/Could not find the '([^']+)' column/i)
    const pgMatch = msg.match(/column "([^"]+)" of relation/i)
    const badCol = pgrstMatch?.[1] || pgMatch?.[1]

    if (badCol && Object.prototype.hasOwnProperty.call(payload, badCol)) {
      delete payload[badCol]
      continue
    }
    return { data: null, error }
  }
  return { data: null, error: { message: 'Could not update proposal record.' } }
}

async function safeInsertFollowUp(rawPayload) {
  const payload = { ...rawPayload }
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await supabase.from('follow_up_logs').insert([payload]).select()
    if (!error) return { data, error: null }
    const msg = error.message || ''
    const badCol =
      msg.match(/Could not find the '([^']+)' column/i)?.[1] ||
      msg.match(/column "([^"]+)" of relation/i)?.[1]
    if (badCol && Object.prototype.hasOwnProperty.call(payload, badCol)) {
      delete payload[badCol]
      continue
    }
    return { data: null, error }
  }
  return { data: null, error: { message: 'Could not save follow-up.' } }
}

export default function ProposalEditor({
  proposal,
  userProfile,
  effectiveRole,
  isSuperAdmin,
  onRefresh,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('details') // 'details' | 'studio' | 'followups'
  const tabMotion = useLiquidIndicator(activeTab, [], { radius: 7 })

  // Editable Deal Fields
  const [clientOrg, setClientOrg] = useState(
    proposal?.client_organization || proposal?.organization || proposal?.client_name || proposal?.client || ''
  )
  const [title, setTitle] = useState(proposal?.opportunity_title || proposal?.title || '')
  const [sbu, setSbu] = useState(proposal?.sbu || 'The i-Capital Institute')
  const [stageKey, setStageKey] = useState(() => detectStageStep(proposal))
  const [dealValue, setDealValue] = useState(() => getInitialValue(proposal))
  const [probability, setProbability] = useState(() => {
    if (Number(proposal?.probability) > 0) return Number(proposal.probability)
    const st = STAGE_STEPS.find((s) => s.id === detectStageStep(proposal))
    return st ? st.prob : 20
  })
  const [deadline, setDeadline] = useState(
    (proposal?.submission_deadline || proposal?.deadline || '').slice(0, 10)
  )
  const [goNoGo, setGoNoGo] = useState(proposal?.go_no_go || 'Approved (Go)')
  const [owner, setOwner] = useState(
    proposal?.owner || proposal?.proposal_owner || userProfile?.full_name || userProfile?.email || ''
  )
  const [documentLink, setDocumentLink] = useState(proposal?.document_link || '')
  const [notes, setNotes] = useState(proposal?.notes || '')

  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [feedback, setFeedback] = useState({ type: '', text: '' })

  // Follow-ups state
  const [followUps, setFollowUps] = useState([])
  const [loadingFollowUps, setLoadingFollowUps] = useState(false)
  const [fuTitle, setFuTitle] = useState('')
  const [fuDate, setFuDate] = useState(() =>
    new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  )
  const [fuNotes, setFuNotes] = useState('')
  const [savingFu, setSavingFu] = useState(false)

  const hasSuperAdmin =
    typeof isSuperAdmin === 'boolean'
      ? isSuperAdmin
      : (effectiveRole || userProfile?.role) === 'admin'

  const sourceTable = proposal?._sourceTable || 'opportunities'
  const dealCode =
    proposal?.proposal_code ||
    proposal?.opportunity_code ||
    proposal?.lead_code ||
    `OPP-${String(proposal?.id || '').slice(0, 6).toUpperCase()}`

  useEffect(() => {
    if (activeTab === 'followups') loadRelatedFollowUps()
  }, [activeTab])

  async function loadRelatedFollowUps() {
    setLoadingFollowUps(true)
    const { data } = await supabase
      .from('follow_up_logs')
      .select('*')
      .order('due_date', { ascending: true })

    const cleanClient = clientOrg.trim().toLowerCase()
    const cleanTitle = title.trim().toLowerCase()
    const matched = (data || []).filter((f) => {
      const hay = `${f.title || ''} ${f.client_name || ''} ${f.client_organization || ''} ${f.notes || ''}`.toLowerCase()
      return (cleanClient && hay.includes(cleanClient)) || (cleanTitle && hay.includes(cleanTitle))
    })
    setFollowUps(matched)
    setLoadingFollowUps(false)
  }

  function handleSelectStage(nextKey) {
    setStageKey(nextKey)
    const matched = STAGE_STEPS.find((s) => s.id === nextKey)
    if (matched) setProbability(matched.prob)
    else if (nextKey === 'lost' || nextKey === 'cancelled') setProbability(0)
    setFeedback({ type: '', text: '' })
  }

  function getStageLabelAndStatus(key) {
    if (key === 'lost') return { stage: 'Lost / Unsuccessful', status: 'Lost' }
    if (key === 'cancelled') return { stage: 'Cancelled / No-Go', status: 'Cancelled' }
    const step = STAGE_STEPS.find((s) => s.id === key) || STAGE_STEPS[0]
    return { stage: step.label, status: step.status }
  }

  async function handleSaveChanges(e) {
    e?.preventDefault()
    if (!proposal?.id || saving) return

    setSaving(true)
    setFeedback({ type: '', text: '' })

    try {
      const { stage, status } = getStageLabelAndStatus(stageKey)
      const numericVal = parseNumberSafe(dealValue)

      const payload = {
        client: clientOrg.trim(),
        client_organization: clientOrg.trim(),
        title: title.trim(),
        opportunity_title: title.trim(),
        sbu,
        stage,
        status,
        deal_value: numericVal,
        estimated_value: numericVal,
        contract_value: stageKey === 's5' ? numericVal : undefined,
        probability: Number(probability) || 0,
        deadline: deadline || null,
        submission_deadline: deadline || null,
        go_no_go: goNoGo,
        owner: owner.trim() || null,
        document_link: documentLink.trim() || null,
        notes: notes.trim() || null,
        updated_at: new Date().toISOString(),
      }
      if (payload.contract_value === undefined) delete payload.contract_value

      let res = await safeUpdateRow(sourceTable, proposal.id, payload)
      if (!res.error && (!res.data || res.data.length === 0)) {
        const fallbackTable = sourceTable === 'proposals' ? 'opportunities' : 'proposals'
        res = await safeUpdateRow(fallbackTable, proposal.id, payload)
      }
      if (res.error) throw new Error(res.error.message)

      setFeedback({ type: 'success', text: '✓ Proposal changes saved cleanly.' })
      onRefresh?.()
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Could not save changes.' })
    } finally {
      setSaving(false)
    }
  }

  async function handleArchiveDelete() {
    if (!proposal?.id || !hasSuperAdmin) return
    if (!window.confirm(`Move "${clientOrg} — ${title}" to the Admin Recovery Bin?`)) return
    setDeleting(true)
    const { error } = await safeUpdateRow(sourceTable, proposal.id, { is_deleted: true })
    setDeleting(false)
    if (error) {
      setFeedback({ type: 'error', text: error.message })
      return
    }
    onRefresh?.()
    onClose?.()
  }

  async function handleAddFollowUp(e) {
    e.preventDefault()
    if (!fuTitle.trim() || savingFu) return
    setSavingFu(true)
    const res = await safeInsertFollowUp({
      title: `${fuTitle.trim()} — ${clientOrg.trim()}`,
      client_name: clientOrg.trim(),
      client_organization: clientOrg.trim(),
      sbu,
      due_date: fuDate || null,
      scheduled_date: fuDate || null,
      action_type: 'Proposal Follow-Up',
      status: 'Pending',
      notes: fuNotes.trim() || `Linked to ${dealCode} (${title.trim()})`,
    })
    setSavingFu(false)
    if (!res.error) {
      setFuTitle('')
      setFuNotes('')
      await loadRelatedFollowUps()
      onRefresh?.()
    }
  }

  const labelStyle = {
    display: 'block',
    fontSize: 11,
    fontWeight: 700,
    color: BRAND.deepBlue,
    marginBottom: 4,
  }

  const inputStyle = {
    width: '100%',
    padding: '9px 11px',
    borderRadius: 8,
    border: `1px solid ${BRAND.border}`,
    fontSize: 13,
    color: BRAND.deepBlue,
    background: BRAND.white,
  }

  return (
    <div className="crm-page-enter" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 1. CLEAN WORKSPACE HEADER (BACK + TITLE + SAVE + X) */}
      <div
        style={{
          background: BRAND.white,
          border: `1px solid ${BRAND.border}`,
          borderRadius: 14,
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
            <button
              type="button"
              className="crm-btn-secondary"
              onClick={() => onClose?.()}
              style={{
                padding: '7px 12px',
                borderRadius: 8,
                border: `1px solid ${BRAND.border}`,
                background: BRAND.canvas,
                color: BRAND.deepBlue,
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              ← Back
            </button>

            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    background: BRAND.lightBlueTint,
                    color: BRAND.deepBlue,
                    border: `1px solid ${BRAND.lightBlueBorder}`,
                    padding: '2px 7px',
                    borderRadius: 5,
                  }}
                >
                  {dealCode}
                </span>
                <span style={{ fontSize: 11.5, color: BRAND.textMuted, fontWeight: 600 }}>
                  {clientOrg || 'Institutional Client'}
                </span>
              </div>
              <h2
                style={{
                  margin: '4px 0 0 0',
                  fontSize: 19,
                  fontWeight: 700,
                  color: BRAND.deepBlue,
                  fontFamily: BRAND.fontHeading,
                  lineHeight: 1.25,
                }}
              >
                {title || 'Untitled Proposal Mandate'}
              </h2>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveChanges}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: 'none',
                background: BRAND.deepBlue,
                color: BRAND.white,
                fontSize: 12,
                fontWeight: 700,
                cursor: saving ? 'wait' : 'pointer',
              }}
            >
              {saving ? 'Saving…' : '✓ Save Changes'}
            </button>

            <button
              type="button"
              className="crm-btn-secondary"
              onClick={() => onClose?.()}
              aria-label="Close proposal workspace"
              title="Close Workspace"
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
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
          </div>
        </div>

        {/* 1-Click Pipeline Stage Stepper */}
        <div
          style={{
            paddingTop: 12,
            borderTop: `1px solid ${BRAND.border}`,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {STAGE_STEPS.map((st) => {
              const active = stageKey === st.id
              const isWon = st.id === 's5'
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => handleSelectStage(st.id)}
                  style={{
                    padding: '6px 11px',
                    borderRadius: 999,
                    border: `1px solid ${
                      active ? (isWon ? BRAND.orange : BRAND.deepBlue) : BRAND.border
                    }`,
                    background: active
                      ? isWon
                        ? BRAND.orangeTint
                        : BRAND.deepBlue
                      : BRAND.canvas,
                    color: active
                      ? isWon
                        ? BRAND.orangeDark
                        : BRAND.white
                      : BRAND.textMuted,
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {st.short}
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', gap: 6 }}>
            {[
              { id: 'lost', label: 'Mark Lost' },
              { id: 'cancelled', label: 'Cancelled' },
            ].map((end) => {
              const active = stageKey === end.id
              return (
                <button
                  key={end.id}
                  type="button"
                  onClick={() => handleSelectStage(end.id)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 999,
                    border: `1px solid ${active ? BRAND.orangeBorder : BRAND.border}`,
                    background: active ? BRAND.orangeTint : BRAND.white,
                    color: active ? BRAND.orangeDark : BRAND.textMuted,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {end.label}
                </button>
              )
            })}
          </div>
        </div>

        {feedback.text && (
          <div
            role="status"
            style={{
              padding: '9px 12px',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 700,
              background: feedback.type === 'error' ? BRAND.orangeTint : BRAND.lightBlueTint,
              border: `1px solid ${
                feedback.type === 'error' ? BRAND.orangeBorder : BRAND.lightBlueBorder
              }`,
              color: BRAND.deepBlue,
            }}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* 2. SIMPLE 3-TAB SWITCHER */}
      <div
        ref={tabMotion.containerRef}
        style={{
          position: 'relative',
          display: 'inline-flex',
          alignSelf: 'flex-start',
          flexWrap: 'wrap',
          background: BRAND.surfaceSubtle,
          border: `1px solid ${BRAND.border}`,
          borderRadius: 10,
          padding: 3,
          gap: 3,
        }}
      >
        <div
          ref={tabMotion.indicatorRef}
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
          { id: 'details', label: '1. Deal Details' },
          { id: 'studio', label: '2. Proposal Writing Studio' },
          { id: 'followups', label: `3. Follow-Ups (${followUps.length})` },
        ].map((t) => {
          const active = activeTab === t.id
          return (
            <button
              key={t.id}
              ref={tabMotion.registerItem(t.id)}
              type="button"
              onClick={() => setActiveTab(t.id)}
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

      {/* 3. TAB CONTENT */}
      {activeTab === 'details' && (
        <form
          onSubmit={handleSaveChanges}
          className="crm-page-enter"
          style={{
            background: BRAND.white,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 14,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div className="icap-form-grid-2">
            <div>
              <label style={labelStyle}>Client / Procuring Institution *</label>
              <input
                type="text"
                required
                value={clientOrg}
                onChange={(e) => setClientOrg(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Strategic SBU *</label>
              <select value={sbu} onChange={(e) => setSbu(e.target.value)} style={inputStyle}>
                {SBU_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label style={labelStyle}>Proposal / Mandate Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div className="icap-form-grid-3">
            <div>
              <label style={labelStyle}>Deal Value (ETB)</label>
              <input
                type="number"
                min="0"
                value={dealValue}
                onChange={(e) => setDealValue(e.target.value)}
                placeholder="e.g., 2500000"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Submission Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Win Probability (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={probability}
                onChange={(e) => setProbability(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          <div className="icap-form-grid-3">
            <div>
              <label style={labelStyle}>Proposal Lead / Owner</label>
              <input
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Go / No-Go Decision</label>
              <select value={goNoGo} onChange={(e) => setGoNoGo(e.target.value)} style={inputStyle}>
                <option value="Approved (Go)">Approved (Go)</option>
                <option value="Pending Review">Pending Review</option>
                <option value="No-Go">No-Go</option>
              </select>
            </div>

            <div>
              <label style={labelStyle}>TOR / Proposal Folder Link</label>
              <input
                type="url"
                value={documentLink}
                onChange={(e) => setDocumentLink(e.target.value)}
                placeholder="https://drive.google.com/..."
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Notes &amp; Strategy Context</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key requirements, decision makers, bid bond or partner notes..."
              style={inputStyle}
            />
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              paddingTop: 12,
              borderTop: `1px solid ${BRAND.border}`,
            }}
          >
            {hasSuperAdmin ? (
              <button
                type="button"
                disabled={deleting}
                onClick={handleArchiveDelete}
                style={{
                  padding: '8px 13px',
                  borderRadius: 8,
                  border: `1px solid ${BRAND.orangeBorder}`,
                  background: BRAND.orangeTint,
                  color: BRAND.orangeDark,
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {deleting ? 'Moving…' : 'Move to Recovery Bin'}
              </button>
            ) : (
              <span />
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="crm-btn-secondary"
                onClick={() => onClose?.()}
                style={{
                  padding: '9px 15px',
                  borderRadius: 8,
                  border: `1px solid ${BRAND.border}`,
                  background: BRAND.white,
                  color: BRAND.deepBlue,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  padding: '9px 18px',
                  borderRadius: 8,
                  border: 'none',
                  background: BRAND.deepBlue,
                  color: BRAND.white,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: saving ? 'wait' : 'pointer',
                }}
              >
                {saving ? 'Saving…' : '✓ Save Changes'}
              </button>
            </div>
          </div>
        </form>
      )}

      {activeTab === 'studio' && (
        <div className="crm-page-enter">
          <ProposalDocumentEditor
            embedded
            proposal={{
              ...proposal,
              client_organization: clientOrg,
              opportunity_title: title,
              sbu,
              deal_value: parseNumberSafe(dealValue),
            }}
            onClose={() => setActiveTab('details')}
          />
        </div>
      )}

      {activeTab === 'followups' && (
        <div
          className="crm-page-enter"
          style={{
            background: BRAND.white,
            border: `1px solid ${BRAND.border}`,
            borderRadius: 14,
            padding: '20px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <form
            onSubmit={handleAddFollowUp}
            style={{
              background: BRAND.canvas,
              border: `1px solid ${BRAND.border}`,
              borderRadius: 10,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 11.5, fontWeight: 700, color: BRAND.deepBlue }}>
              Add Next Follow-Up Action
            </div>
            <div className="icap-form-grid-2">
              <input
                type="text"
                required
                value={fuTitle}
                onChange={(e) => setFuTitle(e.target.value)}
                placeholder="e.g., Confirm TOR clarification deadline with procurement"
                style={inputStyle}
              />
              <input
                type="date"
                required
                value={fuDate}
                onChange={(e) => setFuDate(e.target.value)}
                style={inputStyle}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                type="text"
                value={fuNotes}
                onChange={(e) => setFuNotes(e.target.value)}
                placeholder="Optional note or contact name..."
                style={{ ...inputStyle, flex: '1 1 220px' }}
              />
              <button
                type="submit"
                disabled={savingFu}
                style={{
                  padding: '9px 16px',
                  borderRadius: 8,
                  border: 'none',
                  background: BRAND.deepBlue,
                  color: BRAND.white,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {savingFu ? 'Adding…' : '+ Queue Follow-Up'}
              </button>
            </div>
          </form>

          {loadingFollowUps ? (
            <div style={{ fontSize: 12, color: BRAND.textMuted }}>Loading follow-ups…</div>
          ) : followUps.length === 0 ? (
            <div style={{ fontSize: 12.5, color: BRAND.textMuted, padding: '12px 4px' }}>
              No follow-up actions logged for this mandate yet. Add one above to track it in your Follow-up Queue.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {followUps.map((f) => (
                <div
                  key={f.id}
                  style={{
                    border: `1px solid ${BRAND.border}`,
                    borderRadius: 10,
                    padding: '10px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: BRAND.deepBlue }}>
                      {f.title}
                    </div>
                    {f.notes && (
                      <div style={{ fontSize: 11.5, color: BRAND.textMuted, marginTop: 2 }}>
                        {f.notes}
                      </div>
                    )}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.lightBlue }}>
                    Due: {f.due_date || f.scheduled_date || '—'} • {f.status || 'Pending'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}