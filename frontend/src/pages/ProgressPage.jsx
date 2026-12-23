import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { credpathApi } from '../api/credpathApi';
import { useCredPath } from '../context/CredPathContext';
import { BalanceTrendChart, UtilisationTrendChart } from '../components/charts/Charts';
import { formatDateTime, formatINR, formatPct } from '../utils/format';

export default function ProgressPage() {
  const {
    hasProfile,
    isDemo,
    health,
    loading: ctxLoading,
    error: ctxError,
    mutating,
    loadDemo,
    refreshDashboard,
  } = useCredPath();

  const [snapshots, setSnapshots] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);

  const loadProgress = useCallback(async () => {
    if (!hasProfile) return;
    setFetching(true);
    setFetchError(null);
    try {
      const res = await credpathApi.getProgress();
      setSnapshots(res.data.snapshots || []);
    } catch (err) {
      setFetchError(err.message);
    } finally {
      setFetching(false);
    }
  }, [hasProfile]);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  if (ctxLoading) {
    return (
      <div className="max-w-[1040px] py-6 space-y-5" aria-busy="true">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Are my habits improving over time?
        </h1>
        <p className="font-serif italic text-[16px] text-ink-muted">Reading snapshot history…</p>
      </div>
    );
  }

  if (health.status === 'offline' && !hasProfile) {
    return (
      <div className="max-w-[720px] py-6 space-y-4">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Are my habits improving over time?
        </h1>
        <div className="border-l-2 border-urgent bg-urgent-tint pl-4 pr-5 py-3.5 space-y-2">
          <p className="font-serif text-[16px] text-ink">
            Backend unreachable at localhost:5000. Historical snapshots cannot be loaded right now.
          </p>
          <button
            type="button"
            onClick={() => refreshDashboard()}
            className="font-sans text-[13px] font-medium px-3.5 py-1.5 border border-ink text-ink rounded-[2px]"
          >
            Retry connection
          </button>
        </div>
      </div>
    );
  }

  if (ctxError && !hasProfile) {
    return (
      <div className="max-w-[720px] py-6 space-y-4">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Are my habits improving over time?
        </h1>
        <div className="border-l-2 border-urgent pl-4 py-2 space-y-3">
          <p className="font-serif text-[16px] text-ink">{ctxError}</p>
          <button
            type="button"
            onClick={() => refreshDashboard()}
            className="font-sans text-[13px] font-medium px-3.5 py-1.5 border border-ink text-ink rounded-[2px]"
          >
            Retry request
          </button>
        </div>
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div className="max-w-[680px] py-8 space-y-5">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          Are my habits improving over time?
        </h1>
        <div className="border-t border-ink pt-5 space-y-4">
          <p className="font-serif text-[17px] leading-relaxed text-ink">
            Enter your credit numbers first to save your starting snapshot and begin tracking changes over time.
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

  const latest = snapshots.length ? snapshots[snapshots.length - 1] : null;

  // Derive real factual change notes between consecutive snapshots (never fabricated).
  const changeNotes = [];
  for (let i = 1; i < snapshots.length; i += 1) {
    const prev = snapshots[i - 1];
    const curr = snapshots[i];
    const parts = [];

    if (prev.utilisation_pct !== null && curr.utilisation_pct !== null && prev.utilisation_pct !== curr.utilisation_pct) {
      const diff = curr.utilisation_pct - prev.utilisation_pct;
      parts.push(
        `utilisation ${diff > 0 ? '+' : '−'}${Math.abs(diff).toFixed(1)} pts (${formatPct(prev.utilisation_pct)} → ${formatPct(curr.utilisation_pct)})`
      );
    }
    if (prev.outstanding_balance !== curr.outstanding_balance) {
      const diff = curr.outstanding_balance - prev.outstanding_balance;
      parts.push(
        `balance ${diff > 0 ? '+' : '−'}${formatINR(Math.abs(diff))}`
      );
    }
    if (prev.total_credit_limit !== curr.total_credit_limit) {
      const diff = curr.total_credit_limit - prev.total_credit_limit;
      parts.push(
        `limit ${diff > 0 ? '+' : '−'}${formatINR(Math.abs(diff))}`
      );
    }
    if (prev.completed_tasks_count !== curr.completed_tasks_count) {
      parts.push(`tasks completed ${prev.completed_tasks_count} → ${curr.completed_tasks_count} of ${curr.total_tasks_count}`);
    }
    if (prev.overall_risk_level !== curr.overall_risk_level) {
      parts.push(`risk ${prev.overall_risk_level} → ${curr.overall_risk_level}`);
    }

    if (parts.length > 0) {
      changeNotes.push({
        id: curr.id,
        when: formatDateTime(curr.recorded_at),
        label: curr.label,
        summary: parts.join(', '),
      });
    }
  }

  return (
    <div className="max-w-[1040px] space-y-8 font-sans">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-[30px] sm:text-[32px] leading-[1.12] font-normal tracking-[-0.015em] text-ink">
            Are my habits improving over time?
          </h1>
          <p className="text-[13.5px] text-ink-muted">
            {isDemo ? 'Sample data · ' : ''}
            A new snapshot is saved whenever you update your numbers, re-run analysis, or complete an action.
          </p>
        </div>

        <div className="text-[13.5px] text-ink tabular-nums shrink-0">
          {snapshots.length} {snapshots.length === 1 ? 'snapshot' : 'snapshots'}
          {latest && latest.utilisation_pct !== null && (
            <>
              {' · Latest: '}
              <mark className="figure-highlight font-semibold">
                {formatPct(latest.utilisation_pct)}
              </mark>
            </>
          )}
        </div>
      </header>

      {fetchError && (
        <div role="alert" className="border-l-2 border-urgent pl-4 py-2 space-y-2">
          <p className="font-serif text-[15px] text-ink">
            Could not load progress history: {fetchError}
          </p>
          <button
            type="button"
            onClick={loadProgress}
            className="text-[13px] font-medium px-3 py-1 border border-ink rounded-[2px]"
          >
            Retry request
          </button>
        </div>
      )}

      {fetching && snapshots.length === 0 ? (
        <p className="font-serif italic text-[15.5px] text-ink-muted py-4">
          Refreshing timeline…
        </p>
      ) : (
        <>
          {snapshots.length < 2 && (
            <div className="border-l-2 border-annotate bg-annotate-tint pl-4 pr-4 py-3 space-y-1 max-w-[70ch]">
              <p className="font-serif text-[15.5px] text-ink">
                One snapshot is saved so far. A trend line needs at least two dated snapshots.
              </p>
              <p className="text-[13px] text-ink-muted leading-relaxed">
                Once you update your profile or change a task status, this chart will connect your utilisation points against the dashed 30% and 10% lines, track balance against limit, and list factual change notes between each recorded date.
              </p>
            </div>
          )}

          {/* Trend plots separated cleanly by rules */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-10 gap-y-8 border-t border-ink pt-5">
            <section className="space-y-3">
              <div>
                <h2 className="font-serif text-[20px] font-medium text-ink">
                  Historical utilisation (%)
                </h2>
                <p className="text-[12.5px] text-ink-muted mt-0.5">
                  Saved snapshots plotted against dashed 30% and 10% guideline lines
                </p>
              </div>
              <UtilisationTrendChart snapshots={snapshots} />
            </section>

            <section className="space-y-3 lg:pl-8 lg:border-l border-rule">
              <div>
                <h2 className="font-serif text-[20px] font-medium text-ink">
                  Balance vs. credit limit
                </h2>
                <p className="text-[12.5px] text-ink-muted mt-0.5">
                  Actual rupee balances stored across snapshots
                </p>
              </div>
              <BalanceTrendChart snapshots={snapshots} />
            </section>
          </div>

          {changeNotes.length > 0 && (
            <section className="border-t border-rule pt-4 space-y-2">
              <h2 className="font-serif text-[18px] font-medium text-ink">
                Notes on real changes
              </h2>
              <ul className="divide-y divide-rule-light text-[13.5px]">
                {[...changeNotes].reverse().map((note) => (
                  <li key={note.id} className="py-2 flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-x-6 gap-y-0.5">
                    <span>
                      <span className="font-medium text-ink">{note.label}:</span>{' '}
                      <span className="font-serif italic text-ink-muted">{note.summary}</span>
                    </span>
                    <span className="text-[12px] text-ink-muted tabular-nums whitespace-nowrap">
                      {note.when}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Expandable saved snapshots table */}
          <details className="border-t border-ink pt-4">
            <summary className="font-serif text-[19px] font-medium text-ink cursor-pointer select-none">
              Show all recorded snapshots ({snapshots.length})
            </summary>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left border-collapse text-[13.5px]">
                <thead>
                  <tr className="border-b border-rule text-[12px] text-ink-muted">
                    <th className="py-2 pr-4 font-medium">Event</th>
                    <th className="py-2 pr-4 font-medium">Recorded</th>
                    <th className="py-2 pr-4 font-medium text-right">Utilisation</th>
                    <th className="py-2 pr-4 font-medium text-right">Balance</th>
                    <th className="py-2 pr-4 font-medium text-right">Limit</th>
                    <th className="py-2 pr-4 font-medium">Risk</th>
                    <th className="py-2 font-medium text-right">Tasks done</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule-light">
                  {[...snapshots].reverse().map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-4 font-medium text-ink">{s.label}</td>
                      <td className="py-2.5 pr-4 text-ink-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(s.recorded_at)}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-ink">
                        {formatPct(s.utilisation_pct)}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-ink-muted">
                        {formatINR(s.outstanding_balance, { decimals: 2 })}
                      </td>
                      <td className="py-2.5 pr-4 text-right tabular-nums text-ink-muted">
                        {formatINR(s.total_credit_limit, { decimals: 2 })}
                      </td>
                      <td
                        className={`py-2.5 pr-4 ${
                          s.overall_risk_level === 'Critical'
                            ? 'text-urgent font-medium'
                            : 'text-ink-muted'
                        }`}
                      >
                        {s.overall_risk_level}
                      </td>
                      <td className="py-2.5 text-right tabular-nums text-ink-muted">
                        {s.completed_tasks_count} / {s.total_tasks_count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          {/* One clear next step */}
          <div className="border-t border-ink pt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="font-serif text-[16px] text-ink-muted">
              Next step: log updated figures after paying down a bill.
            </p>
            <Link
              to="/profile"
              className="text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
            >
              Update my numbers
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
