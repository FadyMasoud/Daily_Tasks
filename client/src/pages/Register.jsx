import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { useToast } from '../components/ui/toast';
import AuthLayout, { AuthField, AuthSubmit } from '../components/auth/AuthLayout';
import { Mail, Lock, User, UserPlus, LogIn, ShieldCheck } from 'lucide-react';

export default function Register() {
  const { t }     = useTranslation();
  const navigate  = useNavigate();
  const { toast } = useToast();
  const [form,    setForm]    = useState({ username: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    try {
      await axios.post('/api/auth/register', form);
      toast({ title: t('register_pending_title'), description: t('register_pending_desc') });
      navigate('/login');
    } catch (err) {
      toast({
        title: t('error'),
        description: err.response?.data?.message || 'فشل إنشاء الحساب',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={t('create_account')}
      subtitle={t('register_subtitle')}
      footer={
        <div className="mt-6">
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
            <span className="flex-1 h-px bg-border" />
            {t('already_have_account')}
            <span className="flex-1 h-px bg-border" />
          </div>
          <Link
            to="/login"
            className="w-full h-12 rounded-2xl border-2 border-primary/25 text-primary font-bold flex items-center justify-center gap-2 active:scale-[0.98] hover:bg-primary/5 transition-transform"
          >
            <LogIn size={18} />
            {t('sign_in')}
          </Link>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          icon={User}
          label={t('username')}
          value={form.username}
          onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
          placeholder={t('username')}
          required
          autoComplete="username"
        />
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
          minLength={6}
          autoComplete="new-password"
          hint={t('password_hint')}
        />

        {/* New accounts wait for admin approval — say so up front */}
        <p className="flex items-start gap-2.5 rounded-2xl bg-primary/5 border border-primary/15 px-3.5 py-3 text-xs text-muted-foreground leading-relaxed">
          <ShieldCheck size={18} className="text-primary shrink-0 mt-px" />
          {t('register_hint')}
        </p>

        <div className="pt-1">
          <AuthSubmit loading={loading} icon={UserPlus}>
            {loading ? t('loading') : t('register')}
          </AuthSubmit>
        </div>
      </form>
    </AuthLayout>
  );
}
