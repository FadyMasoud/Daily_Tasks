import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { USER_TABS } from './userTabs';

// Floating app tab bar. The active tab gets a soft pill behind its icon;
// tapping the tab you're already on scrolls it back to the top.
export default function BottomTabBar({ activePath }) {
  const { t } = useTranslation();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.6rem+env(safe-area-inset-bottom))] pointer-events-none"
    >
      <ul className="pointer-events-auto mx-auto max-w-lg flex h-[4.25rem] items-stretch rounded-[1.6rem] bg-card/95 backdrop-blur-md border border-border shadow-[0_8px_28px_-6px_rgba(60,30,20,0.28)] px-1.5">
        {USER_TABS.map(({ path, icon: Icon, label }) => {
          const active = path === activePath;
          return (
            <li key={path} className="flex-1 min-w-0">
              <Link
                to={path}
                aria-current={active ? 'page' : undefined}
                onClick={() => { if (active) window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                className="h-full flex flex-col items-center justify-center gap-0.5 select-none active:scale-90 transition-transform duration-150"
              >
                <span
                  className={`flex items-center justify-center h-8 rounded-full transition-all duration-300 ease-out ${
                    active ? 'w-14 bg-primary/10 text-primary' : 'w-10 text-muted-foreground'
                  }`}
                >
                  <Icon size={21} strokeWidth={active ? 2.4 : 1.9} />
                </span>
                <span
                  className={`text-[11px] leading-snug pb-px truncate max-w-full px-0.5 transition-colors ${
                    active ? 'text-primary font-bold' : 'text-muted-foreground font-medium'
                  }`}
                >
                  {t(label)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
