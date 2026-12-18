import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Textarea } from '../../components/ui/textarea';
import { Label } from '../../components/ui/label';
import { useToast } from '../../components/ui/toast';
import { ArrowLeft } from 'lucide-react';
import { notifyTasksChanged } from '../../hooks/useAppSettings';

export default function TaskDetail() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isAr = i18n.language === 'ar';

  const [task, setTask] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    axios.get(`/api/tasks/${id}`)
      .then(({ data }) => {
        setTask(data);
        const initial = {};
        data.questions.forEach(q => { initial[q.id] = ''; });
        setAnswers(initial);
      })
      .catch(() => {
        toast({ title: t('error'), variant: 'destructive' });
        navigate('/user/tasks');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const allFilled = task.questions.every(q => answers[q.id]?.trim());
    if (!allFilled) {
      return toast({ title: t('error'), description: t('answer_all'), variant: 'destructive' });
    }

    setSubmitting(true);
    try {
      await axios.post('/api/submissions', {
        task_id: parseInt(id),
        answers: task.questions.map(q => ({ question_id: q.id, answer_text: answers[q.id] })),
      });
      toast({ title: t('success'), description: t('submitted_success') });
      notifyTasksChanged();
      // replace: going "back" afterwards must not reopen the answered form
      navigate('/user/tasks', { replace: true });
    } catch (err) {
      toast({
        title: t('error'),
        description: err.response?.data?.message || 'Submission failed',
        variant: 'destructive',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div className="max-w-2xl mx-auto space-y-3" aria-busy="true">
      <div className="h-28 rounded-2xl bg-muted animate-pulse" />
      <div className="h-36 rounded-2xl bg-muted animate-pulse" />
    </div>
  );
  if (!task) return null;

  const answered = task.questions.filter(q => answers[q.id]?.trim()).length;
  const answeredPct = task.questions.length ? Math.round((answered / task.questions.length) * 100) : 0;

  return (
    <div className="max-w-2xl mx-auto">
      <button
        onClick={() => navigate('/user/tasks')}
        className="hidden lg:flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft size={14} />
        {t('my_tasks')}
      </button>

      <Card className="mb-5 lg:mb-6 rounded-2xl lg:rounded-lg">
        <CardHeader>
          <CardTitle>{isAr && task.title_ar ? task.title_ar : task.title}</CardTitle>
          {(task.description || task.description_ar) && (
            <p className="text-sm text-muted-foreground mt-1">
              {isAr && task.description_ar ? task.description_ar : task.description}
            </p>
          )}
          {/* Phones: how many questions are answered so far */}
          {task.questions.length > 0 && (
            <div className="lg:hidden pt-3">
              <div className="flex justify-between text-xs font-semibold text-muted-foreground mb-1.5">
                <span>{isAr ? 'تمت الإجابة' : 'Answered'}</span>
                <span dir="ltr">{answered} / {task.questions.length}</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${answeredPct}%` }} />
              </div>
            </div>
          )}
        </CardHeader>
      </Card>

      <form onSubmit={handleSubmit} className="space-y-3 lg:space-y-5">
        {task.questions.map((q, i) => (
          <div key={q.id} className="space-y-2 bg-card border border-border rounded-2xl p-4 lg:bg-transparent lg:border-0 lg:rounded-none lg:p-0">
            <Label htmlFor={`q-${q.id}`} className="text-sm font-medium flex items-start gap-2.5 lg:block">
              <span className={`lg:hidden w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                answers[q.id]?.trim() ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
              }`}>
                {i + 1}
              </span>
              <span className="pt-1 lg:pt-0 leading-relaxed">
                <span className="hidden lg:inline">{i + 1}. </span>
                {isAr && q.question_ar ? q.question_ar : q.question_text}
              </span>
            </Label>
            <Textarea
              id={`q-${q.id}`}
              value={answers[q.id] || ''}
              onChange={e => setAnswers(a => ({ ...a, [q.id]: e.target.value }))}
              placeholder={t('your_answer')}
              rows={3}
              required
              className="rounded-xl lg:rounded-md"
            />
          </div>
        ))}

        {task.questions.length === 0 && (
          <p className="text-muted-foreground text-center py-8">No questions for this task.</p>
        )}

        {/* Phones: action bar pinned to the bottom of the screen, like an app */}
        <div className="sticky bottom-0 z-10 -mx-4 px-4 py-3 bg-background/95 backdrop-blur border-t border-border pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:mx-0 lg:px-0 lg:py-0 lg:pt-2 lg:pb-0 lg:bg-transparent lg:border-0 lg:backdrop-blur-none flex gap-3">
          <Button type="button" variant="outline" className="flex-1 lg:flex-none h-12 lg:h-auto rounded-xl lg:rounded-md" onClick={() => navigate('/user/tasks')}>{t('cancel')}</Button>
          <Button type="submit" className="flex-[2] lg:flex-none h-12 lg:h-auto rounded-xl lg:rounded-md font-bold" disabled={submitting || task.questions.length === 0}>
            {submitting ? t('loading') : t('submit_answers')}
          </Button>
        </div>
      </form>
    </div>
  );
}
