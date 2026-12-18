import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/toast';
import InstallAppCard from '../components/InstallAppCard';
import AuthLayout, { AuthField, AuthSubmit } from '../components/auth/AuthLayout';
import { Mail, Lock, LogIn, UserPlus } from 'lucide-react';

export default function Login() {
  const { t }     = useTranslation();
  const { login } = useAuth();
  const navigate  = useNavigate();
  const { toast } = useToast();
  const [form,    setForm]    = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await axios.post('/api/auth/login', form);
      login(data.user, data.token);
      toast({ title: t('toast_hello', { name: data.user.username }), description: t('toast_hello_desc') });
      navigate(data.user.role === 'admin' ? '/admin/tasks' : '/user/feed');
    } catch (err) {
      const inactive = err.response?.status === 403 && err.response?.data?.code === 'inactive';
      toast({
        title: inactive ? t('account_pending_title') : t('error'),
        description: inactive
          ? t('account_inactive')
          : (err.response?.data?.message || t('invalid_credentials')),
        variant: inactive ? 'default' : 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t('welcome_back')}
      subtitle={t('login_subtitle')}
      footer={
        <div className="mt-6">
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
            <span className="flex-1 h-px bg-border" />
            {t('no_account')}
            <span className="flex-1 h-px bg-border" />
          </div>
          <Link
            to="/register"
            className="w-full h-12 rounded-2xl border-2 border-primary/25 text-primary font-bold flex items-center justify-center gap-2 active:scale-[0.98] hover:bg-primary/5 transition-transform"
          >
            <UserPlus size={18} />
            {t('sign_up')}
          </Link>
          <InstallAppCard />
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          icon={Mail}
          label={t('email')}
          type="email"
          value={form.email}
          onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
          placeholder="name@example.com"
          required
          autoComplete="email"
          inputMode="email"
          dir="ltr"
        />
        <AuthField
          icon={Lock}
          label={t('password')}
          type="password"
          value={form.password}
          onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
          placeholder="••••••••"
          required
          autoComplete="current-password"
        />
        <div className="pt-2">
          <AuthSubmit loading={loading} icon={LogIn}>
            {loading ? t('loading') : t('login')}
          </AuthSubmit>
        </div>
      </form>
    </AuthLayout>
  );
}
