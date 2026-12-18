import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Moon, Sun, Languages, LogOut, Download, Share, ChevronLeft, ChevronRight, Upload, SquarePen, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme, useLanguageToggle, useLogout } from '../../hooks/useAppSettings';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { EgyptFlag, USAFlag } from '../../components/Flags';

// One big tappable row with an icon tile, label, value and a trailing control.
function Row({ icon, iconClass = 'bg-primary/10 text-primary', label, value, trailing, onClick, danger }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3.5 text-start transition-[background-color,transform] active:scale-[0.98] active:bg-accent ${
        danger ? 'text-destructive' : 'text-foreground'
      }`}
    >
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${iconClass}`}>
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-[0.95rem] font-semibold leading-tight">{label}</span>
        {value && <span className="block text-xs text-muted-foreground mt-0.5">{value}</span>}
      </span>
      {trailing}
    </button>
  );
}

// iOS-style on/off switch (visual only — the row handles the tap).
function Switch({ on }) {
  return (
    <span
      aria-hidden="true"
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${on ? 'bg-primary' : 'bg-border'}`}
    >
      <span
        className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow transition-[inset-inline-start] duration-200 ${
          on ? 'start-[1.375rem]' : 'start-0.5'
        }`}
      />
    </span>
  );
}

export default function UserMenu() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [dark, setDark] = useTheme();
  const toggleLang = useLanguageToggle();
  const handleLogout = useLogout();
  const { canInstall, showIOSHint, install } = useInstallPrompt();
  const [iosHintOpen, setIosHintOpen] = useState(false);
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const isAr = i18n.language === 'ar';
  const Chevron = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="max-w-xl mx-auto space-y-4">
      {/* Profile card */}
      <div className="bg-card border border-border rounded-2xl shadow-sm p-4 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-primary/10 text-primary border border-primary/25 text-lg font-semibold flex items-center justify-center shrink-0">
          {user?.username?.[0]?.toUpperCase() || '?'}
        </div>
        <div className="min-w-0">
          <p className="text-lg font-bold text-foreground truncate">{user?.username}</p>
          <p className="text-sm text-muted-foreground flex items-center gap-1">
            {isAdmin && <ShieldCheck size={14} className="text-primary" />}
            {t(isAdmin ? 'menu_admin' : 'menu_member')}
          </p>
        </div>
      </div>

      {/* Admin shortcuts */}
      {isAdmin && (
        <div>
          <h2 className="px-1 mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {t('menu_quick_actions')}
          </h2>
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden divide-y divide-border">
            <Row
              icon={<Upload size={18} />}
              label={t('upload_task')}
              value={t('menu_upload_desc')}
              onClick={() => navigate('/admin/upload')}
              trailing={<Chevron size={18} className="text-muted-foreground shrink-0" />}
            />
            <Row
              icon={<SquarePen size={18} />}
              label={t('new_reflection')}
              value={t('menu_new_post_desc')}
              onClick={() => navigate('/admin/posts/create')}
              trailing={<Chevron size={18} className="text-muted-foreground shrink-0" />}
            />
          </div>
        </div>
      )}

      {/* Preferences */}
      <div>
        <h2 className="px-1 mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {t('menu_preferences')}
        </h2>
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden divide-y divide-border">
          <Row
            icon={<Languages size={18} />}
            label={t('language')}
            value={isAr ? 'العربية' : 'English'}
            onClick={toggleLang}
            trailing={
              <span className="flex items-center gap-2 text-xs font-semibold text-primary shrink-0">
                {isAr ? <USAFlag className="rounded-[2px]" /> : <EgyptFlag className="rounded-[2px]" />}
                {isAr ? 'English' : 'العربية'}
              </span>
            }
          />
          <Row
            icon={dark ? <Moon size={18} /> : <Sun size={18} />}
            label={t('dark_mode')}
            value={dark ? t('menu_on') : t('menu_off')}
            onClick={() => setDark(d => !d)}
            trailing={<Switch on={dark} />}
          />
          {(canInstall || showIOSHint) && (
            <Row
              icon={<Download size={18} />}
              label={t('install_title')}
              value={t('install_desc')}
              onClick={() => (canInstall ? install() : setIosHintOpen(o => !o))}
              trailing={<Chevron size={18} className="text-muted-foreground shrink-0" />}
            />
          )}
          {iosHintOpen && (
            <p className="px-4 py-3 text-xs text-muted-foreground flex items-center gap-1.5 flex-wrap">
              {t('install_ios_1')} <Share size={13} className="text-primary" /> {t('install_ios_2')}
            </p>
          )}
        </div>
      </div>

      {/* Logout */}
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        <Row
          icon={<LogOut size={18} />}
          iconClass="bg-destructive/10 text-destructive"
          label={t('logout')}
          onClick={handleLogout}
          danger
        />
      </div>

      <p className="text-center text-xs text-muted-foreground pt-2 pb-4">
        جميع الحقوق محفوظة © FEQ · All Rights Reserved
      </p>
    </div>
  );
}
