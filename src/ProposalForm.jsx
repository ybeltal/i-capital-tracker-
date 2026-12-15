/**
 * THE i-CAPITAL AFRICA INSTITUTE — REGISTER NEW PROPOSAL MANDATE (ProposalForm)
 * iCapGrid CRM • Clean 3-Section Responsive Form for Effortless Team Data Entry.
 * Resilient column-safe Supabase insert prevents schema mismatch errors.
 */

import React, { useState } from 'react'
import { supabase } from './supabase'
import { BRAND } from './brandTheme'

const SBU_OPTIONS = [
  { value: 'The i-Capital Institute', label: 'INST — The i-Capital Institute' },
  { value: 'Investment Partners (IIP)', label: 'IIP — Investment Partners' },
  { value: 'Digital & AI Solutions (DAS)', label: 'DAS — Digital & AI Solutions' },
  { value: 'Cross Border Solutions (CBS)', label: 'CBS — Cross Border Solutions' },
]

const STAGE_OPTIONS = [
  { label: '1. TOR / Go/No-Go', prob: 20 },
  { label: '2. Proposal Drafting', prob: 40 },
  { label: '3. Submitted / Review', prob: 60 },
  { label: '4. Shortlisted / Defense', prob: 80 },
  { label: '5. Won / Signed', prob: 100 },
]

const ORIGINATION_OPTIONS = [
  'Public Tender / Newspaper / Portal',
  'Direct Client Request / Invitation',
  'Existing Client Expansion',
  'Partner / Consortium Referral',
  'Pre-Tender Lead Conversion',
]

function generateProposalCode() {
  const year = new Date().getFullYear()
  const rand = Math.floor(1000 + Math.random() * 9000)
  return `PROP-${year}-${rand}`
}

async function safeInsertRow(table, rawPayload) {
  const payload = { ...rawPayload }
  for (let attempt = 0; attempt < 10; attempt++) {
    const { data, error } = await supabase.from(table).insert([payload]).select()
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
  return { data: null, error: { message: `Could not save record into ${table}.` } }
}

export default function ProposalForm({ userProfile, onClose, onSuccess }) {
  const [proposalCode] = useState(() => generateProposalCode())

  // Section 1: Mandate & Client Basics
  const [clientOrg, setClientOrg] = useState('')
  const [mandateTitle, setMandateTitle] = useState('')
  const [sbu, setSbu] = useState('The i-Capital Institute')
  const [source, setSource] = useState('Public Tender / Newspaper / Portal')

  // Section 2: Financial & Timeline
  const [dealValue, setDealValue] = useState('')
  const [stage, setStage] = useState('1. TOR / Go/No-Go')
  const [probability, setProbability] = useState(20)
  const [deadline, setDeadline] = useState('')
  const [goNoGo, setGoNoGo] = useState('Approved (Go)')

  // Section 3: Ownership & Governance
  const [owner, setOwner] = useState(
    () => userProfile?.full_name || userProfile?.email?.split('@')[0] || ''
  )
  const [initiatedBy, setInitiatedBy] = useState(
    () => userProfile?.full_name || userProfile?.email?.split('@')[0] || ''
  )
  const [documentLink, setDocumentLink] = useState('')
  const [notes, setNotes] = useState('')

  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  function handleStageChange(nextStage) {
    setStage(nextStage)
    const match = STAGE_OPTIONS.find((s) => s.label === nextStage)
    if (match) setProbability(match.prob)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (submitting || successMsg) return

    setErrorMsg('')
    setSubmitting(true)

    try {
      const cleanClient = clientOrg.trim()
      const cleanTitle = mandateTitle.trim()
      const cleanOwner = owner.trim() || userProfile?.email || 'BD Officer'
      const cleanInitiator = initiatedBy.trim() || cleanOwner
      const numericVal = parseFloat(String(dealValue).replace(/[^0-9.]/g, '')) || 0

      const payload = {
        proposal_code: proposalCode,
        client: cleanClient,
        client_organization: cleanClient,
        title: cleanTitle,
        opportunity_title: cleanTitle,
        sbu,
        lead_source: source,
        deal_value: numericVal,
        estimated_value: numericVal,
        stage,
        status: stage.includes('Won') ? 'Won' : 'Active',
        probability: Number(probability) || 20,
        deadline: deadline || null,
        submission_deadline: deadline || null,
        go_no_go: goNoGo,
        owner: cleanOwner,
        initiated_by: cleanInitiator,
        created_by: cleanInitiator,
        document_link: documentLink.trim() || null,
        notes: notes.trim() || null,
      }

      const res = await safeInsertRow('opportunities', payload)
      if (res.error) throw new Error(res.error.message)

      const confirmText = `✓ Registered ${proposalCode} (${cleanClient} — ${cleanTitle}) into Deals & Proposals.`
      setSuccessMsg(confirmText)
      setSubmitting(false)
      onSuccess?.(confirmText)

      setTimeout(() => {
        onClose?.()
      }, 850)
    } catch (err) {
      setErrorMsg(err.message || 'Could not register proposal mandate.')
      setSubmitting(false)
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

  const sectionStyle = {
    background: BRAND.canvas,
    border: `1px solid ${BRAND.border}`,
    borderRadius: 10,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Clean Identifier Strip */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 8,
          background: BRAND.lightBlueTint,
          border: `1px solid ${BRAND.lightBlueBorder}`,
          borderRadius: 10,
          padding: '9px 14px',
        }}
      >
        <div>
          <div style={{ fontSize: 9.5, fontWeight: 700, color: BRAND.lightBlue, letterSpacing: '0.5px' }}>
            PROPOSAL REFERENCE
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: BRAND.deepBlue, fontFamily: BRAND.fontHeading }}>
            {proposalCode}
          </div>
        </div>
        <span style={{ fontSize: 11, color: BRAND.textMuted, fontWeight: 600 }}>
          Fill the 3 quick steps below — all fields stay editable later
        </span>
      </div>

      {errorMsg && (
        <div
          role="alert"
          style={{
            background: BRAND.orangeTint,
            border: `1px solid ${BRAND.orangeBorder}`,
            color: BRAND.deepBlue,
            padding: '10px 12px',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          ⚠️ {errorMsg}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          style={{
            background: BRAND.lightBlueTint,
            border: `1px solid ${BRAND.lightBlueBorder}`,
            color: BRAND.deepBlue,
            padding: '11px 14px',
            borderRadius: 8,
            fontSize: 12.5,
            fontWeight: 700,
          }}
        >
          {successMsg} Closing…
        </div>
      )}

      {/* SECTION 1: MANDATE & CLIENT BASICS */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.deepBlue, letterSpacing: '0.4px', textTransform: 'uppercase' }}>
          1. Mandate &amp; Client Basics
        </div>

        <div className="icap-form-grid-2">
          <div>
            <label style={labelStyle}>Client / Procuring Organization *</label>
            <input
              type="text"
              required
              disabled={submitting || Boolean(successMsg)}
              value={clientOrg}
              onChange={(e) => setClientOrg(e.target.value)}
              placeholder="e.g., Dashen Bank S.C. / Ministry of Finance"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Strategic Business Unit (SBU) *</label>
            <select
              disabled={submitting || Boolean(successMsg)}
              value={sbu}
              onChange={(e) => setSbu(e.target.value)}
              style={inputStyle}
            >
              {SBU_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="icap-form-grid-2">
          <div>
            <label style={labelStyle}>Proposal / Mandate Title *</label>
            <input
              type="text"
              required
              disabled={submitting || Boolean(successMsg)}
              value={mandateTitle}
              onChange={(e) => setMandateTitle(e.target.value)}
              placeholder="e.g., Executive Leadership & Coaching Program"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Origination Source</label>
            <select
              disabled={submitting || Boolean(successMsg)}
              value={source}
              onChange={(e) => setSource(e.target.value)}
              style={inputStyle}
            >
              {ORIGINATION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* SECTION 2: FINANCIAL & TIMELINE */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.deepBlue, letterSpacing: '0.4px', textTransform: 'uppercase' }}>
          2. Financial Value &amp; Stage Timeline
        </div>

        <div className="icap-form-grid-3">
          <div>
            <label style={labelStyle}>Estimated Value (ETB) *</label>
            <input
              type="number"
              min="0"
              required
              disabled={submitting || Boolean(successMsg)}
              value={dealValue}
              onChange={(e) => setDealValue(e.target.value)}
              placeholder="e.g., 2500000"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Current Pipeline Stage *</label>
            <select
              disabled={submitting || Boolean(successMsg)}
              value={stage}
              onChange={(e) => handleStageChange(e.target.value)}
              style={inputStyle}
            >
              {STAGE_OPTIONS.map((st) => (
                <option key={st.label} value={st.label}>
                  {st.label} ({st.prob}%)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={labelStyle}>Submission Deadline</label>
            <input
              type="date"
              disabled={submitting || Boolean(successMsg)}
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>

        <div className="icap-form-grid-2">
          <div>
            <label style={labelStyle}>Go / No-Go Decision</label>
            <select
              disabled={submitting || Boolean(successMsg)}
              value={goNoGo}
              onChange={(e) => setGoNoGo(e.target.value)}
              style={inputStyle}
            >
              <option value="Approved (Go)">Approved (Go)</option>
              <option value="Pending Review">Pending Review</option>
            </select>
          </div>

          <div>
            <label style={labelStyle}>Win Probability (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              disabled={submitting || Boolean(successMsg)}
              value={probability}
              onChange={(e) => setProbability(e.target.value)}
              style={inputStyle}
            />
          </div>
        </div>
      </div>

      {/* SECTION 3: OWNERSHIP & GOVERNANCE */}
      <div style={sectionStyle}>
        <div style={{ fontSize: 11, fontWeight: 700, color: BRAND.deepBlue, letterSpacing: '0.4px', textTransform: 'uppercase' }}>
          3. Ownership &amp; Supporting Context
        </div>

        <div className="icap-form-grid-2">
          <div>
            <label style={labelStyle}>Proposal Lead / Owner *</label>
            <input
              type="text"
              required
              disabled={submitting || Boolean(successMsg)}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="Officer Full Name"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Initiated By</label>
            <input
              type="text"
              disabled={submitting || Boolean(successMsg)}
              value={initiatedBy}
              onChange={(e) => setInitiatedBy(e.target.value)}
              placeholder="Name of person who sourced this bid"
              style={inputStyle}
            />
          </div>
        </div>

        <div>
          <label style={labelStyle}>TOR / Proposal Folder Link (Optional)</label>
          <input
            type="url"
            disabled={submitting || Boolean(successMsg)}
            value={documentLink}
            onChange={(e) => setDocumentLink(e.target.value)}
            placeholder="https://drive.google.com/..."
            style={inputStyle}
          />
        </div>

        <div>
          <label style={labelStyle}>Key Notes / Bid Strategy (Optional)</label>
          <textarea
            rows={2}
            disabled={submitting || Boolean(successMsg)}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Scope highlights, bid bond requirement, or partner alignment..."
            style={inputStyle}
          />
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, paddingTop: 4 }}>
        <button
          type="button"
          className="crm-btn-secondary"
          disabled={submitting}
          onClick={() => onClose?.()}
          style={{
            padding: '10px 16px',
            borderRadius: 8,
            border: `1px solid ${BRAND.border}`,
            background: BRAND.white,
            color: BRAND.deepBlue,
            fontSize: 12.5,
            fontWeight: 700,
            cursor: submitting ? 'not-allowed' : 'pointer',
          }}
        >
          Cancel
        </button>

        <button
          type="submit"
          disabled={submitting || Boolean(successMsg)}
          style={{
            padding: '10px 20px',
            borderRadius: 8,
            border: 'none',
            background: BRAND.deepBlue,
            color: BRAND.white,
            fontSize: 12.5,
            fontWeight: 700,
            cursor: submitting || successMsg ? 'not-allowed' : 'pointer',
          }}
        >
          {submitting
            ? 'Saving Mandate…'
            : successMsg
            ? '✓ Saved!'
            : '✓ Register Proposal Mandate'}
        </button>
      </div>
    </form>
  )
}