import { Link, useNavigate } from 'react-router-dom';
import { useCredPath } from '../context/CredPathContext';
import { formatDateTime, formatINR, formatPct } from '../utils/format';
import { DEMO_PERSONA_OPTIONS } from '../utils/validation';
import { getUtilisationZone, UtilisationRuler } from '../components/visuals/StatementVisuals';

function cleanPersonaName(name = '') {
  return name.replace(/\s*\(demo\)\s*/i, '').trim() || 'Sample profile';
}

function activePersonaId(profile) {
  if (!profile?.is_demo) return null;
  const lower = (profile.display_name || '').toLowerCase();
  if (lower.includes('meera')) return 'meera';
  if (lower.includes('rohan')) return 'rohan';
  if (lower.includes('aarav')) return 'aarav';
  return null;
}

export default function AccountPage() {
  const {
    profile,
    metrics,
    tasksSummary,
    recentProgress,
    hasProfile,
    isDemo,
    health,
    loading,
    mutating,
    loadDemo,
    exitDemo,
  } = useCredPath();
  const navigate = useNavigate();

  const currentPersona = activePersonaId(profile);
  const openActions = tasksSummary
    ? tasksSummary.pending + tasksSummary.in_progress
    : 0;
  const completedActions = tasksSummary ? tasksSummary.completed : 0;
  const lastSnapshot =
    recentProgress && recentProgress.length > 0
      ? recentProgress[recentProgress.length - 1]
      : null;
  const lastSnapshotDate = lastSnapshot?.recorded_at || metrics?.calculated_at || null;
  const zone = getUtilisationZone(metrics?.utilisation_pct ?? null);

  const handleExitDemo = () => {
    exitDemo();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="max-w-[820px] py-6 space-y-4" aria-busy="true">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Demo account
        </h1>
        <p className="font-serif italic text-[16px] text-ink-muted">Loading account…</p>
      </div>
    );
  }

  return (
    <div className="max-w-[860px] space-y-8 font-sans">
      {/* Header */}
      <header className="space-y-3 border-b border-ink pb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {isDemo ? (
            <span className="px-2.5 py-0.5 text-[12px] font-semibold bg-cobalt-btn text-white rounded-[2px]">
              Demo account
            </span>
          ) : hasProfile ? (
            <span className="px-2.5 py-0.5 text-[12px] font-semibold bg-cobalt-tint text-cobalt rounded-[2px]">
              Your saved profile
            </span>
          ) : (
            <span className="px-2.5 py-0.5 text-[12px] font-semibold bg-cobalt-tint text-cobalt rounded-[2px]">
              Demo account
            </span>
          )}
          <span className="text-[12.5px] text-ink-muted">
            No login, password, email, phone, PAN, Aadhaar, or bank details
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-3">
          <h1 className="font-serif text-[30px] sm:text-[32px] leading-[1.15] font-normal tracking-[-0.015em] text-ink">
            {hasProfile && profile ? cleanPersonaName(profile.display_name) : 'Choose a demo account'}
          </h1>
          {hasProfile && isDemo && (
            <button
              type="button"
              onClick={handleExitDemo}
              className="text-[13px] font-medium px-3.5 py-1.5 border border-ink text-ink rounded-[2px] hover:bg-paper-bright self-start sm:self-center"
            >
              Exit demo
            </button>
          )}
        </div>

        {hasProfile && profile?.profile_label && (
          <p className="text-[13.5px] text-ink-muted">{profile.profile_label}</p>
        )}
      </header>

      {/* Active Summary (shown whenever a profile is loaded) */}
      {hasProfile && profile && metrics && (
        <section className="space-y-5" aria-labelledby="account-summary-heading">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="account-summary-heading" className="font-serif text-[21px] font-medium text-ink">
              Current summary
            </h2>
            <div className="flex items-center gap-2.5">
              <span
                className="px-2 py-0.5 text-[11.5px] font-semibold rounded-[2px]"
                style={{ backgroundColor: zone.badgeBg, color: zone.badgeText }}
              >
                {metrics.utilisation_band}
              </span>
              <span className="text-[22px] font-semibold tabular-nums">
                {metrics.utilisation_pct === null ? (
                  <span className="text-ink-muted">N/A</span>
                ) : (
                  <mark className="figure-highlight">{formatPct(metrics.utilisation_pct)}</mark>
                )}
              </span>
            </div>
          </div>

          <UtilisationRuler
            utilisationPct={metrics.utilisation_pct}
            paydownTo100={metrics.paydown_to_100_pct}
            paydownTo30={metrics.paydown_to_30_pct}
            paydownTo10={metrics.paydown_to_10_pct}
            animateOnMount
          />

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4 border-t border-rule pt-4 text-[14px]">
            <div>
              <dt className="text-[12.5px] text-ink-muted">Open actions</dt>
              <dd className="text-[22px] font-semibold text-ink tabular-nums mt-0.5">
                {openActions}
              </dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-ink-muted">Completed actions</dt>
              <dd className="text-[22px] font-semibold text-ink tabular-nums mt-0.5">
                {completedActions}
              </dd>
            </div>
            <div>
              <dt className="text-[12.5px] text-ink-muted">Last snapshot</dt>
              <dd className="text-[14.5px] font-medium text-ink tabular-nums mt-1.5">
                {lastSnapshotDate ? formatDateTime(lastSnapshotDate) : 'No snapshots yet'}
              </dd>
            </div>
          </dl>

          <p className="text-[13px] text-ink-muted tabular-nums">
            Balance: {formatINR(profile.outstanding_balance)} of {formatINR(profile.total_credit_limit)} credit limit.
          </p>

          {/* Direct action links */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/profile"
              className="text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
            >
              Edit numbers
            </Link>
            <Link
              to="/actions"
              className="text-[13.5px] font-medium px-4 py-2 border border-cobalt text-cobalt rounded-[2px] hover:bg-cobalt-tint"
            >
              See action plan
            </Link>
            <Link
              to="/progress"
              className="text-[13.5px] font-medium px-4 py-2 border border-rule text-ink rounded-[2px] hover:border-ink"
            >
              View progress
            </Link>
          </div>
        </section>
      )}

      {/* Switcher for Aarav, Meera, and Rohan */}
      <section className="border-t border-ink pt-5 space-y-4" aria-labelledby="switcher-heading">
        <div className="space-y-1">
          <h2 id="switcher-heading" className="font-serif text-[21px] font-medium text-ink">
            Switch demo persona
          </h2>
          <p className="text-[13px] text-ink-muted">
            Select a seeded sample profile to update every page across CredPath. Existing saved rows are never deleted.
          </p>
        </div>

        <div className="divide-y divide-rule border-t border-b border-rule">
          {DEMO_PERSONA_OPTIONS.map((persona) => {
            const isCurrent = isDemo && currentPersona === persona.id;
            return (
              <div
                key={persona.id}
                className={`py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  isCurrent ? 'bg-cobalt-tint -mx-3 px-3 border-l-2 border-l-cobalt' : ''
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-serif text-[18px] font-medium text-ink">
                      {cleanPersonaName(persona.name)}
                    </span>
                    <span className="text-[12px] text-ink-muted">· {persona.tag}</span>
                    {isCurrent && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-cobalt-btn text-white rounded-[2px]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="text-[13px] text-ink-muted tabular-nums">{persona.summary}</p>
                </div>

                <button
                  type="button"
                  disabled={mutating || health.status === 'offline' || isCurrent}
                  onClick={() => loadDemo(persona.id)}
                  className={`text-[13px] font-medium px-4 py-1.5 rounded-[2px] shrink-0 self-start sm:self-center ${
                    isCurrent
                      ? 'border border-rule text-ink-muted cursor-default'
                      : 'bg-cobalt-btn text-white hover:bg-cobalt-deep disabled:opacity-50'
                  }`}
                >
                  {isCurrent ? 'Showing now' : mutating ? 'Switching…' : `Switch to ${cleanPersonaName(persona.name)}`}
                </button>
              </div>
            );
          })}
        </div>

        {hasProfile && !isDemo && (
          <p className="border-l-2 border-zone-marigold bg-paper-bright pl-3.5 pr-4 py-2.5 text-[13px] text-ink">
            <strong>Heads up:</strong> You currently have your own profile open. Switching to a demo persona will save the demo as a separate row in SQLite without deleting yours, <em>but</em> the backend currently loads whichever row was updated most recently. See the backend note before switching if you want one-click switching back to your saved profile.
          </p>
        )}
      </section>
    </div>
  );
}
