import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { credpathApi } from '../api/credpathApi';
import { useCredPath } from '../context/CredPathContext';
import {
  formatAccountAge,
  formatDateTime,
  formatINR,
  formatPct,
  formatStatusLabel,
} from '../utils/format';
import { groupRecommendationsByFigureId, lowercaseFirst } from '../utils/ledgerRefs';
import { AccountStrips, UtilisationRuler } from '../components/visuals/StatementVisuals';

const MISSING_FIELD_LABELS = {
  self_reported_score: 'self-reported credit score',
  accounts_count: 'active accounts count',
  oldest_account_months: 'oldest account age',
  accounts: 'individual account breakdown',
  uses_autopay: 'auto-pay status',
};

function ActionLinks({ recs = [], urgent = false, fromAnchorId }) {
  if (!recs.length) return null;
  return (
    <div className="mt-1.5 flex flex-col gap-1">
      {recs.map((rec) => {
        const isUrgent = urgent || rec.priority === 'critical';
        return (
          <Link
            key={rec.task_id}
            to={`/actions#${encodeURIComponent(rec.rule_code)}`}
            state={{
              backTo: `/analysis#${fromAnchorId}`,
              backLabel: 'Back to Where I stand',
            }}
            className={`font-sans text-[13px] font-medium underline underline-offset-[3px] decoration-1 transition-colors ${
              isUrgent ? 'text-zone-red-text hover:text-ink' : 'text-cobalt hover:text-ink'
            }`}
          >
            What to do: {lowercaseFirst(rec.title)}
          </Link>
        );
      })}
    </div>
  );
}

function FigureRow({
  id,
  label,
  sublabel,
  value,
  urgent = false,
  note,
  linkedRecs = [],
  highlighted = false,
  backLink = null,
}) {
  const hasMargin = Boolean(note) || linkedRecs.length > 0 || Boolean(backLink);

  return (
    <div
      id={id}
      className={`jump-target grid grid-cols-1 lg:grid-cols-12 gap-x-8 gap-y-2 py-3.5 border-b border-rule-light ${
        highlighted
          ? 'is-highlighted -mx-3 px-3 border-cobalt'
          : urgent
            ? 'bg-urgent-tint -mx-3 px-3 border-l-2 border-l-zone-red'
            : ''
      }`}
    >
      {/* Main figure columns (plain name + right-aligned tabular value) */}
      <div className="lg:col-span-6 min-w-0 grid grid-cols-[1fr_auto] gap-x-4 items-baseline">
        <div className="min-w-0">
          <span className="font-sans text-[14px] text-ink font-medium">{label}</span>
          {sublabel && (
            <span className="block font-sans text-[12.5px] text-ink-muted mt-0.5 leading-snug">
              {sublabel}
            </span>
          )}
        </div>
        <div
          className={`text-right font-sans text-[14.5px] font-medium tabular-nums whitespace-nowrap ${
            urgent ? 'text-zone-red-text' : 'text-ink'
          }`}
        >
          {value}
        </div>
      </div>

      {/* Margin note + plain action links (beside on desktop, below on mobile) */}
      <div
        className={`lg:col-span-6 lg:pl-4 ${
          hasMargin
            ? `border-l pl-3.5 ${urgent ? 'border-zone-red' : 'border-rule'}`
            : 'hidden lg:block'
        }`}
      >
        {note && (
          <p
            className={`font-serif italic text-[14.5px] leading-[1.48] ${
              urgent ? 'text-zone-red-text' : 'text-ink-muted'
            }`}
          >
            {note}
          </p>
        )}
        <ActionLinks recs={linkedRecs} urgent={urgent} fromAnchorId={id} />
        {backLink && (
          <Link
            to={backLink.to}
            className="inline-block mt-1.5 font-sans text-[12.5px] font-medium text-cobalt underline underline-offset-[3px] hover:text-ink"
          >
            {backLink.label}
          </Link>
        )}
      </div>
    </div>
  );
}

function SectionHeading({ title, marginTitle = 'Notes and next steps' }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-8 items-baseline border-t border-ink pt-3 pb-2.5">
      <h2 className="lg:col-span-6 font-serif text-[21px] font-medium tracking-[-0.01em] text-ink">
        {title}
      </h2>
      <span className="hidden lg:block lg:col-span-6 pl-4 font-sans text-[12.5px] text-ink-muted">
        {marginTitle}
      </span>
    </div>
  );
}

export default function AnalysisPage() {
  const {
    profile,
    metrics,
    hasProfile,
    isDemo,
    health,
    loading,
    error,
    mutating,
    reanalyze,
    loadDemo,
    refreshDashboard,
  } = useCredPath();
  const location = useLocation();

  const [recommendations, setRecommendations] = useState([]);
  const [recsError, setRecsError] = useState(null);
  const [highlightedId, setHighlightedId] = useState('');

  const loadLinkedRecs = useCallback(async () => {
    if (!hasProfile) {
      setRecommendations([]);
      return;
    }
    setRecsError(null);
    try {
      const res = await credpathApi.getRecommendations();
      setRecommendations(res.data.recommendations || []);
    } catch (err) {
      setRecsError(err.message);
    }
  }, [hasProfile]);

  useEffect(() => {
    loadLinkedRecs();
  }, [loadLinkedRecs, metrics?.calculated_at]);

  // After jumping from Action plan or Home: scroll target into view & highlight briefly.
  useEffect(() => {
    const hash = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
    if (!hash || loading || !hasProfile) return undefined;

    setHighlightedId(hash);
    const el = document.getElementById(hash);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const timer = setTimeout(() => setHighlightedId(''), 2600);
    return () => clearTimeout(timer);
  }, [location.hash, loading, hasProfile]);

  const byId = useMemo(
    () => groupRecommendationsByFigureId(recommendations),
    [recommendations]
  );

  const handleReanalyze = async () => {
    await reanalyze();
    await loadLinkedRecs();
  };

  if (loading) {
    return (
      <div className="max-w-[1040px] py-6 space-y-4" aria-busy="true">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Where do I stand right now?
        </h1>
        <p className="font-serif italic text-[16px] text-ink-muted">
          Reading your figures…
        </p>
      </div>
    );
  }

  if (health.status === 'offline' && !hasProfile) {
    return (
      <div className="max-w-[720px] py-6 space-y-4">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Where do I stand right now?
        </h1>
        <div className="border-l-2 border-zone-red bg-urgent-tint pl-4 pr-5 py-3.5 space-y-2">
          <p className="font-serif text-[16px] text-ink">
            Unable to reach the CredPath API. Live figures cannot be calculated until the backend service is available.
          </p>
          <button
            type="button"
            onClick={() => refreshDashboard()}
            className="font-sans text-[13px] font-medium px-3.5 py-1.5 bg-cobalt-btn text-white rounded-[2px]"
          >
            Retry connection
          </button>
        </div>
      </div>
    );
  }

  if (error && !hasProfile) {
    return (
      <div className="max-w-[720px] py-6 space-y-4">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Where do I stand right now?
        </h1>
        <div className="border-l-2 border-zone-red pl-4 py-2 space-y-3">
          <p className="font-serif text-[16px] text-ink">{error}</p>
          <button
            type="button"
            onClick={() => refreshDashboard()}
            className="font-sans text-[13px] font-medium px-3.5 py-1.5 bg-cobalt-btn text-white rounded-[2px]"
          >
            Retry request
          </button>
        </div>
      </div>
    );
  }

  if (!hasProfile || !profile || !metrics) {
    return (
      <div className="max-w-[680px] py-8 space-y-5">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Where do I stand right now?
        </h1>
        <div className="border-t border-ink pt-5 space-y-4">
          <p className="font-serif text-[17px] leading-relaxed text-ink">
            Enter your credit numbers first to see your utilisation ruler, paydown targets, and risk breakdown.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/profile"
              className="font-sans text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
            >
              Enter my numbers
            </Link>
            <button
              type="button"
              disabled={mutating}
              onClick={() => loadDemo('aarav')}
              className="font-sans text-[13.5px] font-medium px-4 py-2 border border-rule text-ink rounded-[2px] hover:border-ink disabled:opacity-50"
            >
              {mutating ? 'Loading sample…' : 'Try a sample profile'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const backToState = location.state?.backTo
    ? { to: location.state.backTo, label: location.state.backLabel || 'Back' }
    : null;
  const activeHash = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
  const backFor = (id) => (backToState && activeHash === id ? backToState : null);

  const isOverLimit = metrics.utilisation_status === 'OVER_LIMIT';
  const isZeroLimit = metrics.utilisation_pct === null;
  const hasBalanceWithZeroLimit = isZeroLimit && profile.outstanding_balance > 0;
  const perAccount = metrics.per_account_utilisation || [];
  const inconsistencies = metrics.inconsistencies || [];
  const missingFields = metrics.missing_fields || [];
  const generalRecs = recommendations.filter(
    (r) => !Object.keys(byId).some((id) => byId[id].includes(r))
  );
  const firstAction = recommendations[0] || null;

  const utilisationNote = isZeroLimit
    ? hasBalanceWithZeroLimit
      ? 'Limit is reported as ₹0 while a balance exists, so utilisation cannot be calculated.'
      : 'No active revolving limit entered; division by zero avoided.'
    : isOverLimit
      ? `Balance exceeds your credit limit by ${formatINR(metrics.paydown_to_100_pct, { decimals: 2 })}. Bringing it inside the limit comes before targeting 30%.`
      : metrics.utilisation_pct > 50
        ? `Balance is well above the 30% guideline. Paying down ${formatINR(metrics.paydown_to_30_pct, { decimals: 2 })} brings utilisation to 30%.`
        : metrics.utilisation_pct > 30
          ? `Slightly above the 30% guideline. Reducing balance by ${formatINR(metrics.paydown_to_30_pct, { decimals: 2 })} brings it down to 30%.`
          : metrics.utilisation_pct >= 10
            ? 'Within the 10% to 30% healthy guideline.'
            : 'Under 10% of your available credit limit.';

  const paymentNote =
    profile.missed_payments_12m >= 2
      ? `${profile.missed_payments_12m} missed or late payments in the last 12 months. This is urgent.`
      : profile.missed_payments_12m === 1
        ? 'One missed or late payment logged in the last 12 months.'
        : 'No missed or late payments logged in the last 12 months.';

  const overdueNote = profile.has_overdue_payment
    ? 'An active overdue bill or EMI is flagged. Clearing this stops further adverse status.'
    : 'No active overdue bill or EMI reported.';

  const autopayNote =
    profile.uses_autopay === null
      ? 'Not provided. Knowing whether auto-pay is active refines repayment guidance.'
      : profile.uses_autopay
        ? 'Auto-pay is enabled to reduce the chance of accidental late payments.'
        : 'Bills are paid manually, which raises the risk of forgetting a due date.';

  const enquiryNote =
    profile.recent_enquiries_6m >= 5
      ? `${profile.recent_enquiries_6m} hard enquiries in 6 months suggests heavy application clustering.`
      : profile.recent_enquiries_6m >= 3
        ? 'Three or four applications in 6 months can begin to look clustered.'
        : 'Within the lower pacing guideline (0 to 2 in 6 months). Checking your own report does not count here.';

  const unfamiliarNote = profile.has_unfamiliar_account
    ? 'An unrecognised account is flagged. Verify on your bureau report and raise a dispute if inaccurate.'
    : 'No unfamiliar or disputed accounts reported.';

  const completenessNote =
    missingFields.length > 0
      ? `Optional details missing: ${missingFields.map((f) => MISSING_FIELD_LABELS[f] || f).join(', ')}.`
      : 'All core and optional details are supplied.';

  const consistencyNote =
    inconsistencies.length > 0
      ? inconsistencies.map((i) => i.message).join(' ')
      : 'No mismatches found between summary totals and individual accounts.';

  return (
    <div className="max-w-[1040px] space-y-8 font-sans">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-[30px] sm:text-[32px] leading-[1.12] font-normal tracking-[-0.015em] text-ink">
            Where do I stand right now?
          </h1>
          <p className="font-sans text-[13.5px] text-ink-muted">
            {isDemo ? 'Sample data · ' : ''}
            {profile.display_name} · Analysed{' '}
            <span className="tabular-nums">{formatDateTime(metrics.calculated_at)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            to="/simulator"
            className="font-sans text-[13px] font-medium px-3.5 py-2 bg-violet-btn text-white rounded-[2px] hover:opacity-90"
          >
            Try paying down in Simulator
          </Link>
          <button
            type="button"
            disabled={mutating}
            onClick={handleReanalyze}
            className="font-sans text-[13px] font-medium px-3 py-2 text-cobalt underline underline-offset-[3px] hover:text-ink disabled:opacity-50"
          >
            {mutating ? 'Refreshing…' : 'Re-run analysis'}
          </button>
        </div>
      </header>

      <p className="font-serif text-[16px] text-ink leading-relaxed max-w-[68ch]">
        Your <strong>utilisation</strong> (how much of your available credit limit you are currently using) is{' '}
        <span className="tabular-nums font-medium">{formatPct(metrics.utilisation_pct)}</span>
        {' '}— {metrics.utilisation_band.toLowerCase()}. Overall risk indicator:{' '}
        <span className={metrics.overall_risk_level === 'Critical' ? 'text-zone-red-text font-medium' : 'font-medium'}>
          {metrics.overall_risk_level}
        </span>{' '}
        ({metrics.risk_flag_count} active {metrics.risk_flag_count === 1 ? 'flag' : 'flags'}).
      </p>

      {recsError && (
        <div className="border-l-2 border-zone-red pl-3.5 py-1 text-[13.5px] text-zone-red">
          Could not load linked actions: {recsError}
        </div>
      )}

      {/* Section 1: Revolving credit — visual first */}
      <section aria-labelledby="section-revolving" className="space-y-4">
        <SectionHeading title="1. Revolving credit" />

        <div className="pt-1 pb-4 border-b border-rule-light">
          <div className="flex flex-wrap items-baseline justify-between gap-3 mb-2">
            <p className="font-sans text-[13.5px] text-ink-muted">
              Utilisation ({metrics.utilisation_band})
            </p>
            <div className="text-[22px] font-semibold tabular-nums">
              {isZeroLimit ? (
                <span className="text-ink-muted">N/A</span>
              ) : (
                <mark className="figure-highlight">{formatPct(metrics.utilisation_pct)}</mark>
              )}
            </div>
          </div>
          <UtilisationRuler
            utilisationPct={metrics.utilisation_pct}
            paydownTo100={metrics.paydown_to_100_pct}
            paydownTo30={metrics.paydown_to_30_pct}
            paydownTo10={metrics.paydown_to_10_pct}
            animateOnMount
          />
        </div>

        {perAccount.length > 0 && (
          <div className="py-3 border-b border-rule-light">
            <AccountStrips accounts={perAccount} />
          </div>
        )}

        {/* Column header */}
        <div className="hidden lg:grid lg:grid-cols-12 gap-x-8 pb-2 border-b border-rule text-[12px] text-ink-muted pt-1">
          <div className="lg:col-span-6 grid grid-cols-[1fr_auto] gap-x-4">
            <span>Figure</span>
            <span className="text-right">Value</span>
          </div>
          <div className="lg:col-span-6 pl-4">Notes and next steps</div>
        </div>

        <FigureRow
          id="L1"
          label="Total credit limit"
          value={formatINR(profile.total_credit_limit, { decimals: 2 })}
          linkedRecs={byId.L1}
          highlighted={highlightedId === 'L1'}
          backLink={backFor('L1')}
        />

        <FigureRow
          id="L2"
          label="Outstanding balance"
          value={formatINR(profile.outstanding_balance, { decimals: 2 })}
          urgent={hasBalanceWithZeroLimit}
          note={hasBalanceWithZeroLimit ? 'Balance entered with a ₹0 credit limit.' : undefined}
          linkedRecs={byId.L2}
          highlighted={highlightedId === 'L2'}
          backLink={backFor('L2')}
        />

        <FigureRow
          id="L3"
          label="Utilisation"
          sublabel={`${metrics.utilisation_band} · Balance divided by total credit limit`}
          value={formatPct(metrics.utilisation_pct)}
          urgent={isOverLimit}
          note={utilisationNote}
          linkedRecs={byId.L3}
          highlighted={highlightedId === 'L3'}
          backLink={backFor('L3')}
        />

        {!isZeroLimit && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-8 py-3 border-b border-rule-light">
            <div className="lg:col-span-6 space-y-1.5">
              {metrics.paydown_to_100_pct > 0 && (
                <div className="flex items-baseline justify-between gap-4 text-[13.5px] text-zone-red">
                  <span>Paydown needed to return inside 100% limit</span>
                  <span className="font-medium tabular-nums">
                    {formatINR(metrics.paydown_to_100_pct, { decimals: 2 })}
                  </span>
                </div>
              )}
              <div className="flex items-baseline justify-between gap-4 text-[13.5px]">
                <span className="text-ink-muted">Paydown target to reach 30%</span>
                <span className="font-medium text-ink tabular-nums">
                  {formatINR(metrics.paydown_to_30_pct, { decimals: 2 })}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4 text-[13.5px]">
                <span className="text-ink-muted">Paydown target to reach 10%</span>
                <span className="font-medium text-ink tabular-nums">
                  {formatINR(metrics.paydown_to_10_pct, { decimals: 2 })}
                </span>
              </div>
            </div>
            <div className="lg:col-span-6 lg:pl-4 pt-2 lg:pt-0 lg:border-l border-rule">
              <p className="font-serif italic text-[14px] text-ink-muted leading-snug">
                Targets are calculated from your entered balance of{' '}
                <span className="font-serif-tabular">{formatINR(profile.outstanding_balance)}</span>.
              </p>
            </div>
          </div>
        )}

        {perAccount.length > 0 && (
          <div className="pt-4 pb-2">
            <h3 className="font-serif text-[16.5px] font-medium text-ink mb-2">
              Per-account breakdown
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-sans text-[13.5px]">
                <thead>
                  <tr className="border-b border-rule text-[12px] text-ink-muted">
                    <th className="py-2 pr-4 font-medium">Account</th>
                    <th className="py-2 pr-4 font-medium text-right">Balance</th>
                    <th className="py-2 pr-4 font-medium text-right">Limit</th>
                    <th className="py-2 pr-4 font-medium text-right">Utilisation</th>
                    <th className="py-2 pr-4 font-medium">Band</th>
                    <th className="py-2 font-medium text-right">To 30%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule-light">
                  {perAccount.map((acc, idx) => {
                    const accOver = acc.utilisation_status === 'OVER_LIMIT';
                    return (
                      <tr key={`${acc.label}-${idx}`} className={accOver ? 'bg-urgent-tint' : ''}>
                        <td className="py-2.5 pr-4 text-ink font-medium">{acc.label}</td>
                        <td className="py-2.5 pr-4 text-right tabular-nums text-ink">
                          {formatINR(acc.balance, { decimals: 2 })}
                        </td>
                        <td className="py-2.5 pr-4 text-right tabular-nums text-ink-muted">
                          {formatINR(acc.limit, { decimals: 2 })}
                        </td>
                        <td
                          className={`py-2.5 pr-4 text-right tabular-nums font-medium ${
                            accOver ? 'text-zone-red' : 'text-ink'
                          }`}
                        >
                          {formatPct(acc.utilisation_pct)}
                        </td>
                        <td className={`py-2.5 pr-4 ${accOver ? 'text-zone-red font-medium' : 'text-ink-muted'}`}>
                          {acc.utilisation_band}
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-ink-muted">
                          {acc.utilisation_pct === null
                            ? '—'
                            : formatINR(acc.paydown_to_30_pct, { decimals: 2 })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: Payment & enquiry record */}
      <section aria-labelledby="section-payments">
        <SectionHeading title="2. Payment and enquiry record" />

        <FigureRow
          id="L4"
          label="Missed or late payments (last 12 months)"
          sublabel={`Payment risk: ${metrics.payment_risk_level}`}
          value={String(profile.missed_payments_12m)}
          urgent={profile.missed_payments_12m >= 2}
          note={paymentNote}
          linkedRecs={byId.L4}
          highlighted={highlightedId === 'L4'}
          backLink={backFor('L4')}
        />

        <FigureRow
          id="L5"
          label="Currently overdue payment"
          value={profile.has_overdue_payment ? 'Yes' : 'No'}
          urgent={Boolean(profile.has_overdue_payment)}
          note={overdueNote}
          linkedRecs={byId.L5}
          highlighted={highlightedId === 'L5'}
          backLink={backFor('L5')}
        />

        <FigureRow
          id="L6"
          label="Auto-pay"
          value={
            profile.uses_autopay === null
              ? 'Not specified'
              : profile.uses_autopay
                ? 'Yes'
                : 'No'
          }
          note={autopayNote}
          linkedRecs={byId.L6}
          highlighted={highlightedId === 'L6'}
          backLink={backFor('L6')}
        />

        <FigureRow
          id="L7"
          label="Hard enquiries (last 6 months)"
          sublabel={`A check a lender makes when you apply for a new card or loan — checking your own report does not count. Risk: ${metrics.enquiry_risk_level}`}
          value={String(profile.recent_enquiries_6m)}
          urgent={profile.recent_enquiries_6m >= 5}
          note={enquiryNote}
          linkedRecs={byId.L7}
          highlighted={highlightedId === 'L7'}
          backLink={backFor('L7')}
        />

        <FigureRow
          id="L8"
          label="Unfamiliar or disputed account"
          value={profile.has_unfamiliar_account ? 'Yes' : 'No'}
          urgent={Boolean(profile.has_unfamiliar_account)}
          note={unfamiliarNote}
          linkedRecs={byId.L8}
          highlighted={highlightedId === 'L8'}
          backLink={backFor('L8')}
        />

        <FigureRow
          id="L9"
          label="Oldest account age"
          value={formatAccountAge(profile.oldest_account_months)}
          linkedRecs={byId.L9}
          highlighted={highlightedId === 'L9'}
          backLink={backFor('L9')}
        />
      </section>

      {/* Section 3: Data completeness & checks */}
      <section aria-labelledby="section-quality">
        <SectionHeading title="3. Data completeness and checks" />

        <FigureRow
          id="L10"
          label="Profile completeness"
          value={`${metrics.profile_completeness_pct}%`}
          note={completenessNote}
          linkedRecs={byId.L10}
          highlighted={highlightedId === 'L10'}
          backLink={backFor('L10')}
        />

        <FigureRow
          id="L11"
          label="Consistency checks"
          value={
            inconsistencies.length > 0
              ? `${inconsistencies.length} mismatch${inconsistencies.length === 1 ? '' : 'es'}`
              : 'No mismatches'
          }
          note={consistencyNote}
          linkedRecs={byId.L11}
          highlighted={highlightedId === 'L11'}
          backLink={backFor('L11')}
        />
      </section>

      {/* One clear next step */}
      <section className="border-t border-ink pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="font-serif text-[16px] text-ink-muted">
          Next step: turn these figures into a ranked list of actions.
          {firstAction && (
            <span className="ml-1 text-ink">
              Top action: {firstAction.title}.
            </span>
          )}
        </p>

        <Link
          to="/actions"
          className="text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep shrink-0 self-start sm:self-center"
        >
          See your action plan
        </Link>
      </section>

      {generalRecs.length > 0 && (
        <p className="font-sans text-[12.5px] text-ink-muted">
          General habit:{' '}
          {generalRecs.map((g, i) => (
            <span key={g.task_id}>
              {i > 0 ? ', ' : ''}
              <Link
                to={`/actions#${encodeURIComponent(g.rule_code)}`}
                state={{ backTo: '/analysis', backLabel: 'Back to Where I stand' }}
                className="text-cobalt underline underline-offset-2"
              >
                {g.title} ({formatStatusLabel(g.status)})
              </Link>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}
