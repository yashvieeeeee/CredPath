import { useEffect, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { formatINR, formatPct } from '../../utils/format';

/**
 * Semantic utilisation zone helper (flat solid colours + high-contrast text).
 * Green <=10%, Teal >10–30%, Marigold >30–100%, Red >100%.
 */
export function getUtilisationZone(pct) {
  if (pct === null || pct === undefined) {
    return {
      key: 'none',
      label: 'No limit',
      fill: 'var(--rule)',
      badgeBg: 'var(--cobalt-tint)',
      badgeText: 'var(--ink)',
    };
  }
  const num = Number(pct);
  if (num > 100) {
    return {
      key: 'over',
      label: 'Over limit',
      fill: '#B3362B',
      badgeBg: '#B3362B',
      badgeText: '#FFFFFF',
    };
  }
  if (num > 30) {
    return {
      key: 'marigold',
      label: num > 50 ? 'High risk' : 'Elevated',
      fill: '#F2A93B',
      badgeBg: '#F2A93B',
      badgeText: '#172033', // ink text always on marigold
    };
  }
  if (num > 10) {
    return {
      key: 'teal',
      label: 'Healthy',
      fill: '#12857F',
      badgeBg: '#0E756F', // 5.54:1 contrast with white text
      badgeText: '#FFFFFF',
    };
  }
  return {
    key: 'green',
    label: 'Optimal',
    fill: '#1F7A4D',
    badgeBg: '#1F7A4D',
    badgeText: '#FFFFFF',
  };
}

export function UtilisationRuler({
  utilisationPct,
  paydownTo100 = 0,
  paydownTo30 = 0,
  paydownTo10 = 0,
  baselinePct = null,
  crossedThreshold = null,
  crossCounter = 0,
  animateOnMount = true,
  labelPrefix = 'Current utilisation',
  mode = 'saved',
}) {
  const { isDark } = useTheme();
  const isSim = mode === 'simulator';
  const ink = isDark ? '#EEF1F7' : '#172033';
  const muted = isDark ? '#A8B3C7' : '#4D586B';
  const cobalt = isDark ? '#8FA8FF' : '#2447B3';
  const violet = isDark ? '#C5A3F2' : '#6B3FA0';
  const redText = isDark ? '#FF8E84' : '#B3362B';
  const greenText = isDark ? '#5CD092' : '#1F7A4D';
  const tealText = isDark ? '#4CCDC6' : '#0E756F';
  const marigoldText = isDark ? '#F2A93B' : '#172033';
  const markerColor = isSim ? violet : cobalt;

  const isZeroLimit = utilisationPct === null || utilisationPct === undefined;
  const rawPct = isZeroLimit ? 0 : Math.max(0, Number(utilisationPct));
  const isOverLimit = !isZeroLimit && rawPct > 100;
  const zone = getUtilisationZone(utilisationPct);

  const scaleMax = isOverLimit ? Math.max(120, Math.ceil((rawPct + 10) / 20) * 20) : 100;
  const toX = (val) => {
    const padLeft = 24;
    const innerWidth = 712;
    const clamped = Math.min(scaleMax, Math.max(0, val));
    return padLeft + (clamped / scaleMax) * innerWidth;
  };

  const [settled, setSettled] = useState(!animateOnMount);
  useEffect(() => {
    if (!animateOnMount) return undefined;
    const raf = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(raf);
  }, [animateOnMount]);

  const markerVal = settled ? rawPct : 0;
  const markerX = toX(markerVal);
  const x0 = toX(0);
  const x10 = toX(10);
  const x30 = toX(30);
  const x100 = toX(100);
  const baselineX = baselinePct !== null && baselinePct !== undefined ? toX(baselinePct) : null;

  const brackets = [];
  if (!isZeroLimit && paydownTo100 > 0) {
    brackets.push({
      key: 'to100',
      startX: x100,
      endX: toX(rawPct),
      color: redText,
      text: `−${formatINR(paydownTo100)} to 100% limit`,
    });
  }
  if (!isZeroLimit && paydownTo30 > 0) {
    brackets.push({
      key: 'to30',
      startX: x30,
      endX: toX(rawPct),
      color: isSim ? violet : cobalt,
      text: `−${formatINR(paydownTo30)} to 30%`,
    });
  }
  if (!isZeroLimit && paydownTo10 > 0) {
    brackets.push({
      key: 'to10',
      startX: x10,
      endX: toX(rawPct),
      color: muted,
      text: `−${formatINR(paydownTo10)} to 10%`,
    });
  }

  const svgHeight = 112 + brackets.length * 28;
  const ariaSummary = isZeroLimit
    ? 'Utilisation ruler: no revolving credit limit entered.'
    : `${labelPrefix}: ${formatPct(rawPct)} (${zone.label}).${
        paydownTo100 > 0 ? ` Paydown to 100% limit: ${formatINR(paydownTo100)}.` : ''
      }${paydownTo30 > 0 ? ` Paydown to 30%: ${formatINR(paydownTo30)}.` : ''}${
        paydownTo10 > 0 ? ` Paydown to 10%: ${formatINR(paydownTo10)}.` : ''
      }`;

  return (
    <figure className="space-y-2">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 760 ${svgHeight}`}
          className="w-full min-w-[320px] h-auto block font-sans"
          role="img"
          aria-label={ariaSummary}
        >
          <defs>
            <pattern
              id="overlimitHatch"
              patternUnits="userSpaceOnUse"
              width="8"
              height="8"
              patternTransform="rotate(45)"
            >
              <rect width="8" height="8" fill="#B3362B" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(255,255,255,0.38)" strokeWidth="2.5" />
            </pattern>
          </defs>

          {crossedThreshold === '30' && (
            <rect
              key={`hl-30-${crossCounter}`}
              x={x30 - 22}
              y={8}
              width={44}
              height={22}
              fill="#F2E46B"
              className="highlighter-sweep"
            />
          )}
          {crossedThreshold === '10' && (
            <rect
              key={`hl-10-${crossCounter}`}
              x={x10 - 22}
              y={8}
              width={44}
              height={22}
              fill="#F2E46B"
              className="highlighter-sweep"
            />
          )}

          {[
            { x: x0, label: '0%', anchor: 'start', onHl: false },
            { x: x10, label: '10%', anchor: 'middle', onHl: crossedThreshold === '10' },
            { x: x30, label: '30%', anchor: 'middle', onHl: crossedThreshold === '30' },
            { x: x100, label: isOverLimit ? '100% limit' : '100%', anchor: isOverLimit ? 'middle' : 'end', onHl: false },
          ].map((t) => (
            <text
              key={t.label}
              x={t.x}
              y={23}
              textAnchor={t.anchor}
              fill={t.onHl ? '#172033' : ink}
              fontSize="12"
              fontWeight="600"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {t.label}
            </text>
          ))}
          {isOverLimit && (
            <text
              x={toX(scaleMax)}
              y={23}
              textAnchor="end"
              fill={redText}
              fontSize="11.5"
              fontWeight="600"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {scaleMax}%
            </text>
          )}

          {/* Flat colour zone bands */}
          <rect x={x0} y={40} width={x10 - x0} height={18} fill="#1F7A4D" />
          <rect x={x10} y={40} width={x30 - x10} height={18} fill="#12857F" />
          <rect x={x30} y={40} width={x100 - x30} height={18} fill="#F2A93B" />
          {isOverLimit && (
            <rect
              x={x100}
              y={40}
              width={toX(scaleMax) - x100}
              height={18}
              fill="url(#overlimitHatch)"
            />
          )}

          <rect
            x={x0}
            y={40}
            width={toX(scaleMax) - x0}
            height={18}
            fill="none"
            stroke={ink}
            strokeWidth="1"
          />
          <line x1={x10} y1={34} x2={x10} y2={64} stroke={ink} strokeWidth="1.5" />
          <line x1={x30} y1={34} x2={x30} y2={64} stroke={ink} strokeWidth="1.5" />
          <line
            x1={x100}
            y1={34}
            x2={x100}
            y2={64}
            stroke={isOverLimit ? redText : ink}
            strokeWidth={isOverLimit ? '2' : '1.5'}
          />

          <text x={(x0 + x10) / 2} y={76} textAnchor="middle" fill={greenText} fontSize="10.5" fontWeight="600">
            0–10%
          </text>
          <text x={(x10 + x30) / 2} y={76} textAnchor="middle" fill={tealText} fontSize="10.5" fontWeight="600">
            Healthy
          </text>
          <text x={(x30 + x100) / 2} y={76} textAnchor="middle" fill={marigoldText} fontSize="10.5" fontWeight="600">
            Elevated / High risk (30–100%)
          </text>
          {isOverLimit && (
            <text x={(x100 + toX(scaleMax)) / 2} y={76} textAnchor="middle" fill={redText} fontSize="10.5" fontWeight="600">
              Over limit
            </text>
          )}

          {baselineX !== null && (
            <g>
              <line x1={baselineX} y1={33} x2={baselineX} y2={65} stroke={cobalt} strokeWidth="2" strokeDasharray="3 2" />
              <circle cx={baselineX} cy={49} r="4" fill={isDark ? '#0F1626' : '#FFFFFF'} stroke={cobalt} strokeWidth="2" />
            </g>
          )}

          {!isZeroLimit && (
            <g
              style={{
                transform: `translateX(${markerX}px)`,
                transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <line x1={0} y1={32} x2={0} y2={66} stroke={isOverLimit ? redText : markerColor} strokeWidth="2.5" />
              <polygon points="-6,30 6,30 0,39" fill={isOverLimit ? redText : markerColor} />
              <circle cx={0} cy={49} r="5.5" fill={isOverLimit ? redText : markerColor} stroke={isDark ? '#0F1626' : '#FFFFFF'} strokeWidth="2" />
              <text
                x={0}
                y={96}
                textAnchor={markerVal > scaleMax - 12 ? 'end' : markerVal < 12 ? 'start' : 'middle'}
                fill={isOverLimit ? redText : markerColor}
                fontSize="12"
                fontWeight="600"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {isSim ? 'What if: ' : ''}{formatPct(rawPct)}
              </text>
            </g>
          )}

          {brackets.map((b, idx) => {
            const y = 120 + idx * 28;
            const mid = (b.startX + b.endX) / 2;
            const narrow = Math.abs(b.endX - b.startX) < 140;
            const textX = narrow ? Math.max(24, b.endX) : mid;
            const anchor = narrow ? (b.endX > 520 ? 'end' : 'start') : 'middle';

            return (
              <g key={b.key}>
                <path
                  d={`M ${b.startX} ${y - 6} L ${b.startX} ${y} L ${b.endX} ${y} L ${b.endX} ${y - 6}`}
                  fill="none"
                  stroke={b.color}
                  strokeWidth="1.5"
                />
                <text
                  x={textX}
                  y={y + 14}
                  textAnchor={anchor}
                  fill={b.color}
                  fontSize="11.5"
                  fontWeight="600"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {b.text}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block bg-zone-green" /> 0–10% Optimal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block bg-zone-teal" /> 10–30% Healthy
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block bg-zone-marigold border border-ink" /> 30–100% Elevated / High risk
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 inline-block pattern-overlimit" /> &gt;100% Over limit (striped)
        </span>
        {isSim && (
          <span className="inline-flex items-center gap-1.5 text-violet font-medium">
            <span className="w-3 h-3 inline-block bg-violet" /> Violet = what-if value
          </span>
        )}
      </figcaption>
    </figure>
  );
}

export function AccountStrips({ accounts = [] }) {
  if (!accounts.length) return null;

  const sorted = [...accounts].sort((a, b) => {
    if (a.utilisation_pct === null && b.utilisation_pct === null) return 0;
    if (a.utilisation_pct === null) return 1;
    if (b.utilisation_pct === null) return -1;
    return b.utilisation_pct - a.utilisation_pct;
  });

  const maxLimit = Math.max(
    1,
    ...sorted.map((a) => Math.max(Number(a.limit) || 0, Number(a.balance) || 0))
  );

  return (
    <div className="space-y-3" role="list" aria-label="Per-account credit limit and balance strips, sorted by utilisation">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12px] text-ink-muted">
        <span>Bar length = credit limit · Fill = current balance (sorted highest first)</span>
        <span className="tabular-nums">Scale max: {formatINR(maxLimit)}</span>
      </div>

      <div className="space-y-3.5">
        {sorted.map((acc, idx) => {
          const limit = Math.max(0, Number(acc.limit) || 0);
          const balance = Math.max(0, Number(acc.balance) || 0);
          const zone = getUtilisationZone(acc.utilisation_pct);
          const isOver = zone.key === 'over';
          const isZeroLim = acc.utilisation_pct === null;
          const limitWidthPct = limit > 0 ? Math.max(8, (limit / maxLimit) * 100) : 0;
          const fillInsidePct = limit > 0 ? Math.min(100, (balance / limit) * 100) : 0;
          const overflowWidthPct =
            isOver && maxLimit > 0 ? ((balance - limit) / maxLimit) * 100 : 0;

          return (
            <div key={`${acc.label}-${idx}`} role="listitem" className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{acc.label}</span>
                  <span
                    className="px-2 py-0.5 text-[11px] font-medium rounded-[2px]"
                    style={{ backgroundColor: zone.badgeBg, color: zone.badgeText }}
                  >
                    {acc.utilisation_band}
                  </span>
                </div>
                <span className={`tabular-nums ${isOver ? 'text-zone-red-text font-semibold' : 'text-ink font-medium'}`}>
                  {formatPct(acc.utilisation_pct)}{' '}
                  <span className="text-ink-muted font-normal">
                    ({formatINR(balance)} / {formatINR(limit)})
                  </span>
                </span>
              </div>

              {isZeroLim ? (
                <div className="h-5 flex items-center text-[12px] text-ink-muted border-l border-rule pl-2.5">
                  No limit entered{balance > 0 ? ` · Balance ${formatINR(balance)}` : ''}
                </div>
              ) : (
                <div className="relative h-5 w-full flex items-center">
                  <div
                    className={`relative h-5 border bg-surface ${
                      isOver ? 'border-zone-red' : 'border-ink'
                    }`}
                    style={{ width: `${limitWidthPct}%` }}
                  >
                    <div
                      className={`h-full strip-fill ${isOver ? 'pattern-overlimit' : ''}`}
                      style={{
                        width: `${fillInsidePct}%`,
                        backgroundColor: isOver ? undefined : zone.fill,
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -bottom-0.5 w-px bg-ink"
                      style={{ left: '30%' }}
                    />
                  </div>
                  {isOver && overflowWidthPct > 0 && (
                    <div
                      className="h-5 border border-l-0 border-zone-red pattern-overlimit strip-fill"
                      style={{ width: `${overflowWidthPct}%` }}
                      aria-hidden="true"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SimulatorStrip({ limit, balance, maxScale }) {
  const safeMax = Math.max(1, maxScale, limit, balance);
  const isOver = limit > 0 && balance > limit;
  const limitPct = limit > 0 ? Math.max(6, (limit / safeMax) * 100) : 0;
  const fillInsidePct = limit > 0 ? Math.min(100, (balance / limit) * 100) : 0;
  const overflowPct = isOver ? ((balance - limit) / safeMax) * 100 : 0;

  return (
    <div
      className="space-y-1.5"
      role="img"
      aria-label={`What-if account strip: balance ${formatINR(balance)} against limit ${formatINR(limit)}${isOver ? ', over limit' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] tabular-nums">
        <span className="inline-flex items-center gap-2">
          <span className="px-2 py-0.5 text-[11px] font-medium bg-violet-btn text-white rounded-[2px]">
            What if
          </span>
          <span className="text-ink-muted">Balance fill inside credit limit</span>
        </span>
        <span className={isOver ? 'text-zone-red-text font-semibold' : 'text-violet font-semibold'}>
          {formatINR(balance)} / {formatINR(limit)}{isOver ? ' (over limit)' : ''}
        </span>
      </div>
      <div className="relative h-7 w-full flex items-center bg-violet-tint border border-violet">
        {limit > 0 ? (
          <>
            <div
              className={`relative h-5 border bg-surface strip-fill ${
                isOver ? 'border-zone-red' : 'border-violet'
              }`}
              style={{ width: `${limitPct}%` }}
            >
              <div
                className={`h-full strip-fill ${isOver ? 'pattern-overlimit' : 'bg-violet-btn'}`}
                style={{ width: `${fillInsidePct}%` }}
              />
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -bottom-0.5 w-px bg-ink"
                style={{ left: '30%' }}
              />
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -bottom-0.5 w-px bg-ink"
                style={{ left: '10%' }}
              />
            </div>
            {isOver && (
              <div
                className="h-5 border border-l-0 border-zone-red pattern-overlimit strip-fill"
                style={{ width: `${overflowPct}%` }}
                aria-hidden="true"
              />
            )}
          </>
        ) : (
          <span className="pl-2 text-[12px] text-ink-muted">Credit limit is ₹0</span>
        )}
      </div>
    </div>
  );
}
