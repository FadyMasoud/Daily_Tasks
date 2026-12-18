import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, Moon, Sun, Languages } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme, useLanguageToggle } from '../../hooks/useAppSettings';

function greetingKey() {
  const h = new Date().getHours();
  if (h < 12) return 'greet_morning';
  if (h < 18) return 'greet_afternoon';
  return 'greet_evening';
}

// Round, icon-only header button.
function IconButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="w-9 h-9 rounded-full border border-white/25 flex items-center justify-center shrink-0 text-primary-foreground/90 active:scale-90 active:bg-white/15 transition-transform"
    >
      {children}
    </button>
  );
}

/**
 * App header for phones: a colored bar with a wavy bottom edge.
 *  - Tab screens: avatar (opens Menu), greeting with the user's name, the screen
 *    title, and icon-only buttons for language and dark mode.
 *  - Detail screens: back arrow + title.
 * `hidden` slides it out of view while scrolling down.
 */
export default function MobileTopBar({ title, onBack, hidden, menuPath = '/user/menu' }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [dark, setDark] = useTheme();
  const toggleLang = useLanguageToggle();
  const isAr = i18n.language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <header
      className={`sticky top-0 z-40 drop-shadow-sm transition-transform duration-300 ease-out ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div className="relative overflow-hidden bg-primary text-primary-foreground pt-[env(safe-area-inset-top)]">
        {/* Soft decorative circles */}
        <span aria-hidden="true" className="pointer-events-none absolute -top-12 -end-10 w-36 h-36 rounded-full bg-white/10" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-14 start-1/3 w-28 h-28 rounded-full bg-white/[0.06]" />

        <div className="relative h-[4.75rem] px-4 flex items-center gap-3">
          {onBack ? (
            <IconButton label={t('back')} onClick={onBack}>
              <BackIcon size={19} />
            </IconButton>
          ) : (
            <Link
              to={menuPath}
              aria-label={t('menu_title')}
              className="w-9 h-9 rounded-full bg-white/10 border border-white/35 text-sm font-semibold flex items-center justify-center shrink-0 active:scale-90 transition-transform"
            >
              {user?.username?.[0]?.toUpperCase() || '?'}
            </Link>
          )}

          <div className="min-w-0 flex-1">
            {!onBack && user && (
              <p className="text-xs opacity-80 truncate leading-tight mb-0.5">
                {t(greetingKey(), { name: user.username })}
              </p>
            )}
            <h1 className="text-xl font-bold leading-tight truncate">{title}</h1>
          </div>

          {!onBack && (
            <>
              <IconButton label={isAr ? 'English' : 'العربية'} onClick={toggleLang}>
                <Languages size={17} />
              </IconButton>
              <IconButton label={t(dark ? 'light_mode' : 'dark_mode')} onClick={() => setDark(d => !d)}>
                {dark ? <Sun size={17} /> : <Moon size={17} />}
              </IconButton>
            </>
          )}
        </div>
      </div>

      {/* Wavy bottom edge */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        className="block w-full h-6 -mt-px fill-primary"
      >
        <path d="M0,0 L0,22 C180,46 360,46 540,30 C720,14 900,2 1080,14 C1260,26 1350,40 1440,32 L1440,0 Z" />
      </svg>
    </header>
  );
}
