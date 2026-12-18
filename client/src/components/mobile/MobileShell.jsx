import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import MobileTopBar from './MobileTopBar';
import BottomTabBar from './BottomTabBar';
import { USER_TABS, USER_DETAIL_SCREENS } from './userTabs';

/**
 * Phone/tablet shell for the user side, built like a native app:
 *  - top app bar (hides while scrolling down, returns on scroll up)
 *  - fixed bottom tab bar
 *  - tabs stay mounted once visited, so switching tabs keeps data and scroll position
 *  - detail screens (task answers) open on top with a back arrow and no tab bar
 */
export default function MobileShell() {
  const { t } = useTranslation();
  const { pathname, key: locationKey } = useLocation();
  const navigate = useNavigate();

  const activeTab = USER_TABS.find(tab => tab.path === pathname);
  const detail    = activeTab ? null : USER_DETAIL_SCREENS.find(s => s.pattern.test(pathname));

  // ── Keep visited tabs alive ───────────────────────────────
  const [visited, setVisited] = useState(() => new Set(activeTab ? [activeTab.path] : []));
  useEffect(() => {
    if (activeTab && !visited.has(activeTab.path)) {
      setVisited(prev => new Set(prev).add(activeTab.path));
    }
  }, [activeTab, visited]);

  // ── Scroll position per screen ────────────────────────────
  const positions   = useRef({});
  const currentPath = useRef(pathname);

  useEffect(() => {
    const prev = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const onScroll = () => { positions.current[currentPath.current] = window.scrollY; };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.history.scrollRestoration = prev;
    };
  }, []);

  // Before paint: tabs return to where you left them; detail screens start at the top.
  useLayoutEffect(() => {
    currentPath.current = pathname;
    window.scrollTo({ top: activeTab ? positions.current[pathname] || 0 : 0, behavior: 'instant' });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Hide the top bar while scrolling down ─────────────────
  const [barHidden, setBarHidden] = useState(false);
  const lastY = useRef(0);
  useEffect(() => {
    lastY.current = window.scrollY;
    setBarHidden(false);
  }, [pathname]);
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const delta = y - lastY.current;
        if (y < 64) { setBarHidden(false); lastY.current = y; }
        else if (delta > 10)  { setBarHidden(true);  lastY.current = y; }
        else if (delta < -10) { setBarHidden(false); lastY.current = y; }
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const goBack = () => {
    // Opened from inside the app → real back; opened by direct link → its parent tab.
    if (locationKey !== 'default') navigate(-1);
    else navigate(detail?.back || '/user/feed', { replace: true });
  };

  return (
    <div className="min-h-[100dvh] bg-background">
      {activeTab ? (
        <MobileTopBar
          title={t(activeTab.brand ? 'app_title' : activeTab.title)}
          hidden={barHidden}
        />
      ) : (
        <MobileTopBar title={t(detail?.title || 'app_title')} onBack={goBack} />
      )}

      <main
        className={`px-4 pt-4 ${
          activeTab ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {/* Tabs: mounted once visited, shown only when active */}
        {USER_TABS.filter(tab => visited.has(tab.path) || tab === activeTab).map(({ path, Page }) => (
          <section
            key={path}
            hidden={path !== pathname}
            className={path === pathname ? 'motion-safe:animate-tab-in' : undefined}
          >
            <Page />
          </section>
        ))}

        {/* Detail screens slide in on top */}
        {!activeTab && (
          <section key={pathname} className="motion-safe:animate-screen-push">
            <Outlet />
          </section>
        )}
      </main>

      {activeTab && <BottomTabBar activePath={pathname} />}
    </div>
  );
}
