import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/toast';
import { useConfirm } from '../components/ui/confirm-dialog';

// Shared by the desktop navbar and the mobile Menu screen.

// One theme for the whole app: every useTheme() (header button, Menu switch,
// desktop navbar) re-renders when any of them changes it.
const themeListeners = new Set();
const isDark = () => document.documentElement.classList.contains('dark');

/** [dark, setDark] — persists to localStorage and the <html> class. */
export function useTheme() {
  const [dark, setDarkState] = useState(isDark);
  useEffect(() => {
    themeListeners.add(setDarkState);
    return () => themeListeners.delete(setDarkState);
  }, []);
  const setDark = (value) => {
    const next = typeof value === 'function' ? value(isDark()) : value;
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    themeListeners.forEach(fn => fn(next));
  };
  return [dark, setDark];
}

/** Switches Arabic ⇄ English, including text direction. */
export function useLanguageToggle() {
  const { i18n } = useTranslation();
  return () => {
    const next = i18n.language === 'ar' ? 'en' : 'ar';
    i18n.changeLanguage(next);
    localStorage.setItem('lang', next);
    document.documentElement.setAttribute('dir', next === 'ar' ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', next);
  };
}

/** Asks for confirmation, logs out, says goodbye and goes to /login. */
export function useLogout() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { confirm } = useConfirm();

  return async () => {
    const ok = await confirm({
      type: 'logout',
      title: t('confirm_logout_title'),
      message: t('confirm_logout_msg'),
      confirmLabel: t('logout'),
      cancelLabel: t('cancel'),
    });
    if (!ok) return;
    const name = user?.username;
    logout();
    toast({ title: t('toast_logout', { name }), description: t('toast_logout_desc') });
    navigate('/login');
  };
}

/** Fired after a submission so kept-alive screens (tasks, calendar, history) refresh. */
export const TASKS_CHANGED = 'app:tasks-changed';
export const notifyTasksChanged = () => window.dispatchEvent(new Event(TASKS_CHANGED));
export function useOnTasksChanged(handler) {
  useAppEvent(TASKS_CHANGED, handler);
}

/** Fired after a post is created or edited so the kept-alive admin posts list refreshes. */
export const POSTS_CHANGED = 'app:posts-changed';
export const notifyPostsChanged = () => window.dispatchEvent(new Event(POSTS_CHANGED));

export function useAppEvent(name, handler) {
  useEffect(() => {
    window.addEventListener(name, handler);
    return () => window.removeEventListener(name, handler);
  }, [name, handler]);
}
