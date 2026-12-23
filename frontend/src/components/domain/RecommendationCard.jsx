import { Link } from 'react-router-dom';
import { formatPriorityLabel } from '../../utils/format';
import { describeTriggerFigure } from '../../utils/ledgerRefs';

const PAYDOWN_RULES = new Set([
  'OVER_LIMIT_UTILISATION',
  'HIGH_UTILISATION',
  'ELEVATED_UTILISATION',
  'ACCOUNT_LEVEL_HIGH_UTILISATION',
]);

export function RecommendationCard({
  item,
  profile,
  metrics,
  onStatusChange,
  onSelect,
  busy = false,
  highlightTrigger = false,
  isFocused = false,
  isJumpHighlighted = false,
  backLink = null,
}) {
  const trigger = describeTriggerFigure(item, profile, metrics);
  const isUrgent = item.priority === 'critical' || Boolean(trigger?.urgent);
  const isPaydown = PAYDOWN_RULES.has(item.rule_code);

  const handleSelect = async (e) => {
    const newStatus = e.target.value;
    if (onStatusChange && newStatus !== item.status) {
      await onStatusChange(item.task_id, { status: newStatus });
    }
  };

  return (
    <article
      id={item.rule_code}
      onClick={() => onSelect && onSelect(item.rule_code)}
      className={`jump-target border-t pt-5 pb-6 ${
        isJumpHighlighted
          ? 'is-highlighted -mx-3 px-3 border-cobalt'
          : isFocused
            ? 'bg-cobalt-tint -mx-3 px-3 border-l-2 border-l-cobalt border-t-cobalt'
            : isUrgent
              ? 'border-zone-red bg-urgent-tint -mx-3 px-3 border-l-2 border-l-zone-red'
              : 'border-ink'
      }`}
    >
      {/* Entry metadata line + status control */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-rule-light">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-sans text-[12.5px]">
          <span className={`font-semibold tabular-nums ${isUrgent ? 'text-zone-red-text' : 'text-cobalt'}`}>
            {item.priority_rank}.
          </span>
          <span className={isUrgent ? 'text-zone-red-text font-medium' : 'text-ink font-medium'}>
            {formatPriorityLabel(item.priority)} priority
          </span>
          <span className="text-ink-muted">· {item.category}</span>
          {backLink && (
            <Link
              to={backLink.to}
              onClick={(e) => e.stopPropagation()}
              className="ml-1 text-cobalt font-medium underline underline-offset-[3px] hover:text-ink"
            >
              {backLink.label}
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label
            htmlFor={`rec-status-${item.task_id}`}
            className="font-sans text-[12.5px] text-ink-muted"
          >
            Status
          </label>
          <select
            id={`rec-status-${item.task_id}`}
            value={item.status}
            disabled={busy}
            onChange={handleSelect}
            className="font-sans text-[13px] font-medium bg-paper-bright border border-rule text-ink rounded-[2px] px-2.5 py-1 hover:border-ink disabled:opacity-50"
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In progress</option>
            <option value="completed">Completed</option>
          </select>
          {busy && <span className="font-sans text-[12px] text-ink-muted">Saving…</span>}
        </div>
      </div>

      {/* Main prose + linked trigger figure in margin */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-8 gap-y-5 pt-4">
        <div className="lg:col-span-8 space-y-3 min-w-0">
          <h2 className="font-serif text-[21px] sm:text-[22px] leading-[1.22] font-medium text-ink">
            <span className={`pen-strike-text ${item.status === 'completed' ? 'is-done' : ''}`}>
              {item.title}
            </span>
          </h2>

          {/* Plain "Because..." line directly under the title */}
          {trigger ? (
            <p className="font-sans text-[13.5px] text-ink-muted">
              {trigger.because}.{' '}
              <Link
                to={`/analysis#${trigger.anchorId}`}
                state={{ backTo: `/actions#${item.rule_code}`, backLabel: 'Back to Action plan' }}
                onClick={(e) => e.stopPropagation()}
                className="text-cobalt font-medium underline underline-offset-[3px] hover:text-ink"
              >
                See this figure
              </Link>
            </p>
          ) : (
            <p className="font-sans text-[13.5px] text-ink-muted">
              A general habit worth keeping once a year.
            </p>
          )}

          {/* Concise action summary visible immediately */}
          <p className="font-serif text-[16px] leading-[1.55] text-ink max-w-[64ch]">
            {item.recommended_action}
          </p>

          {isPaydown && (
            <div>
              <Link
                to="/simulator"
                onClick={(e) => e.stopPropagation()}
                className="inline-block font-sans text-[13px] font-medium px-3 py-1 bg-violet-btn text-white rounded-[2px] hover:opacity-90"
              >
                Test this paydown in Simulator
              </Link>
            </div>
          )}

          {/* Expandable explanation on request */}
          <details className="pt-1 max-w-[64ch]" onClick={(e) => e.stopPropagation()}>
            <summary className="font-sans text-[13px] font-medium text-ink-muted hover:text-ink cursor-pointer select-none">
              Why this was raised and expected benefit
            </summary>
            <div className="mt-3 pl-3.5 border-l border-rule space-y-3">
              <div>
                <h3 className="font-sans text-[12px] font-medium text-ink-muted mb-0.5">
                  Why this was raised
                </h3>
                <p className="font-serif text-[15px] leading-[1.55] text-ink">
                  {item.explanation}
                </p>
              </div>
              <div>
                <h3 className="font-sans text-[12px] font-medium text-ink-muted mb-0.5">
                  Expected benefit
                </h3>
                <p className="font-serif text-[14.5px] leading-[1.55] text-ink-muted">
                  {item.expected_benefit}
                </p>
              </div>
            </div>
          </details>
        </div>

        {/* Desktop margin column: exact triggering figure (plain name only) */}
        <aside className="hidden lg:block lg:col-span-4 pl-5 border-l border-rule">
          {trigger ? (
            <div className="space-y-1.5">
              <div className="font-sans text-[12.5px] text-ink-muted">{trigger.label}</div>
              <div
                className={`font-sans text-[20px] font-semibold tabular-nums leading-tight ${
                  isUrgent && !highlightTrigger ? 'text-zone-red-text' : 'text-ink'
                }`}
              >
                {highlightTrigger ? (
                  <mark className="figure-highlight">{trigger.value}</mark>
                ) : (
                  trigger.value
                )}
              </div>
              <p className="font-sans text-[12.5px] text-ink-muted leading-snug tabular-nums">
                {trigger.detail}
              </p>
              <Link
                to={`/analysis#${trigger.anchorId}`}
                state={{ backTo: `/actions#${item.rule_code}`, backLabel: 'Back to Action plan' }}
                onClick={(e) => e.stopPropagation()}
                className={`inline-block pt-1 font-sans text-[12.5px] font-medium underline underline-offset-[3px] ${
                  isUrgent ? 'text-zone-red-text hover:text-ink' : 'text-cobalt hover:text-ink'
                }`}
              >
                See this figure
              </Link>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="font-sans text-[12.5px] text-ink-muted">General habit</p>
              <p className="font-serif italic text-[14.5px] text-ink-muted leading-snug">
                Checking your own credit report is free once a year per bureau and does not affect your score.
              </p>
            </div>
          )}
        </aside>
      </div>
    </article>
  );
}
