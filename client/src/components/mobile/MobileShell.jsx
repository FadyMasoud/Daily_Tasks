import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import MobileTopBar from './MobileTopBar';
import BottomTabBar from './BottomTabBar';

/**
 * Phone/tablet shell (user side and admin side), built like a native app:
 *  - top app bar (hides while scrolling down, returns on scroll up)
 *  - fixed bottom tab bar
 *  - tabs stay mounted once visited, so switching tabs keeps data and scroll position
 *  - detail screens open on top with a back arrow and no tab bar
 *
 * `tabs` / `details` come from userTabs.jsx or adminTabs.jsx; `home` is the fallback
 * screen and `menuPath` the screen the header avatar opens.
 */
export default function MobileShell({ tabs, details, home, menuPath }) {
  const { t } = useTranslation();
  const { pathname, search, key: locationKey } = useLocation();
  const navigate = useNavigate();

  const activeTab = tabs.find(tab => tab.path === pathname);
  const detail    = activeTab ? null : details.find(s => s.pattern.test(pathname));
  // A detail title may depend on the query string (e.g. ?edit=… → "Edit").
  const detailTitle = typeof detail?.title === 'function' ? detail.title(new URLSearchParams(search)) : detail?.title;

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
    else navigate(detail?.back || home, { replace: true });
  };

  return (
    <div className="min-h-[100dvh] bg-background">
      {activeTab ? (
        <MobileTopBar
          title={t(activeTab.brand ? 'app_title' : activeTab.title)}
          hidden={barHidden}
          menuPath={menuPath}
        />
      ) : (
        <MobileTopBar title={t(detailTitle || 'app_title')} onBack={goBack} menuPath={menuPath} />
      )}

      <main
        className={`px-4 pt-4 ${
          activeTab ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {/* Tabs: mounted once visited, shown only when active */}
        {tabs.filter(tab => visited.has(tab.path) || tab === activeTab).map(({ path, Page }) => (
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

      {activeTab && <BottomTabBar tabs={tabs} activePath={pathname} />}
    </div>
  );
}
