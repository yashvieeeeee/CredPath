import { Link } from 'react-router-dom';
import { useCredPath } from '../context/CredPathContext';
import { formatINR, formatPct, formatPriorityLabel, formatStatusLabel } from '../utils/format';
import { describeTriggerFigure } from '../utils/ledgerRefs';
import { DEMO_PERSONA_OPTIONS } from '../utils/validation';
import { getUtilisationZone } from '../components/visuals/StatementVisuals';

function FirstVisit() {
  const { loadDemo, mutating, error, health, refreshDashboard } = useCredPath();

  return (
    <div className="max-w-[780px] space-y-8 font-sans">
      <header className="bg-cobalt-block text-white px-6 sm:px-8 py-8 space-y-5">
        <h1 className="font-serif text-[32px] sm:text-[36px] leading-[1.15] font-normal tracking-[-0.015em] text-white">
          How healthy is my credit right now?
        </h1>
        <p className="font-serif text-[17px] leading-[1.6] text-white/95 max-w-[60ch]">
          Enter a few numbers you already know — your credit limit, current balance, and recent payments. CredPath explains where you stand and what to do first, with no credit bureau login and no PAN, Aadhaar, or card numbers.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={mutating || health.status === 'offline'}
            onClick={() => loadDemo('aarav')}
            className="text-[14px] font-semibold px-5 py-2.5 bg-highlight text-highlight-ink rounded-[2px] hover:bg-white hover:text-[#172033] disabled:opacity-60"
          >
            {mutating ? 'Loading sample…' : 'Try a sample profile'}
          </button>
          <Link
            to="/profile"
            className="text-[14px] font-medium px-5 py-2.5 bg-white text-[#1B368A] rounded-[2px] hover:bg-[#F7F8F6]"
          >
            Enter my numbers
          </Link>
        </div>

        <p className="text-[12.5px] text-white/90">
          Sample profiles are clearly labelled demo data stored locally so you can explore before entering your own figures.
        </p>
      </header>

      {error && (
        <div role="alert" className="border-l-2 border-zone-red bg-urgent-tint pl-4 py-2.5 space-y-2">
          <p className="font-serif text-[15px] text-ink">{error}</p>
          <button
            type="button"
            onClick={() => refreshDashboard()}
            className="text-[13px] font-medium px-3 py-1 bg-cobalt-btn text-white rounded-[2px]"
          >
            Retry request
          </button>
        </div>
      )}

      {/* Expandable other sample options */}
      <details className="border-t border-rule pt-4">
        <summary className="text-[13.5px] font-medium text-annotate hover:text-ink cursor-pointer select-none">
          Choose a different sample profile (Aarav, Meera, or Rohan)
        </summary>
        <div className="mt-4 divide-y divide-rule-light border-t border-rule-light">
          {DEMO_PERSONA_OPTIONS.map((persona) => (
            <div
              key={persona.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[13.5px]"
            >
              <div>
                <span className="font-medium text-ink">{persona.name}</span>
                <span className="text-ink-muted ml-2">· {persona.tag}</span>
                <p className="text-[12.5px] text-ink-muted tabular-nums mt-0.5">{persona.summary}</p>
              </div>
              <button
                type="button"
                disabled={mutating || health.status === 'offline'}
                onClick={() => loadDemo(persona.id)}
                className="text-[13px] font-medium text-annotate underline underline-offset-[3px] hover:text-ink shrink-0 self-start sm:self-center disabled:opacity-45"
              >
                Load sample
              </button>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

export default function DashboardPage() {
  const {
    profile,
    metrics,
    tasksSummary,
    topRecommendations,
    isDemo,
    demoExited,
    hasProfile,
    loading,
    error,
    refreshDashboard,
  } = useCredPath();

  if (loading) {
    return (
      <div className="max-w-[960px] py-6 space-y-4" aria-busy="true">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          How healthy is my credit right now?
        </h1>
        <p className="font-serif italic text-[16px] text-ink-muted">Opening your summary…</p>
      </div>
    );
  }

  if (!hasProfile || !profile || !metrics || (isDemo && demoExited)) return <FirstVisit />;

  const isOverLimit = metrics.utilisation_status === 'OVER_LIMIT';
  const isZeroLimit = metrics.utilisation_pct === null;
  const isCriticalOverall = metrics.overall_risk_level === 'Critical';
  const zone = getUtilisationZone(metrics.utilisation_pct);

  const answerSentence = isOverLimit
    ? `Your balance is over your credit limit by ${formatINR(metrics.paydown_to_100_pct)}. Bringing it back inside the limit is your most urgent step.`
    : isZeroLimit
      ? 'You entered a ₹0 credit limit, so credit usage percentage cannot be calculated yet.'
      : metrics.overall_risk_level === 'Critical'
        ? `Attention needed: you have ${metrics.risk_flag_count} active risk flags on your statement.`
        : metrics.overall_risk_level === 'High'
          ? `Your credit needs attention (${metrics.risk_flag_count} active risk ${metrics.risk_flag_count === 1 ? 'flag' : 'flags'}). Focus on your top action below first.`
          : metrics.overall_risk_level === 'Moderate'
            ? 'Your profile is mostly steady, with one or two habits worth tightening.'
            : 'Your self-reported profile looks healthy, with no major risk flags.';

  return (
    <div className="max-w-[960px] space-y-8 font-sans">
      {/* Solid Cobalt summary block at the top of Home (flat, zero gradients) */}
      <header className="bg-cobalt-block text-white px-6 sm:px-8 py-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-white/90">
          <span>{isDemo ? `Sample data · ${profile.display_name}` : `${profile.display_name} · ${profile.profile_label}`}</span>
          <span
            className="px-2 py-0.5 text-[11.5px] font-semibold rounded-[2px]"
            style={{ backgroundColor: zone.badgeBg, color: zone.badgeText }}
          >
            {metrics.utilisation_band}
          </span>
        </div>

        <h1 className="font-serif text-[30px] sm:text-[34px] leading-[1.15] font-normal tracking-[-0.015em] text-white">
          How healthy is my credit right now?
        </h1>

        <p className="font-serif text-[18.5px] leading-[1.45] text-white/95 max-w-[60ch]">
          {answerSentence}
        </p>

        {/* Key figure highlighted in #F2E46B with ink #172033 text */}
        <div className="pt-3 border-t border-white/25 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-[12px] text-white/85">
              Credit utilisation (how much of your credit limit you are using)
            </p>
            <div className="mt-1.5 text-[28px] sm:text-[32px] font-semibold tabular-nums leading-none">
              {isZeroLimit ? (
                <span className="text-white">N/A</span>
              ) : (
                <mark className="figure-highlight">{formatPct(metrics.utilisation_pct)}</mark>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-[13.5px] tabular-nums">
            <div>
              <p className="text-[11.5px] text-white/80">Balance / Limit</p>
              <p className="font-medium text-white mt-0.5">
                {formatINR(profile.outstanding_balance)} / {formatINR(profile.total_credit_limit)}
              </p>
            </div>
            <div>
              <p className="text-[11.5px] text-white/80">Overall risk</p>
              <p className="font-medium text-white mt-0.5">{metrics.overall_risk_level}</p>
            </div>
            <div>
              <p className="text-[11.5px] text-white/80">Actions done</p>
              <p className="font-medium text-white mt-0.5">
                {tasksSummary.completed} of {tasksSummary.total}
              </p>
            </div>
          </div>
        </div>
      </header>

      {error && (
        <div role="alert" className="border-l-2 border-urgent pl-4 py-2 space-y-2">
          <p className="font-serif text-[15px] text-ink">{error}</p>
          <button
            type="button"
            onClick={() => refreshDashboard()}
            className="text-[13px] font-medium px-3 py-1 border border-ink rounded-[2px]"
          >
            Retry request
          </button>
        </div>
      )}

      {/* Remove duplicate key figures dl since summary sits in the solid Cobalt block above */}
      {isCriticalOverall && (
        <div className="border-l-4 border-zone-red bg-urgent-tint px-4 py-3 text-[13.5px] text-ink">
          <strong className="text-zone-red-text">Urgent items detected.</strong> Review your top actions below first.
        </div>
      )}

      {/* Top 3 actions */}
      <section className="space-y-2">
        <div className="border-t border-ink pt-3 pb-1 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-[20px] font-medium text-ink">Your top 3 actions</h2>
          <Link
            to="/actions"
            className="text-[13px] font-medium text-annotate underline underline-offset-[3px] hover:text-ink"
          >
            Open full action plan
          </Link>
        </div>

        <div className="divide-y divide-rule-light border-t border-rule">
          {topRecommendations.map((rec) => {
            const trigger = describeTriggerFigure(rec, profile, metrics);
            const urgent = rec.priority === 'critical';
            return (
              <div
                key={rec.task_id}
                className={`py-3.5 grid grid-cols-1 md:grid-cols-12 gap-x-6 gap-y-1 items-baseline ${
                  urgent ? 'bg-urgent-tint -mx-3 px-3 border-l-2 border-l-zone-red' : ''
                }`}
              >
                <div className="md:col-span-3 text-[12.5px] flex flex-wrap gap-x-2">
                  <span className={`font-semibold tabular-nums ${urgent ? 'text-zone-red-text' : 'text-cobalt'}`}>
                    {rec.priority_rank}.
                  </span>
                  <span className={urgent ? 'text-zone-red-text font-medium' : 'text-ink-muted'}>
                    {formatPriorityLabel(rec.priority)} priority
                  </span>
                </div>
                <div className="md:col-span-7 space-y-0.5">
                  <Link
                    to={`/actions#${encodeURIComponent(rec.rule_code)}`}
                    state={{ backTo: '/', backLabel: 'Back to Home' }}
                    className={`font-serif text-[17px] font-medium hover:text-cobalt hover:underline underline-offset-[3px] ${
                      rec.status === 'completed' ? 'line-through text-ink-muted' : 'text-ink'
                    }`}
                  >
                    {rec.title}
                  </Link>
                  {trigger && (
                    <p className="text-[12.5px] text-ink-muted">
                      {trigger.because}.{' '}
                      <Link
                        to={`/analysis#${trigger.anchorId}`}
                        state={{ backTo: '/', backLabel: 'Back to Home' }}
                        className="text-cobalt underline underline-offset-2 hover:text-ink"
                      >
                        See this figure
                      </Link>
                    </p>
                  )}
                </div>
                <div className="md:col-span-2 md:text-right text-[12.5px] text-ink-muted">
                  {formatStatusLabel(rec.status)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* One clear next step */}
      <div className="border-t border-ink pt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-serif text-[16px] text-ink-muted">
          Next step: see the visual breakdown behind these numbers.
        </p>
        <Link
          to="/analysis"
          className="text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
        >
          See where you stand
        </Link>
      </div>
    </div>
  );
}
