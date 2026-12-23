import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { credpathApi } from '../api/credpathApi';
import { useCredPath } from '../context/CredPathContext';
import { formatDateTime, formatPriorityLabel, formatStatusLabel } from '../utils/format';
import { describeTriggerFigure } from '../utils/ledgerRefs';
import { RecommendationCard } from '../components/domain/RecommendationCard';
import { PriorityTimeline } from '../components/visuals/PriorityTimeline';

const PRIORITIES = [
  { value: '', label: 'All' },
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const TRACKER_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
];

export default function ActionPlanPage({ defaultView = 'recommendations' }) {
  const {
    profile,
    metrics,
    hasProfile,
    isDemo,
    health,
    loading: ctxLoading,
    error: ctxError,
    mutating,
    loadDemo,
    refreshDashboard,
    updateTask,
  } = useCredPath();

  const location = useLocation();
  const [view, setView] = useState(() =>
    location.pathname === '/recommendations' || location.hash ? 'recommendations' : defaultView
  );
  const [priority, setPriority] = useState('');
  const [trackerTab, setTrackerTab] = useState('all');
  const [showAll, setShowAll] = useState(false);

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    completed: 0,
    completion_pct: 0,
  });
  const [noteDrafts, setNoteDrafts] = useState({});
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [focusedRule, setFocusedRule] = useState('');
  const [highlightedRule, setHighlightedRule] = useState('');

  useEffect(() => {
    if (location.hash) {
      setView('recommendations');
      setShowAll(true);
    } else if (location.pathname === '/recommendations') {
      setView('recommendations');
    }
  }, [location.pathname, location.hash]);

  const loadData = useCallback(async () => {
    if (!hasProfile) return;
    setFetching(true);
    setFetchError(null);
    try {
      const res = await credpathApi.getRecommendations(
        view === 'recommendations' ? { priority } : {}
      );
      const list = res.data.recommendations || [];
      setItems(list);
      setSummary(
        res.data.tasks_summary || {
          total: 0,
          pending: 0,
          in_progress: 0,
          completed: 0,
          completion_pct: 0,
        }
      );
      setNoteDrafts((prev) => {
        const next = { ...prev };
        list.forEach((t) => {
          if (!(t.task_id in next)) {
            next[t.task_id] = t.user_note || '';
          }
        });
        return next;
      });
    } catch (err) {
      setFetchError(err.message);
    } finally {
      setFetching(false);
    }
  }, [hasProfile, priority, view]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const hash = location.hash ? decodeURIComponent(location.hash.slice(1)) : '';
    setFocusedRule(hash);
    if (!hash || !items.length || view !== 'recommendations') return undefined;
    setHighlightedRule(hash);
    const el = document.getElementById(hash);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const timer = setTimeout(() => setHighlightedRule(''), 2600);
    return () => clearTimeout(timer);
  }, [location.hash, items, view]);

  const handleStatusChange = async (taskId, payload) => {
    setBusyTaskId(taskId);
    try {
      await updateTask(taskId, payload);
      await loadData();
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleSaveNote = async (taskId) => {
    setBusyTaskId(taskId);
    try {
      const note = (noteDrafts[taskId] || '').trim();
      await updateTask(taskId, { user_note: note || null });
      await loadData();
    } finally {
      setBusyTaskId(null);
    }
  };

  if (ctxLoading) {
    return (
      <div className="max-w-[1040px] py-6 space-y-4" aria-busy="true">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          What should I do next?
        </h1>
        <p className="font-serif italic text-[16px] text-ink-muted">Loading your action plan…</p>
      </div>
    );
  }

  if (health.status === 'offline' && !hasProfile) {
    return (
      <div className="max-w-[720px] py-6 space-y-4">
        <h1 className="font-serif text-[30px] font-normal tracking-[-0.015em] text-ink">
          What should I do next?
        </h1>
        <div className="border-l-2 border-urgent bg-urgent-tint pl-4 pr-5 py-3.5 space-y-2">
          <p className="font-serif text-[16px] text-ink">
            Backend unreachable at localhost:5000. Your action plan cannot be loaded right now.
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
          What should I do next?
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
          What should I do next?
        </h1>
        <div className="border-t border-ink pt-5 space-y-4">
          <p className="font-serif text-[17px] leading-relaxed text-ink">
            Enter your credit numbers first so CredPath can build a prioritised action plan tied directly to your figures.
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

  const visibleRecs = showAll || priority ? items : items.slice(0, 3);
  const hasMoreRecs = !priority && items.length > 3;
  const highlightIndex = visibleRecs.findIndex((item) => item.rule_code !== 'ANNUAL_BUREAU_CHECK');
  const filteredTasks =
    trackerTab === 'all' ? items : items.filter((item) => item.status === trackerTab);

  return (
    <div className="max-w-[1040px] space-y-6 font-sans">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-[30px] sm:text-[32px] leading-[1.12] font-normal tracking-[-0.015em] text-ink">
            What should I do next?
          </h1>
          <p className="text-[13.5px] text-ink-muted">
            {isDemo ? 'Sample data · ' : ''}
            {summary.completed} of {summary.total} actions completed ({summary.completion_pct}%). No score-point predictions.
          </p>
        </div>

        {/* Two views inside Action plan: Recommendations | Improvement tracker */}
        <div className="inline-flex border border-cobalt rounded-[2px] shrink-0" role="tablist" aria-label="Action plan views">
          <button
            type="button"
            role="tab"
            aria-selected={view === 'recommendations'}
            onClick={() => setView('recommendations')}
            className={`px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              view === 'recommendations'
                ? 'bg-cobalt-btn text-white'
                : 'bg-paper text-cobalt hover:bg-cobalt-tint'
            }`}
          >
            Recommendations
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === 'tracker'}
            onClick={() => setView('tracker')}
            className={`px-3.5 py-1.5 text-[13px] font-medium border-l border-cobalt transition-colors ${
              view === 'tracker'
                ? 'bg-cobalt-btn text-white'
                : 'bg-paper text-cobalt hover:bg-cobalt-tint'
            }`}
          >
            Improvement tracker
          </button>
        </div>
      </header>

      {/* Hairline progress line */}
      <div className="w-full h-[3px] bg-rule-light" aria-label={`Completed ${summary.completion_pct}% of actions`}>
        <div
          className="h-full bg-annotate transition-all"
          style={{ width: `${summary.completion_pct}%` }}
        />
      </div>

      {fetchError && (
        <div role="alert" className="border-l-2 border-urgent pl-4 py-2 space-y-2">
          <p className="font-serif text-[15px] text-ink">Could not load actions: {fetchError}</p>
          <button
            type="button"
            onClick={loadData}
            className="text-[13px] font-medium px-3 py-1 border border-ink rounded-[2px]"
          >
            Retry request
          </button>
        </div>
      )}

      {view === 'recommendations' ? (
        <div className="space-y-6">
          {/* Priority filter line */}
          <div className="border-t border-b border-rule py-2.5 flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label="Filter by priority">
            <span className="text-[12.5px] text-ink-muted">Priority</span>
            {PRIORITIES.map((opt) => (
              <button
                key={opt.value || 'all'}
                type="button"
                onClick={() => setPriority(opt.value)}
                className={`text-[13.5px] pb-0.5 transition-colors ${
                  priority === opt.value
                    ? 'font-medium text-ink border-b-2 border-annotate'
                    : 'text-ink-muted hover:text-ink border-b-2 border-transparent'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {fetching && items.length === 0 ? (
            <p className="font-serif italic text-[15.5px] text-ink-muted py-4">Loading…</p>
          ) : visibleRecs.length === 0 ? (
            <p className="font-serif italic text-[16px] text-ink-muted py-4">
              No recommendations match this priority.
            </p>
          ) : (
            <>
              <PriorityTimeline
                recommendations={visibleRecs}
                profile={profile}
                metrics={metrics}
                selectedRuleCode={focusedRule || visibleRecs[0]?.rule_code}
                onSelectRule={(ruleCode) => {
                  setFocusedRule(ruleCode);
                  const el = document.getElementById(ruleCode);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }}
              />

              <div className="space-y-2">
                {visibleRecs.map((item, idx) => {
                  const backLink =
                    location.state?.backTo && focusedRule === item.rule_code
                      ? {
                          to: location.state.backTo,
                          label: location.state.backLabel || 'Back',
                        }
                      : null;
                  return (
                    <RecommendationCard
                      key={item.task_id}
                      item={item}
                      profile={profile}
                      metrics={metrics}
                      busy={busyTaskId === item.task_id}
                      highlightTrigger={idx === highlightIndex}
                      isFocused={focusedRule === item.rule_code}
                      isJumpHighlighted={highlightedRule === item.rule_code}
                      backLink={backLink}
                      onSelect={(ruleCode) => setFocusedRule(ruleCode)}
                      onStatusChange={handleStatusChange}
                    />
                  );
                })}
              </div>

              {hasMoreRecs && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAll((prev) => !prev)}
                    className="text-[13.5px] font-medium px-4 py-2 border border-ink text-ink rounded-[2px] hover:bg-paper-bright"
                  >
                    {showAll ? 'Show top 3 only' : `Show all (${items.length})`}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Tracker status tabs */}
          <div className="border-t border-b border-rule py-2.5 flex flex-wrap items-center gap-x-5 gap-y-2" role="tablist" aria-label="Filter tasks by status">
            {TRACKER_TABS.map((tab) => {
              const count =
                tab.key === 'all'
                  ? summary.total
                  : tab.key === 'pending'
                    ? summary.pending
                    : tab.key === 'in_progress'
                      ? summary.in_progress
                      : summary.completed;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={trackerTab === tab.key}
                  onClick={() => setTrackerTab(tab.key)}
                  className={`text-[13.5px] pb-0.5 tabular-nums transition-colors ${
                    trackerTab === tab.key
                      ? 'font-medium text-ink border-b-2 border-annotate'
                      : 'text-ink-muted hover:text-ink border-b-2 border-transparent'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          {filteredTasks.length === 0 ? (
            <p className="font-serif italic text-[16px] text-ink-muted py-4">
              No {trackerTab === 'all' ? '' : formatStatusLabel(trackerTab).toLowerCase()} tasks right now.
            </p>
          ) : (
            <div className="divide-y divide-rule">
              {filteredTasks.map((task) => {
                const busy = busyTaskId === task.task_id;
                const trigger = describeTriggerFigure(task, profile, metrics);
                const isUrgent = task.priority === 'critical';
                const draft = noteDrafts[task.task_id] ?? '';
                const noteDirty = draft.trim() !== (task.user_note || '').trim();

                return (
                  <article
                    key={task.task_id}
                    className={`py-5 space-y-3 ${
                      isUrgent ? 'bg-urgent-tint -mx-3 px-3 border-l-2 border-l-zone-red' : ''
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                      <div className="space-y-1 max-w-[68ch]">
                        <div className="flex flex-wrap items-baseline gap-x-2 text-[12.5px]">
                          <span className={`font-semibold tabular-nums ${isUrgent ? 'text-zone-red-text' : 'text-cobalt'}`}>
                            {task.priority_rank}.
                          </span>
                          <span className={isUrgent ? 'text-zone-red-text font-medium' : 'text-ink-muted'}>
                            {formatPriorityLabel(task.priority)} priority
                          </span>
                        </div>
                        <h2 className="font-serif text-[19px] font-medium text-ink">
                          <span className={`pen-strike-text ${task.status === 'completed' ? 'is-done' : ''}`}>
                            {task.title}
                          </span>
                        </h2>
                        {trigger && (
                          <p className="text-[12.5px] text-ink-muted">
                            {trigger.because}.{' '}
                            <Link
                              to={`/analysis#${trigger.anchorId}`}
                              state={{ backTo: '/actions', backLabel: 'Back to Action plan' }}
                              className="text-cobalt font-medium underline underline-offset-2 hover:text-ink"
                            >
                              See this figure
                            </Link>
                          </p>
                        )}
                        <p className="text-[13.5px] text-ink-muted">{task.recommended_action}</p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label htmlFor={`tracker-status-${task.task_id}`} className="sr-only">
                          Status for {task.title}
                        </label>
                        <select
                          id={`tracker-status-${task.task_id}`}
                          value={task.status}
                          disabled={busy}
                          onChange={(e) => handleStatusChange(task.task_id, { status: e.target.value })}
                          className="bg-paper-bright border border-rule rounded-[2px] px-2.5 py-1.5 text-[13px] font-medium text-ink hover:border-ink disabled:opacity-50"
                        >
                          <option value="pending">Pending</option>
                          <option value="in_progress">In progress</option>
                          <option value="completed">Completed</option>
                        </select>
                        {busy && <span className="text-[12px] text-ink-muted">Saving…</span>}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 max-w-[68ch]">
                      <label htmlFor={`note-${task.task_id}`} className="sr-only">
                        Personal note for {task.title}
                      </label>
                      <input
                        id={`note-${task.task_id}`}
                        type="text"
                        maxLength={500}
                        placeholder="Add a note (e.g., Paid ₹20,000 before statement date)"
                        value={draft}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [task.task_id]: e.target.value }))
                        }
                        className="flex-1 bg-paper-bright border border-rule rounded-[2px] px-3 py-1.5 text-[13px] text-ink placeholder:text-ink-muted focus:border-annotate"
                      />
                      <button
                        type="button"
                        disabled={busy || !noteDirty}
                        onClick={() => handleSaveNote(task.task_id)}
                        className={`text-[13px] font-medium px-3.5 py-1.5 rounded-[2px] border shrink-0 ${
                          noteDirty
                            ? 'bg-cobalt-btn text-white border-cobalt-btn hover:bg-cobalt-deep'
                            : 'border-rule text-ink-muted disabled:opacity-50'
                        }`}
                      >
                        Save note
                      </button>
                    </div>

                    {task.completed_at && (
                      <p className="font-serif italic text-[13px] text-ink-muted">
                        Completed on <span className="font-serif-tabular">{formatDateTime(task.completed_at)}</span>.
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* One clear next step */}
      <div className="border-t border-ink pt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-serif text-[16px] text-ink-muted">
          Next step: watch your snapshots update as you complete actions.
        </p>
        <Link
          to="/progress"
          className="text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
        >
          Check your progress
        </Link>
      </div>
    </div>
  );
}
