import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useCredPath } from '../context/CredPathContext';
import { formatINR, formatPct } from '../utils/format';
import {
  computeUtilisationPreview,
  DEMO_PERSONA_OPTIONS,
  validateProfileForm,
} from '../utils/validation';

const BLANK_FORM = {
  display_name: '',
  profile_label: 'Primary Credit Profile',
  self_reported_score: '',
  total_credit_limit: '',
  outstanding_balance: '',
  accounts_count: '',
  missed_payments_12m: '0',
  has_overdue_payment: false,
  recent_enquiries_6m: '0',
  oldest_account_months: '',
  has_unfamiliar_account: false,
  uses_autopay: 'unset',
  notes: '',
  accounts: [],
};

function profileToForm(profile) {
  if (!profile) return { ...BLANK_FORM };
  return {
    display_name: profile.is_demo ? '' : profile.display_name || '',
    profile_label: profile.is_demo
      ? 'Primary Credit Profile'
      : profile.profile_label || 'Primary Credit Profile',
    self_reported_score:
      profile.self_reported_score === null || profile.self_reported_score === undefined
        ? ''
        : String(profile.self_reported_score),
    total_credit_limit: String(profile.total_credit_limit ?? ''),
    outstanding_balance: String(profile.outstanding_balance ?? ''),
    accounts_count:
      profile.accounts_count === null || profile.accounts_count === undefined
        ? ''
        : String(profile.accounts_count),
    missed_payments_12m: String(profile.missed_payments_12m ?? 0),
    has_overdue_payment: Boolean(profile.has_overdue_payment),
    recent_enquiries_6m: String(profile.recent_enquiries_6m ?? 0),
    oldest_account_months:
      profile.oldest_account_months === null || profile.oldest_account_months === undefined
        ? ''
        : String(profile.oldest_account_months),
    has_unfamiliar_account: Boolean(profile.has_unfamiliar_account),
    uses_autopay:
      profile.uses_autopay === null || profile.uses_autopay === undefined
        ? 'unset'
        : profile.uses_autopay
          ? 'yes'
          : 'no',
    notes: profile.notes || '',
    accounts: Array.isArray(profile.accounts)
      ? profile.accounts.map((a) => ({
          label: a.label || '',
          limit: String(a.limit ?? ''),
          balance: String(a.balance ?? ''),
        }))
      : [],
  };
}

function FieldError({ message }) {
  if (!message) return null;
  return <p className="text-[12px] text-urgent mt-1">{message}</p>;
}

const INPUT_BASE =
  'w-full bg-paper-bright border rounded-[2px] px-3 py-2 text-[14px] text-ink placeholder:text-ink-muted focus:border-annotate';

const STEPS = [
  { id: 1, label: 'About you' },
  { id: 2, label: 'Limits & balances' },
  { id: 3, label: 'Payments & checks' },
];

export default function ProfilePage() {
  const { profile, saveProfile, loadDemo, mutating, health } = useCredPath();
  const navigate = useNavigate();
  const location = useLocation();

  const [step, setStep] = useState(location.state?.prefill ? 2 : 1);
  const [form, setForm] = useState(() => {
    const base = profileToForm(profile);
    if (location.state?.prefill) {
      return {
        ...base,
        total_credit_limit: String(location.state.prefill.total_credit_limit),
        outstanding_balance: String(location.state.prefill.outstanding_balance),
      };
    }
    return base;
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);

  useEffect(() => {
    if (!location.state?.prefill && profile) {
      setForm(profileToForm(profile));
    }
  }, [profile, location.state]);

  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const addAccountRow = () => {
    setForm((prev) => ({
      ...prev,
      accounts: [
        ...prev.accounts,
        { label: `Card ${prev.accounts.length + 1}`, limit: '', balance: '' },
      ],
    }));
  };

  const updateAccountRow = (idx, key, val) => {
    setForm((prev) => ({
      ...prev,
      accounts: prev.accounts.map((row, i) => (i === idx ? { ...row, [key]: val } : row)),
    }));
  };

  const removeAccountRow = (idx) => {
    setForm((prev) => ({
      ...prev,
      accounts: prev.accounts.filter((_, i) => i !== idx),
    }));
  };

  const autoSumAccounts = () => {
    if (!form.accounts.length) return;
    const sumLimit = form.accounts.reduce((s, a) => s + (Number(a.limit) || 0), 0);
    const sumBalance = form.accounts.reduce((s, a) => s + (Number(a.balance) || 0), 0);
    setForm((prev) => ({
      ...prev,
      total_credit_limit: String(sumLimit),
      outstanding_balance: String(sumBalance),
      accounts_count: String(prev.accounts.length),
    }));
  };

  const validateCurrentStep = () => {
    const allErrors = validateProfileForm(form);
    const stepFields =
      step === 1
        ? ['display_name', 'profile_label', 'self_reported_score', 'oldest_account_months']
        : step === 2
          ? ['total_credit_limit', 'outstanding_balance', 'accounts_count']
          : ['missed_payments_12m', 'recent_enquiries_6m'];

    const filtered = {};
    Object.entries(allErrors).forEach(([k, v]) => {
      if (stepFields.includes(k) || (step === 2 && k.startsWith('accounts['))) {
        filtered[k] = v;
      }
    });
    setErrors(filtered);
    return Object.keys(filtered).length === 0;
  };

  const handleNext = () => {
    setApiError(null);
    if (validateCurrentStep()) {
      setStep((s) => Math.min(3, s + 1));
    }
  };

  const handleBack = () => {
    setApiError(null);
    setStep((s) => Math.max(1, s - 1));
  };

  const preview = computeUtilisationPreview(
    form.outstanding_balance === '' ? 0 : form.outstanding_balance,
    form.total_credit_limit === '' ? 0 : form.total_credit_limit
  );
  const showPreview = form.total_credit_limit !== '' && form.outstanding_balance !== '';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);
    const allErrors = validateProfileForm(form);
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      if (allErrors.display_name || allErrors.self_reported_score || allErrors.oldest_account_months) {
        setStep(1);
      } else if (
        allErrors.total_credit_limit ||
        allErrors.outstanding_balance ||
        Object.keys(allErrors).some((k) => k.startsWith('accounts['))
      ) {
        setStep(2);
      }
      setApiError('Please check the highlighted fields before saving.');
      return;
    }

    const payload = {
      display_name: form.display_name.trim(),
      profile_label: form.profile_label.trim() || 'Primary Credit Profile',
      self_reported_score:
        form.self_reported_score === '' ? null : Number.parseInt(form.self_reported_score, 10),
      total_credit_limit: Number(form.total_credit_limit),
      outstanding_balance: Number(form.outstanding_balance),
      accounts_count:
        form.accounts_count === '' ? null : Number.parseInt(form.accounts_count, 10),
      missed_payments_12m: Number.parseInt(form.missed_payments_12m, 10),
      has_overdue_payment: Boolean(form.has_overdue_payment),
      recent_enquiries_6m: Number.parseInt(form.recent_enquiries_6m, 10),
      oldest_account_months:
        form.oldest_account_months === '' ? null : Number.parseInt(form.oldest_account_months, 10),
      has_unfamiliar_account: Boolean(form.has_unfamiliar_account),
      uses_autopay: form.uses_autopay === 'unset' ? null : form.uses_autopay === 'yes',
      notes: form.notes.trim() || null,
      accounts: form.accounts.map((a) => ({
        label: a.label.trim(),
        limit: Number(a.limit),
        balance: Number(a.balance),
      })),
    };

    try {
      await saveProfile(payload);
      navigate('/analysis');
    } catch (err) {
      if (err.details) setErrors(err.details);
      setApiError(err.message);
    }
  };

  return (
    <div className="max-w-[720px] space-y-6 font-sans">
      <header className="space-y-2">
        <h1 className="font-serif text-[30px] sm:text-[32px] leading-[1.12] font-normal tracking-[-0.015em] text-ink">
          What are my current credit numbers?
        </h1>
        <p className="font-serif italic text-[15px] text-ink-muted">
          Never enter PAN, Aadhaar, card numbers, CVV, or bank account numbers. Your entries stay saved when moving back and forth between steps.
        </p>
      </header>

      {/* Step progress indicator */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12.5px] text-ink-muted">
          <span className="font-medium text-ink">
            Step {step} of 3 · {STEPS[step - 1].label}
          </span>
          <div className="flex gap-3">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`text-[12px] ${
                  step === s.id
                    ? 'font-semibold text-annotate underline underline-offset-2'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {s.id}. {s.label}
              </button>
            ))}
          </div>
        </div>
        <div className="w-full h-[3px] bg-rule-light">
          <div
            className="h-full bg-annotate transition-all"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
      </div>

      {location.state?.prefill && (
        <div className="border-l-2 border-annotate bg-annotate-tint pl-4 py-2 text-[13px] text-ink">
          Simulated limit and balance are pre-filled below. Save on Step 3 to persist them.
        </div>
      )}

      {profile?.is_demo && (
        <p className="border-l-2 border-annotate pl-4 py-0.5 text-[13px] text-ink-muted">
          Viewing sample data right now. Saving this form creates your own profile without changing the sample.
        </p>
      )}

      {apiError && (
        <div role="alert" className="border-l-2 border-urgent bg-urgent-tint pl-4 py-2.5 text-[13.5px] text-zone-red-text">
          {apiError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="border-t border-ink pt-5 space-y-6">
        {step === 1 && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <label htmlFor="display_name" className="block text-[13px] font-medium text-ink mb-1">
                  Your name (or nickname)
                </label>
                <input
                  id="display_name"
                  type="text"
                  placeholder="Example: Ananya"
                  value={form.display_name}
                  onChange={(e) => setField('display_name', e.target.value)}
                  className={`${INPUT_BASE} ${errors.display_name ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.display_name} />
              </div>

              <div>
                <label htmlFor="profile_label" className="block text-[13px] font-medium text-ink mb-1">
                  Label for this profile
                </label>
                <input
                  id="profile_label"
                  type="text"
                  placeholder="Example: Primary Credit Profile"
                  value={form.profile_label}
                  onChange={(e) => setField('profile_label', e.target.value)}
                  className={`${INPUT_BASE} ${errors.profile_label ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.profile_label} />
              </div>

              <div>
                <label htmlFor="self_reported_score" className="block text-[13px] font-medium text-ink mb-1">
                  Credit score if you know it (optional)
                </label>
                <input
                  id="self_reported_score"
                  type="number"
                  min="300"
                  max="900"
                  placeholder="Example: 710 (between 300 and 900)"
                  value={form.self_reported_score}
                  onChange={(e) => setField('self_reported_score', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.self_reported_score ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.self_reported_score} />
              </div>

              <div>
                <label htmlFor="oldest_account_months" className="block text-[13px] font-medium text-ink mb-1">
                  Age of oldest card or loan in months (optional)
                </label>
                <input
                  id="oldest_account_months"
                  type="number"
                  min="0"
                  placeholder="Example: 24 (for 2 years)"
                  value={form.oldest_account_months}
                  onChange={(e) => setField('oldest_account_months', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.oldest_account_months ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.oldest_account_months} />
              </div>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="space-y-5">
            <p className="text-[13.5px] text-ink-muted leading-relaxed">
              From these two numbers, CredPath calculates your <strong>utilisation</strong> — how much of your available credit limit you are currently using.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4">
              <div>
                <label htmlFor="total_credit_limit" className="block text-[13px] font-medium text-ink mb-1">
                  Total credit limit (₹)
                </label>
                <input
                  id="total_credit_limit"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Example: 100000"
                  value={form.total_credit_limit}
                  onChange={(e) => setField('total_credit_limit', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.total_credit_limit ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.total_credit_limit} />
              </div>

              <div>
                <label htmlFor="outstanding_balance" className="block text-[13px] font-medium text-ink mb-1">
                  Outstanding balance (₹)
                </label>
                <input
                  id="outstanding_balance"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Example: 35000"
                  value={form.outstanding_balance}
                  onChange={(e) => setField('outstanding_balance', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.outstanding_balance ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.outstanding_balance} />
              </div>

              <div>
                <label htmlFor="accounts_count" className="block text-[13px] font-medium text-ink mb-1">
                  Number of cards/loans
                </label>
                <input
                  id="accounts_count"
                  type="number"
                  min="0"
                  placeholder="Example: 2"
                  value={form.accounts_count}
                  onChange={(e) => setField('accounts_count', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.accounts_count ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.accounts_count} />
              </div>
            </div>

            {showPreview && (
              <div className="border-t border-b border-rule py-2.5 flex flex-wrap items-baseline justify-between gap-2 text-[13.5px]">
                <span>
                  Utilisation right now:{' '}
                  {preview.utilisation_pct === null ? (
                    <strong className="font-medium">N/A</strong>
                  ) : (
                    <mark className="figure-highlight font-semibold tabular-nums">
                      {formatPct(preview.utilisation_pct)}
                    </mark>
                  )}{' '}
                  <span className="text-ink-muted ml-1">({preview.utilisation_band})</span>
                </span>
                {preview.paydown_to_30_pct > 0 && (
                  <span className="tabular-nums text-ink-muted">
                    Pay {formatINR(preview.paydown_to_30_pct)} to reach 30%
                  </span>
                )}
              </div>
            )}

            <details className="pt-1">
              <summary className="text-[13px] font-medium text-annotate cursor-pointer select-none">
                Optional: add each card separately
              </summary>
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap gap-3 text-[13px]">
                  <button
                    type="button"
                    onClick={addAccountRow}
                    className="border border-rule px-3 py-1 rounded-[2px] text-ink hover:border-ink"
                  >
                    Add card
                  </button>
                  {form.accounts.length > 0 && (
                    <button
                      type="button"
                      onClick={autoSumAccounts}
                      className="text-annotate underline underline-offset-2"
                    >
                      Sum into totals above
                    </button>
                  )}
                </div>

                {form.accounts.map((acc, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-3 py-2 border-b border-rule-light items-start">
                    <div className="sm:col-span-5">
                      <input
                        type="text"
                        aria-label={`Card ${idx + 1} label`}
                        placeholder="Example: Rewards card"
                        value={acc.label}
                        onChange={(e) => updateAccountRow(idx, 'label', e.target.value)}
                        className={`${INPUT_BASE} py-1.5 text-[13px] border-rule`}
                      />
                      <FieldError message={errors[`accounts[${idx}].label`]} />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        aria-label={`Card ${idx + 1} limit`}
                        placeholder="Limit ₹"
                        value={acc.limit}
                        onChange={(e) => updateAccountRow(idx, 'limit', e.target.value)}
                        className={`${INPUT_BASE} py-1.5 text-[13px] text-right tabular-nums border-rule`}
                      />
                      <FieldError message={errors[`accounts[${idx}].limit`]} />
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        aria-label={`Card ${idx + 1} balance`}
                        placeholder="Balance ₹"
                        value={acc.balance}
                        onChange={(e) => updateAccountRow(idx, 'balance', e.target.value)}
                        className={`${INPUT_BASE} py-1.5 text-[13px] text-right tabular-nums border-rule`}
                      />
                      <FieldError message={errors[`accounts[${idx}].balance`]} />
                    </div>
                    <div className="sm:col-span-1 sm:pt-1.5">
                      <button
                        type="button"
                        onClick={() => removeAccountRow(idx)}
                        className="text-[12px] text-ink-muted hover:text-urgent underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          </section>
        )}

        {step === 3 && (
          <section className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
              <div>
                <label htmlFor="missed_payments_12m" className="block text-[13px] font-medium text-ink mb-1">
                  Missed or late payments (last 12 months)
                </label>
                <input
                  id="missed_payments_12m"
                  type="number"
                  min="0"
                  placeholder="Example: 0"
                  value={form.missed_payments_12m}
                  onChange={(e) => setField('missed_payments_12m', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.missed_payments_12m ? 'border-urgent' : 'border-rule'}`}
                />
                <FieldError message={errors.missed_payments_12m} />
              </div>

              <div>
                <label htmlFor="recent_enquiries_6m" className="block text-[13px] font-medium text-ink mb-1">
                  Hard enquiries (last 6 months)
                </label>
                <input
                  id="recent_enquiries_6m"
                  type="number"
                  min="0"
                  placeholder="Example: 1"
                  value={form.recent_enquiries_6m}
                  onChange={(e) => setField('recent_enquiries_6m', e.target.value)}
                  className={`${INPUT_BASE} text-right tabular-nums ${errors.recent_enquiries_6m ? 'border-urgent' : 'border-rule'}`}
                />
                <p className="text-[11.5px] text-ink-muted mt-1">
                  A hard enquiry is a check a lender makes when you apply for a new card or loan. Checking your own report does not count.
                </p>
                <FieldError message={errors.recent_enquiries_6m} />
              </div>
            </div>

            <div>
              <label htmlFor="uses_autopay" className="block text-[13px] font-medium text-ink mb-1">
                Is auto-pay turned on?
              </label>
              <select
                id="uses_autopay"
                value={form.uses_autopay}
                onChange={(e) => setField('uses_autopay', e.target.value)}
                className={`${INPUT_BASE} border-rule max-w-xs`}
              >
                <option value="unset">Not sure / prefer not to say</option>
                <option value="yes">Yes, auto-pay is on</option>
                <option value="no">No, I pay manually</option>
              </select>
            </div>

            <div className="space-y-2.5 pt-1">
              <label className="flex items-start gap-2.5 text-[13.5px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.has_overdue_payment}
                  onChange={(e) => setField('has_overdue_payment', e.target.checked)}
                  className="mt-1 accent-urgent"
                />
                <span>
                  I have a bill or EMI that is overdue right now
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-[13.5px] text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.has_unfamiliar_account}
                  onChange={(e) => setField('has_unfamiliar_account', e.target.checked)}
                  className="mt-1 accent-urgent"
                />
                <span>
                  I noticed a loan or card I do not recognise
                </span>
              </label>
            </div>

            <div>
              <label htmlFor="notes" className="block text-[13px] font-medium text-ink mb-1">
                Optional note
              </label>
              <textarea
                id="notes"
                rows={2}
                maxLength={500}
                placeholder="No PAN, Aadhaar, or card numbers."
                value={form.notes}
                onChange={(e) => setField('notes', e.target.value)}
                className={`${INPUT_BASE} border-rule`}
              />
            </div>
          </section>
        )}

        {/* Step footer controls */}
        <div className="border-t border-rule pt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="text-[13.5px] font-medium px-4 py-2 border border-rule text-ink rounded-[2px] hover:border-ink"
              >
                Back
              </button>
            ) : (
              <button
                type="button"
                disabled={mutating || health.status === 'offline'}
                onClick={async () => {
                  await loadDemo(DEMO_PERSONA_OPTIONS[0].id);
                  navigate('/analysis');
                }}
                className="text-[13px] font-medium text-annotate underline underline-offset-[3px] hover:text-ink disabled:opacity-45"
              >
                Try a sample profile instead
              </button>
            )}
          </div>

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              className="text-[13.5px] font-medium px-5 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
            >
              Next: {STEPS[step].label}
            </button>
          ) : (
            <button
              type="submit"
              disabled={mutating || health.status === 'offline'}
              className="text-[13.5px] font-medium px-5 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep disabled:opacity-50"
            >
              {mutating ? 'Saving…' : 'Save and see where you stand'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
