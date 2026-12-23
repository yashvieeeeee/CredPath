/**
 * Mirror of backend utilisation math strictly for instant client-side previews
 * (Profile form preview & Utilisation Simulator). Authoritative persistence and
 * recommendations always come from the Flask backend.
 */
export function computeUtilisationPreview(outstandingBalance, totalCreditLimit) {
  const balance = Number(outstandingBalance);
  const limit = Number(totalCreditLimit);

  if (Number.isNaN(balance) || Number.isNaN(limit) || balance < 0 || limit < 0) {
    return {
      utilisation_pct: null,
      utilisation_band: 'Invalid input',
      utilisation_status: 'INVALID',
      paydown_to_100_pct: 0,
      paydown_to_30_pct: 0,
      paydown_to_10_pct: 0,
    };
  }

  if (limit === 0) {
    return {
      utilisation_pct: null,
      utilisation_band: 'No Revolving Limit',
      utilisation_status: 'NO_REVOLVING_LIMIT',
      paydown_to_100_pct: 0,
      paydown_to_30_pct: 0,
      paydown_to_10_pct: 0,
    };
  }

  const rawPct = (balance / limit) * 100;
  let band = 'Optimal';
  let status = 'OPTIMAL';
  if (rawPct > 100) {
    band = 'Over Limit';
    status = 'OVER_LIMIT';
  } else if (rawPct > 50) {
    band = 'High Risk';
    status = 'HIGH_RISK';
  } else if (rawPct > 30) {
    band = 'Elevated';
    status = 'ELEVATED';
  } else if (rawPct >= 10) {
    band = 'Healthy';
    status = 'HEALTHY';
  }

  return {
    utilisation_pct: Math.round(rawPct * 10) / 10,
    utilisation_band: band,
    utilisation_status: status,
    paydown_to_100_pct: Math.round(Math.max(0, balance - limit) * 100) / 100,
    paydown_to_30_pct: Math.round(Math.max(0, balance - 0.3 * limit) * 100) / 100,
    paydown_to_10_pct: Math.round(Math.max(0, balance - 0.1 * limit) * 100) / 100,
  };
}

export function validateProfileForm(form) {
  const errors = {};

  if (!form.display_name || !form.display_name.trim()) {
    errors.display_name = 'Please enter a profile display name.';
  } else if (form.display_name.trim().length > 80) {
    errors.display_name = 'Must be 80 characters or fewer.';
  }

  if (form.profile_label && form.profile_label.trim().length > 100) {
    errors.profile_label = 'Must be 100 characters or fewer.';
  }

  if (form.self_reported_score !== '' && form.self_reported_score !== null) {
    const score = Number(form.self_reported_score);
    if (!Number.isInteger(score) || score < 300 || score > 900) {
      errors.self_reported_score = 'Optional score must be a whole number between 300 and 900.';
    }
  }

  const checkMoney = (key, label) => {
    const raw = form[key];
    if (raw === '' || raw === null || raw === undefined) {
      errors[key] = `${label} is required.`;
      return;
    }
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      errors[key] = `${label} must be zero or greater.`;
    }
  };

  checkMoney('total_credit_limit', 'Total credit limit');
  checkMoney('outstanding_balance', 'Outstanding balance');

  const checkInt = (key, label, required = true) => {
    const raw = form[key];
    if (raw === '' || raw === null || raw === undefined) {
      if (required) errors[key] = `${label} is required.`;
      return;
    }
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 0) {
      errors[key] = `${label} must be a whole number of 0 or more.`;
    }
  };

  checkInt('missed_payments_12m', 'Missed payments', true);
  checkInt('recent_enquiries_6m', 'Recent enquiries', true);
  checkInt('accounts_count', 'Active accounts count', false);
  checkInt('oldest_account_months', 'Oldest account age', false);

  if (Array.isArray(form.accounts)) {
    form.accounts.forEach((acc, idx) => {
      if (!acc.label || !acc.label.trim()) {
        errors[`accounts[${idx}].label`] = 'Account label is required.';
      } else if (acc.label.trim().length > 50) {
        errors[`accounts[${idx}].label`] = 'Max 50 characters.';
      }
      const lim = Number(acc.limit);
      const bal = Number(acc.balance);
      if (acc.limit === '' || !Number.isFinite(lim) || lim < 0) {
        errors[`accounts[${idx}].limit`] = 'Limit must be 0 or greater.';
      }
      if (acc.balance === '' || !Number.isFinite(bal) || bal < 0) {
        errors[`accounts[${idx}].balance`] = 'Balance must be 0 or greater.';
      }
    });
  }

  return errors;
}

export const DEMO_PERSONA_OPTIONS = [
  {
    id: 'aarav',
    name: 'Aarav (Demo)',
    tag: 'High Utilisation',
    summary: '₹46,000 / ₹60,000 (76.7%) · 0 missed payments · 2 enquiries',
  },
  {
    id: 'meera',
    name: 'Meera (Demo)',
    tag: 'Recovery Stage',
    summary: '₹78,000 / ₹1,20,000 (65.0%) · 2 missed payments · Overdue · 4 enquiries',
  },
  {
    id: 'rohan',
    name: 'Rohan (Demo)',
    tag: 'Healthy Maintenance',
    summary: '₹54,000 / ₹3,00,000 (18.0%) · On-time · Auto-pay enabled · 1 enquiry',
  },
];

