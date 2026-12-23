import { useTheme } from '../../context/ThemeContext';
import { describeTriggerFigure } from '../../utils/ledgerRefs';
import { formatPriorityLabel } from '../../utils/format';

/**
 * Theme-aware interactive SVG Priority Timeline ordering actions 1, 2, 3 (Critical to Low).
 * Zero internal codes appear in text, tooltips, or screen-reader labels.
 */
export function PriorityTimeline({
  recommendations = [],
  profile,
  metrics,
  selectedRuleCode,
  onSelectRule,
}) {
  const { isDark } = useTheme();
  if (!recommendations.length) return null;

  const ink = isDark ? '#EEF1F7' : '#172033';
  const muted = isDark ? '#A8B3C7' : '#4D586B';
  const rule = isDark ? '#33405A' : '#C9CFD8';
  const surface = isDark ? '#182238' : '#FCFCFB';
  const cobalt = isDark ? '#8FA8FF' : '#2447B3';
  const cobaltTint = isDark ? '#1E2C4D' : '#EBF0FA';
  const red = isDark ? '#FF8E84' : '#B3362B';
  const redTint = isDark ? '#341D24' : '#F9EFEE';

  const sourceOrder = [];
  const sourceMap = new Map();
  recommendations.forEach((rec) => {
    const trigger = describeTriggerFigure(rec, profile, metrics);
    const key = trigger ? trigger.anchorId : 'GENERAL';
    if (!sourceMap.has(key)) {
      const entry = trigger
        ? {
            key,
            label: trigger.label,
            value: trigger.value,
            urgent: trigger.urgent,
          }
        : {
            key: 'GENERAL',
            label: 'General habit',
            value: 'Annual report check',
            urgent: false,
          };
      sourceMap.set(key, entry);
      sourceOrder.push(entry);
    }
  });

  const rowH = 52;
  const topPad = 32;
  const totalRows = Math.max(sourceOrder.length, recommendations.length);
  const svgH = topPad + totalRows * rowH + 16;

  const sourceY = (idx) => {
    if (sourceOrder.length === 1) return topPad + (totalRows * rowH) / 2;
    const span = (totalRows - 1) * rowH;
    return topPad + 22 + (idx / (sourceOrder.length - 1)) * span;
  };
  const actionY = (idx) => topPad + 22 + idx * rowH;

  const selectedRec =
    recommendations.find((r) => r.rule_code === selectedRuleCode) || recommendations[0];
  const selectedTrigger = describeTriggerFigure(selectedRec, profile, metrics);
  const selectedSourceKey = selectedTrigger ? selectedTrigger.anchorId : 'GENERAL';

  const connectors = recommendations.map((rec, aIdx) => {
    const trigger = describeTriggerFigure(rec, profile, metrics);
    const sKey = trigger ? trigger.anchorId : 'GENERAL';
    const sIdx = sourceOrder.findIndex((s) => s.key === sKey);
    const y1 = sourceY(sIdx);
    const y2 = actionY(aIdx);
    const isSelected = selectedRec?.rule_code === rec.rule_code;
    const isUrgent = rec.priority === 'critical' || Boolean(trigger?.urgent);
    return { rec, sKey, y1, y2, isSelected, isUrgent };
  });

  const trim = (txt, max = 32) => (txt.length > max ? `${txt.slice(0, max - 1)}…` : txt);

  return (
    <figure className="space-y-2 border-t border-ink pt-4 pb-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-serif text-[20px] font-medium text-ink">
          Priority map: figure to action
        </h2>
        <span className="text-[12px] text-ink-muted">
          Ordered Critical to Low · Select an action to highlight its figure
        </span>
      </div>

      <div className="hidden sm:block w-full overflow-x-auto">
        <svg
          viewBox={`0 0 820 ${svgH}`}
          className="w-full min-w-[600px] h-auto block font-sans"
          role="group"
          aria-label="Priority map connecting your credit figures on the left to ranked actions on the right"
        >
          <text x={12} y={18} fill={muted} fontSize="11.5" fontWeight="500">
            Your figure
          </text>
          <text x={470} y={18} fill={muted} fontSize="11.5" fontWeight="500">
            Action (ordered by priority)
          </text>

          {connectors
            .filter((c) => !c.isSelected)
            .map((c) => (
              <path
                key={`inactive-${c.rec.task_id}`}
                d={`M 255 ${c.y1} C 355 ${c.y1}, 365 ${c.y2}, 460 ${c.y2}`}
                fill="none"
                stroke={rule}
                strokeWidth="1.25"
              />
            ))}

          {connectors
            .filter((c) => c.isSelected)
            .map((c) => (
              <path
                key={`active-${c.rec.task_id}-${selectedRuleCode}`}
                d={`M 255 ${c.y1} C 355 ${c.y1}, 365 ${c.y2}, 460 ${c.y2}`}
                fill="none"
                stroke={c.isUrgent ? red : cobalt}
                strokeWidth="2.25"
                pathLength="1"
                className="connector-draw"
              />
            ))}

          {sourceOrder.map((src, idx) => {
            const y = sourceY(idx);
            const isActiveSource = src.key === selectedSourceKey;
            return (
              <g key={src.key}>
                {isActiveSource && (
                  <rect
                    key={`src-hl-${src.key}-${selectedRuleCode}`}
                    x={6}
                    y={y - 18}
                    width={244}
                    height={36}
                    fill="#F2E46B"
                    className="highlighter-sweep"
                  />
                )}
                <rect
                  x={6}
                  y={y - 18}
                  width={244}
                  height={36}
                  fill={isActiveSource ? 'transparent' : surface}
                  stroke={isActiveSource ? '#172033' : src.urgent ? red : rule}
                  strokeWidth={isActiveSource ? '1.5' : '1'}
                />
                <text
                  x={16}
                  y={y - 2}
                  fill={isActiveSource ? '#172033' : src.urgent ? red : muted}
                  fontSize="11"
                  fontWeight="500"
                >
                  {trim(src.label, 30)}
                </text>
                <text
                  x={16}
                  y={y + 12}
                  fill={isActiveSource ? '#172033' : src.urgent ? red : ink}
                  fontSize="12.5"
                  fontWeight="600"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {src.value}
                </text>
                <circle
                  cx={255}
                  cy={y}
                  r={isActiveSource ? '4' : '3'}
                  fill={isActiveSource ? (src.urgent ? red : cobalt) : rule}
                />
              </g>
            );
          })}

          {connectors.map((c, idx) => {
            const y = actionY(idx);
            const strokeColor = c.isSelected ? (c.isUrgent ? red : cobalt) : rule;
            const fillColor = c.isSelected ? (c.isUrgent ? redTint : cobaltTint) : surface;
            const isDone = c.rec.status === 'completed';

            return (
              <g
                key={c.rec.task_id}
                role="button"
                tabIndex={0}
                aria-pressed={c.isSelected}
                aria-label={`Action ${c.rec.priority_rank}, ${formatPriorityLabel(c.rec.priority)} priority: ${c.rec.title}`}
                onClick={() => onSelectRule(c.rec.rule_code)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectRule(c.rec.rule_code);
                  }
                }}
                style={{ cursor: 'pointer' }}
              >
                <circle
                  cx={460}
                  cy={y}
                  r={c.isSelected ? '4' : '3'}
                  fill={c.isSelected ? strokeColor : rule}
                />
                <rect
                  x={468}
                  y={y - 18}
                  width={346}
                  height={36}
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={c.isSelected ? '1.5' : '1'}
                />
                <text
                  x={478}
                  y={y - 2}
                  fill={c.isUrgent ? red : cobalt}
                  fontSize="11"
                  fontWeight="600"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {c.rec.priority_rank}. {formatPriorityLabel(c.rec.priority)} priority
                  {isDone ? ' · Completed' : ''}
                </text>
                <text
                  x={478}
                  y={y + 12}
                  fill={isDone ? muted : ink}
                  fontSize="12.5"
                  fontWeight={c.isSelected ? '600' : '400'}
                  textDecoration={isDone ? 'line-through' : undefined}
                >
                  {trim(c.rec.title, 44)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <ol className="sm:hidden divide-y divide-rule-light border-t border-rule">
        {recommendations.map((rec) => {
          const trigger = describeTriggerFigure(rec, profile, metrics);
          const isSelected = selectedRec?.rule_code === rec.rule_code;
          const isUrgent = rec.priority === 'critical' || Boolean(trigger?.urgent);
          return (
            <li key={rec.task_id}>
              <button
                type="button"
                onClick={() => onSelectRule(rec.rule_code)}
                className={`w-full text-left py-2.5 px-2.5 border-l-2 space-y-0.5 ${
                  isSelected
                    ? isUrgent
                      ? 'border-zone-red bg-urgent-tint'
                      : 'border-cobalt bg-cobalt-tint'
                    : 'border-transparent'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 text-[12px]">
                  <span className={`font-semibold tabular-nums ${isUrgent ? 'text-zone-red-text' : 'text-cobalt'}`}>
                    {rec.priority_rank}. {formatPriorityLabel(rec.priority)} priority
                  </span>
                  <span className="text-ink-muted tabular-nums">
                    {trigger ? `${trigger.label}: ${trigger.value}` : 'General habit'}
                  </span>
                </div>
                <p className={`text-[13.5px] text-ink ${rec.status === 'completed' ? 'line-through text-ink-muted' : ''}`}>
                  {rec.title}
                </p>
              </button>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
