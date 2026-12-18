import { useState, useEffect, useRef, Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { useToast } from '../../components/ui/toast';
import { ChevronDown, ChevronUp, Search, Inbox, BookOpen, Clock, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useInfiniteScroll } from '../../hooks/usePagedList';
import BottomSheet from '../../components/mobile/BottomSheet';
import { SearchBar, SheetField, SheetButtons, Avatar, CardSkeleton, EmptyState } from '../../components/mobile/AdminParts';

export default function AdminSubmissions() {
  const { t, i18n } = useTranslation();
  const { toast }   = useToast();
  const navigate    = useNavigate();
  const isAr        = i18n.language === 'ar';

  const [submissions, setSubmissions] = useState([]);
  const [tasks,       setTasks]       = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [expanded,    setExpanded]    = useState(new Set());
  const [filters,     setFilters]     = useState({ username: '', task_id: '', date: '', page: 1, limit: 20 });
  const [pagination,  setPagination]  = useState({ total: 0, pages: 1 });
  const [loadingMore, setLoadingMore] = useState(false);
  const isLarge = useMediaQuery('(min-width: 1024px)');

  const fetchTasks = async () => {
    try { const { data } = await axios.get('/api/admin/tasks'); setTasks(data); } catch {}
  };

  // `append` (phone app): add the next page under the current list instead of replacing it.
  const fetchSubmissions = async (f = filters, append = false) => {
    if (append) setLoadingMore(true); else setLoading(true);
    try {
      const params = new URLSearchParams();
      if (f.username) params.set('username', f.username);
      if (f.task_id)  params.set('task_id',  f.task_id);
      if (f.date)     params.set('date',      f.date);
      params.set('page',  f.page);
      params.set('limit', f.limit);

      const { data } = await axios.get(`/api/admin/submissions?${params}`);
      setSubmissions(prev => {
        if (!append) return data.data;
        const seen = new Set(prev.map(x => x.submission_id));
        return [...prev, ...data.data.filter(x => !seen.has(x.submission_id))];
      });
      setPagination({ total: data.total, pages: data.pages });
    } catch {
      toast({ title: t('error'), variant: 'destructive' });
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => { fetchTasks(); fetchSubmissions(); }, []);

  const toggleExpand = id => setExpanded(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  const handleSearch = e => {
    e.preventDefault();
    const next = { ...filters, page: 1 };
    setFilters(next);
    fetchSubmissions(next);
  };

  const goPage = delta => {
    const next = { ...filters, page: filters.page + delta };
    setFilters(next);
    fetchSubmissions(next);
  };

  // ── Phone app: search as you type, filters in a sheet, endless list ──
  const [sheetOpen, setSheetOpen] = useState(false);
  const typed = useRef(false);
  useEffect(() => {
    if (isLarge || !typed.current) return;
    const id = setTimeout(() => {
      const next = { ...filters, page: 1 };
      setFilters(next);
      fetchSubmissions(next);
    }, 400);
    return () => clearTimeout(id);
  }, [filters.username]); // eslint-disable-line react-hooks/exhaustive-deps

  const hasMore = filters.page < pagination.pages;
  const loadMore = () => {
    if (loading || loadingMore || !hasMore) return;
    const next = { ...filters, page: filters.page + 1 };
    setFilters(next);
    fetchSubmissions(next, true);
  };
  const sentinel = useInfiniteScroll(loadMore, !isLarge && hasMore && !loading, submissions.length);

  if (!isLarge) {
    const sheetCount = [filters.task_id, filters.date].filter(Boolean).length;
    const applySheet = reset => {
      const next = reset ? { ...filters, task_id: '', date: '', page: 1 } : { ...filters, page: 1 };
      setFilters(next);
      fetchSubmissions(next);
      setSheetOpen(false);
    };
    const Chevron = isAr ? ChevronLeft : ChevronRight;
    const when = d => new Date(d).toLocaleString(isAr ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

    return (
      <div className="space-y-4">
        <SearchBar
          value={filters.username}
          onChange={v => { typed.current = true; setFilters(f => ({ ...f, username: v })); }}
          placeholder={t('search_username')}
          clearLabel={isAr ? 'مسح البحث' : 'Clear search'}
          onFilter={() => setSheetOpen(true)}
          filterCount={sheetCount}
          filterLabel={t('filter')}
        />

        {!loading && (
          <p className="px-1 text-xs text-muted-foreground">
            {pagination.total} {isAr ? 'إجابة' : 'submissions'}
          </p>
        )}

        <div className="space-y-3">
          {loading ? (
            Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />)
          ) : submissions.length === 0 ? (
            <EmptyState icon={Inbox} text={isAr ? 'لا توجد نتائج' : 'No results'} />
          ) : submissions.map(sub => {
            const open = expanded.has(sub.submission_id);
            return (
              <article key={sub.submission_id} className="bg-card border border-border rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.05)] overflow-hidden motion-safe:animate-tab-in">
                <button
                  type="button"
                  onClick={() => navigate(`/admin/submissions/${sub.task_id}/user/${sub.user_id}`)}
                  className="w-full p-3.5 flex items-center gap-3 text-start active:bg-accent/60 transition-colors"
                >
                  <Avatar name={sub.username} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-[0.95rem] text-foreground truncate">{sub.username}</span>
                    <span className="flex items-center gap-1.5 text-xs text-primary font-semibold mt-0.5 min-w-0">
                      <BookOpen size={13} className="shrink-0" />
                      <span className="truncate">{isAr && sub.title_ar ? sub.title_ar : sub.title}</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-1">
                      <Clock size={12} />{when(sub.submitted_at)}
                    </span>
                  </span>
                  <Chevron size={18} className="text-muted-foreground shrink-0" />
                </button>

                {sub.answers?.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={() => toggleExpand(sub.submission_id)}
                      aria-expanded={open}
                      className="w-full h-11 border-t border-border flex items-center justify-center gap-1.5 text-xs font-bold text-muted-foreground active:bg-accent/60"
                    >
                      {open ? (isAr ? 'إخفاء الإجابات' : 'Hide answers') : (isAr ? `عرض الإجابات (${sub.answers.length})` : `Show answers (${sub.answers.length})`)}
                      {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                    </button>
                    {open && (
                      <div className="px-3.5 pb-3.5 space-y-2.5 motion-safe:animate-fade-in">
                        {sub.answers.map((ans, i) => (
                          <div key={i} className="rounded-xl bg-muted/50 p-3">
                            <p className="text-xs font-semibold text-muted-foreground mb-1">
                              {i + 1}. {isAr && ans.question_ar ? ans.question_ar : ans.question_text}
                            </p>
                            <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">{ans.answer_text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>

        {hasMore && (
          <div ref={sentinel} className="py-4 flex justify-center text-muted-foreground">
            {loadingMore && <Loader2 size={22} className="animate-spin" />}
          </div>
        )}
        {!hasMore && submissions.length > 0 && !loading && (
          <p className="text-center text-xs text-muted-foreground py-3">{t('end_of_list')}</p>
        )}

        <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={t('filter')}>
          <div className="p-4 space-y-4">
            <SheetField label={isAr ? 'القراءة' : 'Reading'}>
              <Select
                value={filters.task_id}
                onChange={e => setFilters(f => ({ ...f, task_id: e.target.value }))}
                className="h-12 rounded-xl"
              >
                <option value="">{t('select_task')}</option>
                {tasks.map(task => (
                  <option key={task.id} value={task.id}>{isAr && task.title_ar ? task.title_ar : task.title}</option>
                ))}
              </Select>
            </SheetField>
            <SheetField label={isAr ? 'اليوم' : 'Day'}>
              <Input
                type="date"
                value={filters.date}
                onChange={e => setFilters(f => ({ ...f, date: e.target.value }))}
                className="h-12 rounded-xl"
              />
            </SheetField>
            <SheetButtons
              onClear={() => applySheet(true)}
              onDone={() => applySheet(false)}
              clearLabel={isAr ? 'مسح' : 'Clear'}
              doneLabel={isAr ? 'عرض النتائج' : 'Show results'}
            />
          </div>
        </BottomSheet>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">{t('submissions')}</h1>

      {/* Filter bar */}
      <form onSubmit={handleSearch} className="flex flex-wrap gap-3 mb-6">
        <div className="relative flex-1 min-w-44">
          <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t('search_username')}
            value={filters.username}
            onChange={e => setFilters(f => ({ ...f, username: e.target.value }))}
            className="ps-8"
          />
        </div>

        <Select
          value={filters.task_id}
          onChange={e => setFilters(f => ({ ...f, task_id: e.target.value }))}
          className="w-48"
        >
          <option value="">{t('select_task')}</option>
          {tasks.map(task => (
            <option key={task.id} value={task.id}>
              {isAr && task.title_ar ? task.title_ar : task.title}
            </option>
          ))}
        </Select>

        <Input
          type="date"
          value={filters.date}
          onChange={e => setFilters(f => ({ ...f, date: e.target.value }))}
          className="w-40"
          title={isAr ? 'فلتر حسب اليوم' : 'Filter by day'}
        />

        <Button type="submit">بحث</Button>

        {(filters.username || filters.task_id || filters.date) && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const reset = { ...filters, username: '', task_id: '', date: '', page: 1 };
              setFilters(reset);
              fetchSubmissions(reset);
            }}
          >
            مسح
          </Button>
        )}
      </form>

      {loading ? (
        <div className="text-center py-8">{t('loading')}</div>
      ) : (
        <>
          <div className="rounded-xl border overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t('username_col')}</th>
                  <th className="px-4 py-3 text-start font-medium">{t('email')}</th>
                  <th className="px-4 py-3 text-start font-medium">القراءة</th>
                  <th className="px-4 py-3 text-start font-medium">{t('submitted_at')}</th>
                  <th className="px-4 py-3 text-center font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {submissions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                      لا توجد نتائج
                    </td>
                  </tr>
                ) : submissions.map(sub => (
                  <Fragment key={sub.submission_id}>
                    <tr className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium">{sub.username}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{sub.email}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => navigate(`/admin/submissions/${sub.task_id}/user/${sub.user_id}`)}
                          className="text-primary underline underline-offset-2 hover:text-primary/80 transition-colors font-medium text-start"
                        >
                          {isAr && sub.title_ar ? sub.title_ar : sub.title}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {new Date(sub.submitted_at).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Button
                          variant="ghost" size="icon" className="h-7 w-7"
                          onClick={() => toggleExpand(sub.submission_id)}
                        >
                          {expanded.has(sub.submission_id) ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </Button>
                      </td>
                    </tr>

                    {expanded.has(sub.submission_id) && (
                      <tr key={`${sub.submission_id}-answers`} className="bg-muted/10">
                        <td colSpan={5} className="px-8 py-4">
                          <div className="space-y-3">
                            {sub.answers.map((ans, i) => (
                              <div key={i} className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">
                                  {isAr && ans.question_ar ? ans.question_ar : ans.question_text}
                                </p>
                                <p className="text-sm bg-background rounded-md px-3 py-2 border">
                                  {ans.answer_text}
                                </p>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                {t('page')} {filters.page} {t('of')} {pagination.pages} ({pagination.total})
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={filters.page <= 1}
                  onClick={() => goPage(-1)}>{t('prev')}</Button>
                <Button variant="outline" size="sm" disabled={filters.page >= pagination.pages}
                  onClick={() => goPage(1)}>{t('next')}</Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
