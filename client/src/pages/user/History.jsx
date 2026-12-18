import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { useToast } from '../../components/ui/toast';
import { Badge } from '../../components/ui/badge';
import { CheckCircle, ChevronDown } from 'lucide-react';
import { useOnTasksChanged } from '../../hooks/useAppSettings';

export default function UserHistory() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isAr = i18n.language === 'ar';

  const [submissions, setSubmissions] = useState([]);
  const [expanded, setExpanded] = useState(new Set());
  const [detailCache, setDetailCache] = useState({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    axios.get('/api/submissions/my')
      .then(({ data }) => setSubmissions(data))
      .catch(() => toast({ title: t('error'), variant: 'destructive' }))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  useOnTasksChanged(load);

  const toggle = async (sub) => {
    const id = sub.task_id;
    const next = new Set(expanded);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
      if (!detailCache[id]) {
        try {
          const { data } = await axios.get(`/api/submissions/my/${id}`);
          setDetailCache(c => ({ ...c, [id]: data.answers }));
        } catch {
          toast({ title: t('error'), variant: 'destructive' });
        }
      }
    }
    setExpanded(next);
  };

  if (loading) return (
    <div className="max-w-2xl mx-auto space-y-3" aria-busy="true">
      <div className="h-24 rounded-2xl bg-muted animate-pulse lg:hidden" />
      <div className="h-16 rounded-2xl bg-muted animate-pulse" />
      <div className="h-16 rounded-2xl bg-muted animate-pulse" />
    </div>
  );

  const fmtDate = d => new Date(d).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="hidden lg:block text-2xl font-bold mb-6">{t('history')}</h1>

      {/* Phones: summary card */}
      {submissions.length > 0 && (
        <section className="lg:hidden relative overflow-hidden rounded-2xl bg-primary text-primary-foreground p-4 mb-4 shadow-md flex items-center gap-4">
          <span aria-hidden="true" className="absolute -top-10 -end-10 w-32 h-32 rounded-full bg-white/10" />
          <span className="relative w-11 h-11 rounded-full border border-white/30 flex items-center justify-center shrink-0">
            <CheckCircle size={22} />
          </span>
          <div className="relative">
            <p className="text-3xl font-extrabold leading-none">{submissions.length}</p>
            <p className="text-sm opacity-90 mt-1">{isAr ? 'قراءة أكملتها — استمر!' : 'readings completed — keep going!'}</p>
          </div>
        </section>
      )}

      {submissions.length === 0 ? (
        <div className="text-center py-16 px-6 text-muted-foreground bg-card border border-dashed border-border rounded-2xl">
          <CheckCircle size={44} className="mx-auto mb-3 opacity-25" />
          <p className="text-sm">{isAr ? 'لم تكمل أي قراءة بعد' : 'No completed readings yet.'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {submissions.map(sub => {
            const open = expanded.has(sub.task_id);
            return (
              <div key={sub.id} className="rounded-2xl border border-border bg-card overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
                <button
                  className="w-full flex items-center gap-3 px-4 py-3.5 lg:px-5 lg:py-4 hover:bg-muted/30 active:bg-muted/50 transition-colors text-start"
                  onClick={() => toggle(sub)}
                  aria-expanded={open}
                >
                  <span className="w-9 h-9 rounded-xl bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))] flex items-center justify-center shrink-0">
                    <CheckCircle size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[0.95rem] leading-snug truncate">
                      {isAr && sub.title_ar ? sub.title_ar : sub.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t('submitted_at')}: {fmtDate(sub.submitted_at)}
                    </p>
                  </div>
                  <Badge variant="success" className="shrink-0 hidden lg:inline-flex">{t('completed')}</Badge>
                  <span className={`w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
                    <ChevronDown size={16} />
                  </span>
                </button>

                {open && detailCache[sub.task_id] && (
                  <div className="px-4 lg:px-5 pb-4 space-y-3 border-t border-border motion-safe:animate-tab-in">
                    {detailCache[sub.task_id].map((ans, i) => (
                      <div key={i} className="pt-3 space-y-1.5">
                        <p className="text-sm font-semibold text-foreground">
                          {i + 1}. {isAr && ans.question_ar ? ans.question_ar : ans.question_text}
                        </p>
                        <p className="text-sm bg-muted rounded-xl px-3.5 py-3 leading-relaxed whitespace-pre-wrap">{ans.answer_text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
