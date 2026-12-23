import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useCredPath } from '../../context/CredPathContext';
import { useTheme } from '../../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/profile', label: 'My numbers' },
  { to: '/analysis', label: 'Where I stand' },
  { to: '/actions', label: 'Action plan', matchPaths: ['/actions', '/recommendations'] },
  { to: '/progress', label: 'Progress' },
];

function getActiveIndex(pathname) {
  return NAV_ITEMS.findIndex((item) => {
    if (item.end) return pathname === '/';
    if (item.matchPaths) {
      return item.matchPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
    }
    return pathname === item.to || pathname.startsWith(`${item.to}/`);
  });
}

function getInitials(displayName) {
  if (!displayName) return '?';
  const cleaned = displayName.replace(/\s*\(demo\)\s*/i, '').trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return cleaned.slice(0, 1).toUpperCase();
}

function ThemeIcon({ isDark }) {
  if (isDark) {
    // Sun icon — shown in dark mode to switch to light
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    );
  }
  // Moon icon — shown in light mode to switch to dark
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z" />
    </svg>
  );
}

/**
 * Reusable floating glass nav track with one sliding, gently springing glass pill
 * (iOS tab-bar feel) and a fainter hover preview pill. Follows URL, Back/Forward,
 * refresh, in-page links, font load, and container resizes.
 */
function SlidingNavTrack({ pathname, variant = 'desktop' }) {
  const isMobile = variant === 'mobile';
  const trackRef = useRef(null);
  const itemRefs = useRef([]);
  const hasMountedRef = useRef(false);
  const prevIndexRef = useRef(-1);

  const activeIndex = getActiveIndex(pathname);
  const [pill, setPill] = useState({ left: 0, width: 0, visible: false, stretching: false });
  const [hoverPill, setHoverPill] = useState({ left: 0, width: 0, visible: false });

  const measureActive = useCallback(() => {
    const idx = getActiveIndex(pathname);
    const el = idx >= 0 ? itemRefs.current[idx] : null;
    if (!el) {
      setPill((p) => (p.visible ? { ...p, visible: false, stretching: false } : p));
      prevIndexRef.current = idx;
      return;
    }

    const left = el.offsetLeft;
    const width = el.offsetWidth;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const shouldStretch =
      hasMountedRef.current &&
      !prefersReduced &&
      prevIndexRef.current >= 0 &&
      prevIndexRef.current !== idx;

    prevIndexRef.current = idx;
    hasMountedRef.current = true;
    setPill({ left, width, visible: true, stretching: shouldStretch });
  }, [pathname]);

  useLayoutEffect(() => {
    measureActive();
  }, [measureActive]);

  // Brief spring settle after stretch
  useEffect(() => {
    if (!pill.stretching) return undefined;
    const timer = setTimeout(() => {
      setPill((p) => ({ ...p, stretching: false }));
    }, 180);
    return () => clearTimeout(timer);
  }, [pill.stretching, pill.left]);

  // Re-measure on resize and once custom webfonts settle
  useEffect(() => {
    const node = trackRef.current;
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measureActive()) : null;
    if (ro && node) ro.observe(node);

    window.addEventListener('resize', measureActive);
    if (document.fonts?.ready) {
      document.fonts.ready.then(measureActive);
    }
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measureActive);
    };
  }, [measureActive]);

  const handleHoverEnter = (idx) => {
    if (idx === activeIndex) {
      setHoverPill((h) => ({ ...h, visible: false }));
      return;
    }
    const el = itemRefs.current[idx];
    if (!el) return;
    setHoverPill({ left: el.offsetLeft, width: el.offsetWidth, visible: true });
  };

  return (
    <div
      ref={trackRef}
      onMouseLeave={() => setHoverPill((h) => ({ ...h, visible: false }))}
      className={
        isMobile
          ? 'relative grid grid-cols-5 items-center w-full p-1'
          : 'relative inline-flex items-center p-1'
      }
    >
      {/* Fainter hover preview pill */}
      {!isMobile && (
        <span
          aria-hidden="true"
          className="nav-hover-pill absolute top-1 bottom-1 left-0 rounded-full pointer-events-none"
          style={{
            transform: `translateX(${hoverPill.left}px)`,
            width: `${hoverPill.width}px`,
            opacity: hoverPill.visible ? 1 : 0,
          }}
        />
      )}

      {/* Active sliding glass pill */}
      <span
        aria-hidden="true"
        className="nav-active-pill absolute top-1 bottom-1 left-0 rounded-full pointer-events-none"
        style={{
          transform: `translateX(${pill.left}px) scaleX(${pill.stretching ? 1.07 : 1})`,
          width: `${pill.width}px`,
          opacity: pill.visible ? 1 : 0,
        }}
      />

      {NAV_ITEMS.map((item, idx) => {
        const active = idx === activeIndex;
        return (
          <NavLink
            key={item.to}
            ref={(el) => {
              itemRefs.current[idx] = el;
            }}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            onMouseEnter={() => handleHoverEnter(idx)}
            className={`nav-link relative z-10 rounded-full whitespace-nowrap ${
              isMobile
                ? 'flex items-center justify-center py-2.5 px-1 text-center font-sans text-[10.5px] leading-tight'
                : 'font-sans text-[13.5px] px-3.5 py-1.5'
            } ${
              active
                ? 'nav-link--active font-semibold'
                : 'font-medium'
            }`}
          >
            {item.label}
          </NavLink>
        );
      })}
    </div>
  );
}

export function AppLayout({ children }) {
  const { pathname } = useLocation();
  const { isDark, toggleTheme } = useTheme();
  const { meta, toast, dismissToast, health, hasProfile, isDemo, profile, checkHealth, refreshDashboard } =
    useCredPath();

  const initials = getInitials(profile?.display_name);
  const avatarLabel = hasProfile
    ? isDemo
      ? `Open demo account (${profile?.display_name?.replace(/\s*\(demo\)\s*/i, '').trim() || 'Sample'})`
      : `Open account (${profile?.display_name || 'User'})`
    : 'Open demo account page';

  const handleRetryConnection = async () => {
    const ok = await checkHealth();
    if (ok) await refreshDashboard();
  };

  return (
    <div className="min-h-screen bg-paper text-ink flex flex-col">
      {/* Floating translucent rounded navbar (desktop: full controls + center pill track; mobile: logo + controls) */}
      <div className="sticky top-0 z-30 px-3 sm:px-6 pt-3 pb-1 pointer-events-none">
        <header className="glass-nav pointer-events-auto max-w-[1080px] mx-auto rounded-full px-4 sm:px-5 h-14 flex items-center justify-between gap-4">
          {/* Logo kept strictly clear of the sliding pill */}
          <NavLink
            to="/"
            className="nav-brand font-serif text-[20px] font-semibold tracking-[-0.015em] shrink-0 px-1 rounded-full"
          >
            CredPath
          </NavLink>

          {/* Desktop 5-item pill track */}
          <nav className="hidden md:flex items-center justify-center min-w-0" aria-label="Primary navigation">
            <SlidingNavTrack pathname={pathname} variant="desktop" />
          </nav>

          {/* Right controls kept strictly clear of the sliding pill */}
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`font-sans text-[12px] font-medium whitespace-nowrap ${
                health.status === 'offline' ? 'text-zone-red-text' : 'text-zone-green-text'
              }`}
            >
              {health.status === 'ok'
                ? 'Live'
                : health.status === 'offline'
                  ? 'Offline'
                  : 'Checking…'}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="nav-theme-btn w-8 h-8 rounded-full flex items-center justify-center shrink-0"
            >
              <ThemeIcon isDark={isDark} />
            </button>

            <NavLink
              to="/account"
              aria-label={avatarLabel}
              title={avatarLabel}
              className={`nav-avatar w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-semibold shrink-0 ${
                pathname === '/account'
                  ? 'nav-avatar--current'
                  : hasProfile && isDemo
                    ? 'nav-avatar--demo'
                    : ''
              }`}
            >
              {hasProfile ? initials : 'D'}
            </NavLink>
          </div>
        </header>
      </div>

      {/* Main content */}
      <main className="flex-1 w-full max-w-[1080px] mx-auto px-4 sm:px-7 lg:px-10 pt-5 sm:pt-7 pb-28 md:pb-12">
        {health.status === 'offline' && (
          <div
            role="alert"
            className="mb-6 bg-zone-red text-white pl-4 pr-4 py-3 flex flex-wrap items-center justify-between gap-3 rounded-[2px]"
          >
            <p className="font-serif text-[14.5px]">
              Unable to reach the CredPath API. Live figures cannot be loaded until the backend service is available.
            </p>
            <button
              type="button"
              onClick={handleRetryConnection}
              className="font-sans text-[12.5px] font-medium px-3 py-1 bg-white text-[#172033] rounded-[2px] hover:bg-[#F7F8F6] shrink-0"
            >
              Retry connection
            </button>
          </div>
        )}

        {toast && (
          <div
            role="status"
            className={`mb-6 pl-4 pr-3 py-2.5 flex items-center justify-between gap-3 text-[13.5px] font-sans rounded-[2px] ${
              toast.tone === 'risk'
                ? 'bg-zone-red text-white'
                : 'bg-cobalt-btn text-white'
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={dismissToast}
              className="text-[12px] text-white/90 hover:text-white underline underline-offset-2 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {children}

        <footer className="mt-12 pt-4 border-t border-rule">
          <p className="font-serif italic text-[13.5px] text-ink-muted leading-relaxed max-w-[78ch]">
            {meta.disclaimer}
          </p>
        </footer>
      </main>

      {/* Mobile floating glass bottom navigation bar with the same sliding pill */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-3 inset-x-3 z-30 glass-nav rounded-full"
      >
        <SlidingNavTrack pathname={pathname} variant="mobile" />
      </nav>
    </div>
  );
}
