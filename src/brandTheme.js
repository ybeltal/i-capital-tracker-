/**
 * THE i-CAPITAL AFRICA INSTITUTE — CALM EXECUTIVE 3-COLOR BRAND SYSTEM
 * Single source of truth for iCapGrid CRM surfaces, restraint tokens, and typography.
 *
 * 1st Primary   : The i-Capital Deep Blue   (#253E5E) — Typography, primary CTAs, anchors
 * 2nd Secondary : The i-Capital Light Blue  (#4A7DBC) — Links, active tints, pipeline series
 * 3rd Highlight : The i-Capital Orange      (#F78019) — Precision dots, unread badges, Signed Won
 */

export const BRAND = {
  // 1st — Primary (Institutional Authority)
  deepBlue: '#253E5E',
  deepBlueDark: '#1B2F49',
  deepBlueTint: '#F1F5F9',

  // 2nd — Secondary (Subtle Interactive & Structure)
  lightBlue: '#4A7DBC',
  lightBlueDark: '#3A68A3',
  lightBlueTint: '#F0F5FB',
  lightBlueBorder: '#D5E2F2',

  // 3rd — Highlight (Precision Accent Only)
  orange: '#F78019',
  orangeDark: '#C25E08',
  orangeTint: '#FFF8F2',
  orangeBorder: '#F5DEC8',

  // Calm Executive Neutrals (90% of Workspace)
  canvas: '#F8FAFC',
  white: '#FFFFFF',
  surfaceSubtle: '#F1F5F9',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#253E5E',
  textMuted: '#64748B',

  // Official Brand Typography
  fontHeading: '"Josefin Sans", "Century Gothic", sans-serif',
  fontBody: '"Century Gothic", "Questrial", -apple-system, BlinkMacSystemFont, sans-serif',
}

export const ROLE_CONFIGS = {
  admin: {
    label: 'Executive Administrator',
    badgeBg: BRAND.deepBlueTint,
    badgeText: BRAND.deepBlue,
    badgeBorder: `1px solid ${BRAND.border}`,
    dotColor: BRAND.orange,
    canManageRoles: true,
    canEditTargets: true,
    canApproveSmeal: true,
  },
  exec_mgmt: {
    label: 'Senior Management',
    badgeBg: BRAND.deepBlueTint,
    badgeText: BRAND.deepBlue,
    badgeBorder: `1px solid ${BRAND.border}`,
    dotColor: BRAND.deepBlue,
    canManageRoles: false,
    canEditTargets: false,
    canApproveSmeal: true,
  },
  smeal: {
    label: 'SMEAL Team',
    badgeBg: BRAND.orangeTint,
    badgeText: BRAND.deepBlue,
    badgeBorder: `1px solid ${BRAND.orangeBorder}`,
    dotColor: BRAND.orange,
    canManageRoles: false,
    canEditTargets: false,
    canApproveSmeal: true,
  },
  bd_manager: {
    label: 'BD Manager',
    badgeBg: BRAND.lightBlueTint,
    badgeText: BRAND.deepBlue,
    badgeBorder: `1px solid ${BRAND.lightBlueBorder}`,
    dotColor: BRAND.lightBlue,
    canManageRoles: false,
    canEditTargets: false,
    canApproveSmeal: false,
  },
  tech_lead: {
    label: 'Technical Proposal Lead',
    badgeBg: BRAND.lightBlueTint,
    badgeText: BRAND.deepBlue,
    badgeBorder: `1px solid ${BRAND.lightBlueBorder}`,
    dotColor: BRAND.lightBlue,
    canManageRoles: false,
    canEditTargets: false,
    canApproveSmeal: false,
  },
  sales_officer: {
    label: 'Sales Officer',
    badgeBg: BRAND.canvas,
    badgeText: BRAND.deepBlue,
    badgeBorder: `1px solid ${BRAND.border}`,
    dotColor: BRAND.lightBlue,
    canManageRoles: false,
    canEditTargets: false,
    canApproveSmeal: false,
  },
  read_only: {
    label: 'Reporting Viewer',
    badgeBg: BRAND.canvas,
    badgeText: BRAND.textMuted,
    badgeBorder: `1px solid ${BRAND.border}`,
    dotColor: BRAND.textMuted,
    canManageRoles: false,
    canEditTargets: false,
    canApproveSmeal: false,
  },
}

export function getSmealBadgeStyle(status) {
  if (status === 'Approved') {
    return {
      background: BRAND.lightBlueTint,
      color: BRAND.deepBlue,
      border: `1px solid ${BRAND.lightBlueBorder}`,
    }
  }
  if (status === 'Changes Requested') {
    return {
      background: BRAND.orangeTint,
      color: BRAND.orangeDark,
      border: `1px solid ${BRAND.orangeBorder}`,
    }
  }
  return {
    background: BRAND.canvas,
    color: BRAND.deepBlue,
    border: `1px solid ${BRAND.border}`,
  }
}

export function getHealthBadgeStyle(health) {
  if (health === 'Completed') {
    return { background: BRAND.deepBlueTint, color: BRAND.deepBlue }
  }
  if (health === 'On Track') {
    return { background: BRAND.lightBlueTint, color: BRAND.deepBlue }
  }
  if (
    health === 'At Risk' ||
    health === 'Delayed' ||
    health === 'Action Required (SMEAL)'
  ) {
    return { background: BRAND.orangeTint, color: BRAND.orangeDark }
  }
  return { background: BRAND.canvas, color: BRAND.textMuted }
}