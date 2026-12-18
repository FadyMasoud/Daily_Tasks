import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpen, Eye, EyeOff, Languages, Moon, Sun, Loader2 } from 'lucide-react';
import { useTheme, useLanguageToggle } from '../../hooks/useAppSettings';

// Round, icon-only button on the brand header.
function HeaderButton({ label, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="w-9 h-9 rounded-full border border-white/30 dark:border-white/15 dark:text-muted-foreground dark:hover:text-foreground flex items-center justify-center active:scale-90 hover:bg-white/10 transition-transform"
    >
      {children}
    </button>
  );
}

/**
 * Login / Register screen, app style: a brand-colour header with the logo,
 * title and subtitle, and the form on a rounded sheet that overlaps it.
 * Phones: full screen. Large screens: the same design as a centred card.
 */
export default function AuthLayout({ title, subtitle, children, footer }) {
  const { t, i18n } = useTranslation();
  const [dark, setDark] = useTheme();
  const toggleLang = useLanguageToggle();
  const isAr = i18n.language === 'ar';

  return (
    <div className="min-h-[100dvh] bg-background sm:flex sm:items-center sm:justify-center sm:py-10 sm:px-4">
      <div className="min-h-[100dvh] sm:min-h-0 w-full sm:max-w-md flex flex-col bg-background sm:rounded-[2rem] sm:overflow-hidden sm:border sm:border-border sm:shadow-2xl">

        {/* Brand header */}
        <header className="auth-hero relative overflow-hidden text-white dark:text-foreground pt-[env(safe-area-inset-top)]">
          <span aria-hidden="true" className="absolute -top-16 -end-16 w-56 h-56 rounded-full bg-white/[0.06] dark:bg-white/[0.03]" />
          <span aria-hidden="true" className="absolute top-24 -start-20 w-48 h-48 rounded-full bg-white/[0.04] dark:bg-white/[0.02]" />

          <div className="relative flex justify-end gap-2 px-5 pt-4">
            <HeaderButton label={isAr ? 'English' : 'العربية'} onClick={toggleLang}>
              <Languages size={17} />
            </HeaderButton>
            <HeaderButton label={t(dark ? 'light_mode' : 'dark_mode')} onClick={() => setDark(d => !d)}>
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </HeaderButton>
          </div>

          <div className="relative px-6 pt-4 pb-14 motion-safe:animate-tab-in">
            <div className="w-16 h-16 rounded-2xl bg-white/15 border border-white/25 dark:bg-primary/15 dark:border-primary/30 dark:text-primary flex items-center justify-center shadow-lg backdrop-blur-sm">
              <BookOpen size={30} strokeWidth={2.2} />
            </div>
            <p className="mt-5 text-sm text-white/75 dark:text-muted-foreground">{t('app_title')}</p>
            <h1 className="text-[1.75rem] font-extrabold leading-tight">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-white/80 dark:text-muted-foreground leading-relaxed">{subtitle}</p>}
          </div>
        </header>

        {/* Form sheet */}
        <main className="relative -mt-8 flex-1 flex flex-col bg-background rounded-t-[2rem] dark:border-t dark:border-white/[0.06] px-6 pt-7 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex-1 motion-safe:animate-tab-in">{children}</div>
          {footer}
          <p className="mt-6 text-center text-[11px] text-muted-foreground">
            جميع الحقوق محفوظة © FEQ · All Rights Reserved
          </p>
        </main>
      </div>
    </div>
  );
}

/** Text field with a label, an icon tile and (for passwords) a show/hide button. */
export function AuthField({ icon: Icon, label, type = 'text', hint, ...inputProps }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <label className="block">
      <span className="block text-sm font-semibold text-foreground mb-1.5">{label}</span>
      <span className="flex items-center gap-3 h-14 rounded-2xl bg-card border border-border px-2.5 transition-[border-color,box-shadow] focus-within:border-primary/60 focus-within:ring-4 focus-within:ring-primary/10">
        <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <Icon size={18} />
        </span>
        <input
          type={isPassword && visible ? 'text' : type}
          className="flex-1 min-w-0 h-full bg-transparent outline-none text-foreground placeholder:text-muted-foreground/80 [--autofill-bg:var(--card)]"
          {...inputProps}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setVisible(v => !v)}
            aria-label={t(visible ? 'hide_password' : 'show_password')}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground active:scale-90 transition-transform shrink-0"
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </span>
      {hint && <span className="block text-xs text-muted-foreground mt-1.5 px-1">{hint}</span>}
    </label>
  );
}

/** Big primary button with a spinner while busy. */
export function AuthSubmit({ loading, icon: Icon, children }) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-bold text-base flex items-center justify-center gap-2 shadow-[0_10px_20px_-10px_rgba(123,45,62,0.7)] dark:shadow-[0_10px_24px_-12px_hsl(32_40%_62%/0.55)] active:scale-[0.98] transition-transform disabled:opacity-70"
    >
      {loading ? <Loader2 size={20} className="animate-spin" /> : <Icon size={19} />}
      {children}
    </button>
  );
}
