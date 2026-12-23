import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCredPath } from '../context/CredPathContext';
import { formatINR, formatPct } from '../utils/format';
import { computeUtilisationPreview } from '../utils/validation';
import { SimulatorStrip, UtilisationRuler } from '../components/visuals/StatementVisuals';

/**
 * Lightweight requestAnimationFrame rupee counter (220ms eased settle,
 * instant under prefers-reduced-motion — zero dependencies).
 */
function useAnimatedNumber(target, duration = 220) {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || Math.abs(target - currentRef.current) < 0.5) {
      currentRef.current = target;
      setDisplay(target);
      return undefined;
    }

    const startVal = currentRef.current;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + (target - startVal) * eased;
      currentRef.current = next;
      setDisplay(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return display;
}

export default function SimulatorPage() {
  const { profile, hasProfile } = useCredPath();
  const navigate = useNavigate();

  const defaultLimit = hasProfile && profile ? Number(profile.total_credit_limit) : 100000;
  const defaultBalance = hasProfile && profile ? Number(profile.outstanding_balance) : 50000;

  const [simLimit, setSimLimit] = useState(defaultLimit);
  const [simBalance, setSimBalance] = useState(defaultBalance);
  const [crossedMark, setCrossedMark] = useState(null);
  const [crossCounter, setCrossCounter] = useState(0);
  const prevPctRef = useRef(computeUtilisationPreview(defaultBalance, defaultLimit).utilisation_pct);

  useEffect(() => {
    if (hasProfile && profile) {
      const nextLim = Number(profile.total_credit_limit);
      const nextBal = Number(profile.outstanding_balance);
      setSimLimit(nextLim);
      setSimBalance(nextBal);
      prevPctRef.current = computeUtilisationPreview(nextBal, nextLim).utilisation_pct;
    }
  }, [hasProfile, profile]);

  const baseline = computeUtilisationPreview(defaultBalance, defaultLimit);
  const simulated = computeUtilisationPreview(simBalance, simLimit);
  const isOverLimit = simulated.utilisation_status === 'OVER_LIMIT';
  const balanceDelta = simBalance - defaultBalance;
  const maxLimitSlider = Math.max(500000, defaultLimit * 2, simLimit);
  const maxBalanceSlider = Math.max(simLimit * 1.3, defaultBalance * 1.2, 100000);

  // Detect crossing 30% or 10% and sweep the highlighter across that mark.
  useEffect(() => {
    const prev = prevPctRef.current;
    const curr = simulated.utilisation_pct;
    prevPctRef.current = curr;
    if (prev === null || curr === null || prev === curr) return;

    const crossed10 = (prev > 10 && curr <= 10) || (prev <= 10 && curr > 10);
    const crossed30 = (prev > 30 && curr <= 30) || (prev <= 30 && curr > 30);
    if (crossed10) {
      setCrossedMark('10');
      setCrossCounter((c) => c + 1);
    } else if (crossed30) {
      setCrossedMark('30');
      setCrossCounter((c) => c + 1);
    }
  }, [simulated.utilisation_pct]);

  const animatedBalance = useAnimatedNumber(simBalance);
  const animatedDelta = useAnimatedNumber(balanceDelta);
  const animatedTo30 = useAnimatedNumber(simulated.paydown_to_30_pct);
  const animatedTo10 = useAnimatedNumber(simulated.paydown_to_10_pct);

  const reset = () => {
    setSimLimit(defaultLimit);
    setSimBalance(defaultBalance);
    setCrossedMark(null);
  };

  return (
    <div className="max-w-[1040px] space-y-7 font-sans">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-serif text-[30px] sm:text-[32px] leading-[1.12] font-normal tracking-[-0.015em] text-ink">
            How much should I pay down?
          </h1>
          <p className="text-[13.5px] text-ink-muted">
            Test different balances and limits to see your <strong>utilisation</strong> (how much of your credit limit you are using). Does not change your saved profile.
          </p>
        </div>

        <button
          type="button"
          onClick={reset}
          className="text-[13px] font-medium px-3.5 py-2 border border-rule text-ink rounded-[2px] hover:border-ink shrink-0"
        >
          Reset to baseline
        </button>
      </header>

      {!hasProfile && (
        <p className="font-serif italic text-[15px] text-ink-muted border-l border-annotate pl-3.5">
          No profile is saved yet, so this worksheet starts with an illustrative ₹50,000.00 balance on a ₹1,00,000.00 limit.
        </p>
      )}

      {/* Visual-first live stage */}
      <section className="border-t border-ink pt-5 space-y-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-violet-btn text-white rounded-[2px]">
                What if
              </span>
              <h2 className="font-serif text-[20px] font-medium text-ink">Projected scenario</h2>
            </div>
            <p className={`text-[13px] mt-1 tabular-nums ${isOverLimit ? 'text-zone-red-text font-medium' : 'text-ink-muted'}`}>
              {simulated.utilisation_band} · Balance{' '}
              <span className="text-violet font-medium">{formatINR(Math.round(animatedBalance))}</span>{' '}
              of <span className="text-violet font-medium">{formatINR(simLimit)}</span>
              {crossedMark && (
                <span className="ml-2 text-highlight-ink font-medium bg-highlight px-1.5 py-0.5 rounded-[2px]">
                  Crossed {crossedMark}% mark
                </span>
              )}
            </p>
          </div>
          <div className="text-[28px] font-semibold tabular-nums">
            {simulated.utilisation_pct === null ? (
              <span className="text-ink-muted">N/A</span>
            ) : (
              <mark className="figure-highlight">{formatPct(simulated.utilisation_pct)}</mark>
            )}
          </div>
        </div>

        <UtilisationRuler
          utilisationPct={simulated.utilisation_pct}
          paydownTo100={simulated.paydown_to_100_pct}
          paydownTo30={simulated.paydown_to_30_pct}
          paydownTo10={simulated.paydown_to_10_pct}
          baselinePct={baseline.utilisation_pct}
          crossedThreshold={crossedMark}
          crossCounter={crossCounter}
          animateOnMount
          labelPrefix="What-if utilisation"
          mode="simulator"
        />

        <SimulatorStrip
          limit={simLimit}
          balance={simBalance}
          maxScale={Math.max(defaultLimit, maxLimitSlider * 0.6)}
        />
      </section>

      {/* Sliders + supporting rupee summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-x-10 gap-y-8 border-t border-rule pt-6">
        <section className="lg:col-span-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sim-limit-input" className="text-[13px] font-medium text-ink">
                Total credit limit (₹)
              </label>
              <input
                id="sim-limit-input"
                type="number"
                min="0"
                step="1000"
                value={simLimit}
                onChange={(e) => setSimLimit(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 text-right bg-paper-bright border border-rule rounded-[2px] px-2.5 py-1.5 text-[13.5px] font-medium tabular-nums focus:border-annotate"
              />
            </div>
            <input
              type="range"
              aria-label="Simulated credit limit slider"
              className="ledger-slider"
              min={0}
              max={maxLimitSlider}
              step={1000}
              value={simLimit}
              onChange={(e) => setSimLimit(Number(e.target.value))}
            />
            <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
              <span>₹0</span>
              <span>{formatINR(maxLimitSlider)}</span>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-rule-light">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sim-balance-input" className="text-[13px] font-medium text-ink">
                Outstanding balance (₹)
              </label>
              <input
                id="sim-balance-input"
                type="number"
                min="0"
                step="500"
                value={simBalance}
                onChange={(e) => setSimBalance(Math.max(0, Number(e.target.value) || 0))}
                className="w-32 text-right bg-paper-bright border border-rule rounded-[2px] px-2.5 py-1.5 text-[13.5px] font-medium tabular-nums focus:border-annotate"
              />
            </div>
            <input
              type="range"
              aria-label="Simulated balance slider"
              className="ledger-slider"
              min={0}
              max={maxBalanceSlider}
              step={500}
              value={simBalance}
              onChange={(e) => setSimBalance(Number(e.target.value))}
            />
            <div className="flex justify-between text-[11px] text-ink-muted tabular-nums">
              <span>₹0</span>
              <span>{formatINR(maxBalanceSlider)}</span>
            </div>

            <div className="pt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px]">
              <span className="text-ink-muted">Set balance:</span>
              <button type="button" onClick={() => setSimBalance(defaultBalance)} className="text-annotate underline underline-offset-2 hover:text-ink">
                Current
              </button>
              <button type="button" onClick={() => setSimBalance(Math.round(simLimit * 0.3))} className="text-annotate underline underline-offset-2 hover:text-ink">
                Target 30%
              </button>
              <button type="button" onClick={() => setSimBalance(Math.round(simLimit * 0.1))} className="text-annotate underline underline-offset-2 hover:text-ink">
                Target 10%
              </button>
              <button type="button" onClick={() => setSimBalance(0)} className="text-annotate underline underline-offset-2 hover:text-ink">
                ₹0
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              navigate('/profile', {
                state: {
                  prefill: {
                    total_credit_limit: simLimit,
                    outstanding_balance: simBalance,
                  },
                },
              })
            }
            className="text-[13.5px] font-medium px-4 py-2 bg-violet-btn text-white rounded-[2px] hover:opacity-90"
          >
            Use these values in My numbers
          </button>
        </section>

        <section className="lg:col-span-6 lg:pl-8 lg:border-l border-rule">
          <dl className="divide-y divide-rule-light text-[14px]">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-ink-muted">Baseline utilisation</dt>
              <dd className="text-right tabular-nums text-ink">
                {formatPct(baseline.utilisation_pct)} ({baseline.utilisation_band})
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-ink-muted">Balance change vs. baseline</dt>
              <dd className="text-right tabular-nums font-medium text-ink">
                {Math.abs(animatedDelta) < 0.5
                  ? '₹0.00'
                  : animatedDelta < 0
                    ? `−${formatINR(Math.abs(Math.round(animatedDelta)), { decimals: 2 })}`
                    : `+${formatINR(Math.round(animatedDelta), { decimals: 2 })}`}
              </dd>
            </div>
            {simulated.paydown_to_100_pct > 0 && (
              <div className="py-2.5 flex justify-between gap-4 text-urgent">
                <dt>Still over credit limit</dt>
                <dd className="text-right tabular-nums font-medium">
                  {formatINR(simulated.paydown_to_100_pct, { decimals: 2 })}
                </dd>
              </div>
            )}
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-ink-muted">Remaining paydown to reach 30%</dt>
              <dd className="text-right tabular-nums text-ink">
                {simulated.utilisation_pct === null ? '—' : formatINR(Math.round(animatedTo30), { decimals: 2 })}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-ink-muted">Remaining paydown to reach 10%</dt>
              <dd className="text-right tabular-nums text-ink">
                {simulated.utilisation_pct === null ? '—' : formatINR(Math.round(animatedTo10), { decimals: 2 })}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* One clear next step */}
      <div className="border-t border-ink pt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="font-serif text-[16px] text-ink-muted">
          Next step: return to your full ranked steps.
        </p>
        <button
          type="button"
          onClick={() => navigate('/actions')}
          className="text-[13.5px] font-medium px-4 py-2 bg-cobalt-btn text-white rounded-[2px] hover:bg-cobalt-deep"
        >
          See your action plan
        </button>
      </div>
    </div>
  );
}
