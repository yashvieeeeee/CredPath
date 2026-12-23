import { describe, expect, it } from 'vitest';
import { computeUtilisationPreview, validateProfileForm } from './validation';
import {
  formatAccountAge,
  formatINR,
  formatPct,
  formatPriorityLabel,
  formatStatusLabel,
} from './format';

describe('computeUtilisationPreview (parity with backend calculator.py)', () => {
  it('computes Aarav high utilisation and exact paydowns', () => {
    const res = computeUtilisationPreview(46000, 60000);
    expect(res.utilisation_pct).toBe(76.7);
    expect(res.utilisation_band).toBe('High Risk');
    expect(res.utilisation_status).toBe('HIGH_RISK');
    expect(res.paydown_to_100_pct).toBe(0);
    expect(res.paydown_to_30_pct).toBe(28000);
    expect(res.paydown_to_10_pct).toBe(40000);
  });

  it('handles band boundaries accurately', () => {
    expect(computeUtilisationPreview(0, 100000).utilisation_band).toBe('Optimal');
    expect(computeUtilisationPreview(9999, 100000).utilisation_band).toBe('Optimal');
    expect(computeUtilisationPreview(10000, 100000).utilisation_band).toBe('Healthy');
    expect(computeUtilisationPreview(30000, 100000).utilisation_band).toBe('Healthy');
    expect(computeUtilisationPreview(30001, 100000).utilisation_band).toBe('Elevated');
    expect(computeUtilisationPreview(50000, 100000).utilisation_band).toBe('Elevated');
    expect(computeUtilisationPreview(50001, 100000).utilisation_band).toBe('High Risk');
    expect(computeUtilisationPreview(100000, 100000).utilisation_band).toBe('High Risk');
  });

  it('handles over-limit balance', () => {
    const res = computeUtilisationPreview(65000, 50000);
    expect(res.utilisation_pct).toBe(130);
    expect(res.utilisation_band).toBe('Over Limit');
    expect(res.paydown_to_100_pct).toBe(15000);
    expect(res.paydown_to_30_pct).toBe(50000);
    expect(res.paydown_to_10_pct).toBe(60000);
  });

  it('avoids division by zero when credit limit is 0', () => {
    const zero = computeUtilisationPreview(0, 0);
    expect(zero.utilisation_pct).toBeNull();
    expect(zero.utilisation_band).toBe('No Revolving Limit');
    expect(zero.paydown_to_30_pct).toBe(0);

    const pos = computeUtilisationPreview(15000, 0);
    expect(pos.utilisation_pct).toBeNull();
    expect(pos.utilisation_band).toBe('No Revolving Limit');
  });

  it('flags negative values as invalid', () => {
    expect(computeUtilisationPreview(-10, 50000).utilisation_status).toBe('INVALID');
    expect(computeUtilisationPreview(1000, -50000).utilisation_status).toBe('INVALID');
  });
});

describe('validateProfileForm', () => {
  const validForm = {
    display_name: 'Ananya',
    profile_label: 'Primary Credit Profile',
    self_reported_score: '720',
    total_credit_limit: '100000',
    outstanding_balance: '25000',
    accounts_count: '2',
    missed_payments_12m: '0',
    recent_enquiries_6m: '1',
    oldest_account_months: '24',
    accounts: [{ label: 'Rewards Card', limit: '100000', balance: '25000' }],
  };

  it('accepts a valid profile payload with zero errors', () => {
    expect(validateProfileForm(validForm)).toEqual({});
  });

  it('allows empty optional fields and over-limit balances', () => {
    const res = validateProfileForm({
      ...validForm,
      self_reported_score: '',
      accounts_count: '',
      oldest_account_months: '',
      total_credit_limit: '50000',
      outstanding_balance: '65000',
      accounts: [],
    });
    expect(res).toEqual({});
  });

  it('rejects blank name, negative amounts, and out-of-range score', () => {
    const errs = validateProfileForm({
      ...validForm,
      display_name: '   ',
      self_reported_score: '250',
      total_credit_limit: '-1',
      outstanding_balance: '-5',
      missed_payments_12m: '1.5',
      recent_enquiries_6m: '-2',
    });
    expect(errs.display_name).toBeDefined();
    expect(errs.self_reported_score).toBeDefined();
    expect(errs.total_credit_limit).toBeDefined();
    expect(errs.outstanding_balance).toBeDefined();
    expect(errs.missed_payments_12m).toBeDefined();
    expect(errs.recent_enquiries_6m).toBeDefined();
  });

  it('validates individual account rows', () => {
    const errs = validateProfileForm({
      ...validForm,
      accounts: [{ label: '', limit: '-100', balance: '' }],
    });
    expect(errs['accounts[0].label']).toBeDefined();
    expect(errs['accounts[0].limit']).toBeDefined();
    expect(errs['accounts[0].balance']).toBeDefined();
  });
});

describe('format helpers', () => {
  it('formats percentages, statuses, priorities, ages, and INR safely', () => {
    expect(formatPct(76.66)).toBe('76.7%');
    expect(formatPct(null)).toBe('N/A');
    expect(formatStatusLabel('in_progress')).toBe('In Progress');
    expect(formatPriorityLabel('critical')).toBe('Critical');
    expect(formatAccountAge(null)).toBe('Not provided');
    expect(formatAccountAge(8)).toBe('8 months');
    expect(formatAccountAge(24)).toBe('2 years');
    expect(formatAccountAge(30)).toBe('2y 6m');
    expect(formatINR(null)).toBe('—');
    expect(formatINR(28000)).toContain('28,000');
  });
});
