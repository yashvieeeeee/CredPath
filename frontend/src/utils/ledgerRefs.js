/**
 * Deterministic mapping between backend recommendation rule_codes and internal
 * section-anchor IDs on "Where I stand" (/analysis).
 *
 * NOTE: Internal IDs ('L1'..'L11') are used ONLY for HTML anchors and URL hashes.
 * All visible labels, sentences, tooltips, and screen-reader text use plain English.
 */

import { formatAccountAge, formatINR, formatPct } from './format';

export const RULE_TO_FIGURE_ID = {
  OVER_LIMIT_UTILISATION: 'L3',
  HIGH_UTILISATION: 'L3',
  ELEVATED_UTILISATION: 'L3',
  ZERO_REVOLVING_LIMIT: 'L1',
  BALANCE_WITH_ZERO_LIMIT: 'L2',
  ACCOUNT_LEVEL_HIGH_UTILISATION: 'L3',
  MULTIPLE_MISSED_PAYMENTS: 'L4',
  MISSED_PAYMENT: 'L4',
  OVERDUE_PAYMENT: 'L5',
  ENABLE_AUTOPAY: 'L6',
  EXCESSIVE_ENQUIRIES: 'L7',
  MODERATE_ENQUIRIES: 'L7',
  UNFAMILIAR_ACCOUNT: 'L8',
  OLDEST_ACCOUNT_HYGIENE: 'L9',
  INCOMPLETE_PROFILE: 'L10',
  INCONSISTENT_ACCOUNTS: 'L11',
  HEALTHY_PROFILE_MAINTENANCE: 'L3',
  ANNUAL_BUREAU_CHECK: null,
};

export function groupRecommendationsByFigureId(recommendations = []) {
  const byId = {};
  for (const rec of recommendations) {
    const id = RULE_TO_FIGURE_ID[rec.rule_code];
    if (!id) continue;
    if (!byId[id]) byId[id] = [];
    byId[id].push(rec);
  }
  return byId;
}

export function describeTriggerFigure(rec, profile, metrics) {
  const id = RULE_TO_FIGURE_ID[rec?.rule_code];
  if (!id || !profile || !metrics) return null;

  switch (id) {
    case 'L1':
      return {
        anchorId: 'L1',
        label: 'Total credit limit',
        value: formatINR(profile.total_credit_limit, { decimals: 2 }),
        detail: `Outstanding balance: ${formatINR(profile.outstanding_balance, { decimals: 2 })}`,
        because: `Because your total credit limit is ${formatINR(profile.total_credit_limit)}`,
        urgent: false,
      };
    case 'L2':
      return {
        anchorId: 'L2',
        label: 'Outstanding balance',
        value: formatINR(profile.outstanding_balance, { decimals: 2 }),
        detail: 'Total credit limit entered as ₹0.00',
        because: `Because your outstanding balance is ${formatINR(profile.outstanding_balance)} while your credit limit is ₹0`,
        urgent: true,
      };
    case 'L3':
      return {
        anchorId: 'L3',
        label: 'Utilisation',
        value: formatPct(metrics.utilisation_pct),
        detail: `${formatINR(profile.outstanding_balance)} of ${formatINR(profile.total_credit_limit)}`,
        because:
          metrics.utilisation_status === 'OVER_LIMIT'
            ? `Because your utilisation is ${formatPct(metrics.utilisation_pct)} (over your credit limit)`
            : `Because your utilisation is ${formatPct(metrics.utilisation_pct)}`,
        urgent: metrics.utilisation_status === 'OVER_LIMIT',
      };
    case 'L4':
      return {
        anchorId: 'L4',
        label: 'Missed payments (12 months)',
        value: String(profile.missed_payments_12m),
        detail:
          profile.missed_payments_12m === 1
            ? '1 late or missed payment'
            : `${profile.missed_payments_12m} late or missed payments`,
        because:
          profile.missed_payments_12m === 1
            ? 'Because you had 1 missed or late payment in the last 12 months'
            : `Because you had ${profile.missed_payments_12m} missed or late payments in the last 12 months`,
        urgent: profile.missed_payments_12m >= 2,
      };
    case 'L5':
      return {
        anchorId: 'L5',
        label: 'Currently overdue payment',
        value: profile.has_overdue_payment ? 'Yes' : 'No',
        detail: 'An overdue bill or EMI is flagged',
        because: 'Because you have an overdue bill or EMI right now',
        urgent: Boolean(profile.has_overdue_payment),
      };
    case 'L6':
      return {
        anchorId: 'L6',
        label: 'Auto-pay',
        value:
          profile.uses_autopay === null
            ? 'Not specified'
            : profile.uses_autopay
              ? 'Yes'
              : 'No',
        detail: 'Manual bill tracking',
        because:
          profile.uses_autopay === null
            ? 'Because auto-pay status was not specified'
            : 'Because auto-pay is turned off',
        urgent: false,
      };
    case 'L7':
      return {
        anchorId: 'L7',
        label: 'Hard enquiries (6 months)',
        value: String(profile.recent_enquiries_6m),
        detail: 'Lender checks when applying for credit',
        because: `Because you had ${profile.recent_enquiries_6m} hard enquiries in the last 6 months`,
        urgent: profile.recent_enquiries_6m >= 5,
      };
    case 'L8':
      return {
        anchorId: 'L8',
        label: 'Unfamiliar account',
        value: profile.has_unfamiliar_account ? 'Yes' : 'No',
        detail: 'Unrecognised entry flagged by you',
        because: 'Because you flagged an unfamiliar account on your profile',
        urgent: Boolean(profile.has_unfamiliar_account),
      };
    case 'L9':
      return {
        anchorId: 'L9',
        label: 'Oldest account age',
        value: formatAccountAge(profile.oldest_account_months),
        detail: 'Established credit history',
        because: `Because your oldest account is ${formatAccountAge(profile.oldest_account_months)} old`,
        urgent: false,
      };
    case 'L10':
      return {
        anchorId: 'L10',
        label: 'Profile completeness',
        value: `${metrics.profile_completeness_pct}%`,
        detail: `${(metrics.missing_fields || []).length} optional field(s) missing`,
        because: `Because your profile is ${metrics.profile_completeness_pct}% complete`,
        urgent: false,
      };
    case 'L11': {
      const count = (metrics.inconsistencies || []).length;
      return {
        anchorId: 'L11',
        label: 'Consistency checks',
        value: `${count} mismatch${count === 1 ? '' : 'es'}`,
        detail: 'Individual card totals vs. summary totals',
        because:
          count === 1
            ? 'Because 1 account total does not match your summary'
            : `Because ${count} account totals do not match your summary`,
        urgent: false,
      };
    }
    default:
      return null;
  }
}

export function lowercaseFirst(text) {
  if (!text) return '';
  return text.charAt(0).toLowerCase() + text.slice(1);
}
