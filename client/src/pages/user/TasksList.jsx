import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { useToast } from '../../components/ui/toast';
import Paginator from '../../components/Paginator';
import BottomSheet from '../../components/mobile/BottomSheet';
import { ProgressCard, NextReadingCard, TaskSearch, AppTaskCard, TaskSkeleton } from '../../components/mobile/TaskParts';
import useMediaQuery from '../../hooks/useMediaQuery';
import usePagedList, { useInfiniteScroll } from '../../hooks/usePagedList';
import { useOnTasksChanged } from '../../hooks/useAppSettings';
import {
  CheckCircle2, Lock, BookOpen, CalendarSearch,
  MessageSquare, X, Search, ChevronDown,
} from 'lucide-react';

const PAGE_SIZE = 6;

// ── Task card (sharp, classic) ────────────────────────────────
function TaskCard({ task, isAr, t, onClick, sc }) {
  const title = isAr && task.title_ar ? task.title_ar : task.title;
  const desc  = isAr && task.description_ar ? task.description_ar : task.description;

  return (
    <button
      type="button"
      onClick={() => onClick(task)}
      disabled={task.locked}
      title={task.locked ? t('complete_previous') : ''}
      className={`group text-start flex flex-col h-full min-w-0 bg-card border border-border border-s-[3px] shadow-sm rounded-lg lg:rounded-none transition-[box-shadow,transform] ${sc.accent} ${
        task.locked ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:shadow-md active:scale-[0.98]'
      }`}
    >
      <div className="p-4 flex flex-col flex-1 min-w-0">
        {/* Status label + date */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide ${sc.labelClass}`}>
            {sc.icon}
            {sc.label}
          </span>
          {task.scheduled_at && (
            <span className="text-xs text-muted-foreground">
              {new Date(task.scheduled_at).toLocaleDateString(
                isAr ? 'ar-EG' : 'en-US',
                { day: 'numeric', month: 'short', year: 'numeric' }
              )}
            </span>
          )}
        </div>

        {/* Title with underline rule */}
        <h3 className="font-bold text-base leading-snug text-foreground border-b border-border pb-2 mb-2 truncate">
          {title}
        </h3>

        {/* Description */}
        {desc && (
          <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed break-words">
            {desc}
          </p>
        )}

        <div className="flex-1" />

        {/* Footer: question count + action link */}
        <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-border">
          {task.question_count > 0 ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <MessageSquare size={13} />
              {task.question_count} {isAr ? 'سؤال' : task.question_count === 1 ? 'question' : 'questions'}
            </span>
          ) : <span />}
          <span className={`text-sm font-semibold group-hover:underline underline-offset-2 ${sc.ctaClass}`}>
            {sc.ctaLabel} {isAr ? '←' : '→'}
          </span>
        </div>
      </div>
    </button>
  );
}

// ── Main page ─────────────────────────────────────────────────
export default function UserTasksList() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const isAr = i18n.language === 'ar';

  const [answerModal, setAnswerModal] = useState(null);
  const [answers, setAnswers]         = useState([]);
  const [query, setQuery]             = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all | completed | incomplete
  const [dateFrom, setDateFrom]       = useState('');
  const [dateTo, setDateTo]           = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false); // mobile-only collapse
  const isLargeScreen = useMediaQuery('(min-width: 1024px)');

  // Wait until typing pauses before asking the server.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  // Tasks come from the server one page at a time, already filtered and sorted
  // newest first: numbered pages on large screens, load-on-scroll on phones.
  const fetchPage = useCallback(async (page, limit) => {
    const params = { page, limit };
    if (debouncedQuery)          params.q = debouncedQuery;
    if (statusFilter !== 'all')  params.status = statusFilter;
    if (dateFrom)                params.from = dateFrom;
    if (dateTo)                  params.to = dateTo;
    const { data } = await axios.get('/api/tasks', { params });
    return { items: data.tasks, total: data.total, extra: data.stats };
  }, [debouncedQuery, statusFilter, dateFrom, dateTo]);

  const list = usePagedList(fetchPage, {
    pageSize: PAGE_SIZE,
    infinite: !isLargeScreen,
    resetKey: [debouncedQuery, statusFilter, dateFrom, dateTo].join('|'),
    onError: () => toast({ title: t('error'), variant: 'destructive' }),
  });
  const { items: displayed, total: filteredTotal, loading, loadingMore, hasMore } = list;
  const sentinelRef = useInfiniteScroll(list.loadMore, hasMore && !loadingMore, displayed.length);

  // After answering a task elsewhere, show its new status here.
  useOnTasksChanged(list.reload);

  const openCompletedModal = async (task) => {
    try {
      const { data } = await axios.get(`/api/submissions/my/${task.id}`);
      setAnswers(data.answers);
      setAnswerModal(task);
    } catch {
      toast({ title: t('error'), variant: 'destructive' });
    }
  };

  const handleCardClick = (task) => {
    if (task.locked) return;
    if (task.submitted) { openCompletedModal(task); return; }
    navigate(`/user/tasks/${task.id}`);
  };

  const changePage = (p) => {
    list.goToPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const hasFilters = query || statusFilter !== 'all' || dateFrom || dateTo;
  const activeFilterCount = [query, statusFilter !== 'all', dateFrom, dateTo].filter(Boolean).length;
  const clearAll = () => { setQuery(''); setStatusFilter('all'); setDateFrom(''); setDateTo(''); };

  // Stats (over all of the user's tasks, not just the filtered ones)
  const stats = list.extra || { total: 0, completed: 0 };
  const incomplete = stats.total - stats.completed;
  const pct = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;

  const subtitle = stats.total === 0
    ? (isAr ? 'ستظهر قراءاتك هنا فور نشرها' : 'Your tasks will appear here once published')
    : (isAr ? 'استمر في التقدم، خطوة بخطوة' : 'Keep going — one step at a time');

  const getStatusConfig = (task) => {
    if (task.locked) return {
      accent: 'border-s-border',
      labelClass: 'text-muted-foreground',
      icon: <Lock size={13} />, label: t('locked'),
      ctaClass: 'text-muted-foreground', ctaLabel: t('complete_previous'),
    };
    if (task.submitted) return {
      accent: 'border-s-[hsl(var(--success))]',
      labelClass: 'text-[hsl(var(--success))]',
      icon: <CheckCircle2 size={13} />, label: t('completed'),
      ctaClass: 'text-[hsl(var(--success))]', ctaLabel: isAr ? 'عرض إجاباتك' : 'View answers',
    };
    return {
      accent: 'border-s-[hsl(var(--warning))]',
      labelClass: 'text-[hsl(var(--warning))]',
      icon: <BookOpen size={13} />, label: t('pending'),
      ctaClass: 'text-primary', ctaLabel: isAr ? 'ابدأ القراءة' : 'Start task',
    };
  };

  const answerTitle = answerModal ? (isAr && answerModal.title_ar ? answerModal.title_ar : answerModal.title) : '';
  const answerList = (
    <div className="space-y-4">
      {answers.map((ans, i) => (
        <div key={i} className="space-y-1.5">
          <p className="text-sm font-semibold text-foreground">
            {isAr && ans.question_ar ? ans.question_ar : ans.question_text}
          </p>
          <p className="text-sm bg-muted px-3.5 py-3 rounded-xl text-foreground leading-relaxed whitespace-pre-wrap">
            {ans.answer_text}
          </p>
        </div>
      ))}
    </div>
  );

  // ── Phones & tablets: app layout ──
  if (!isLargeScreen) return (
    <div className="space-y-4">
      <ProgressCard stats={stats} isAr={isAr} />

      {!hasFilters && (
        <NextReadingCard task={stats.next} isAr={isAr} onStart={task => navigate(`/user/tasks/${task.id}`)} />
      )}

      <TaskSearch
        isAr={isAr} stats={stats}
        query={query} setQuery={setQuery}
        statusFilter={statusFilter} setStatusFilter={setStatusFilter}
        dateFrom={dateFrom} setDateFrom={setDateFrom}
        dateTo={dateTo} setDateTo={setDateTo}
      />

      <div className="flex items-baseline justify-between px-1 pt-1">
        <h2 className="font-bold text-foreground">{hasFilters ? (isAr ? 'نتائج البحث' : 'Results') : (isAr ? 'كل القراءات' : 'All readings')}</h2>
        {!loading && <span className="text-xs text-muted-foreground">{filteredTotal} {isAr ? 'قراءة' : 'readings'}</span>}
      </div>

      {loading && displayed.length === 0 ? (
        <div className="space-y-2.5"><TaskSkeleton /><TaskSkeleton /><TaskSkeleton /></div>
      ) : filteredTotal === 0 ? (
        <div className="text-center py-14 px-6 text-muted-foreground bg-card border border-dashed border-border rounded-2xl">
          <CalendarSearch size={44} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">
            {hasFilters ? (isAr ? 'لا توجد قراءات مطابقة للبحث' : 'No readings match your search') : t('no_tasks')}
          </p>
          {hasFilters && (
            <button onClick={clearAll} className="mt-4 h-10 px-5 rounded-full bg-primary text-primary-foreground text-sm font-bold active:scale-95 transition-transform">
              {isAr ? 'مسح البحث' : 'Clear search'}
            </button>
          )}
        </div>
      ) : (
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {displayed.map(task => (
            <AppTaskCard key={task.id} task={task} isAr={isAr} t={t} onOpen={handleCardClick} />
          ))}
        </div>
      )}

      {hasMore ? (
        <div ref={sentinelRef}>{loadingMore && <TaskSkeleton />}</div>
      ) : displayed.length > PAGE_SIZE && (
        <p className="py-4 text-center text-xs text-muted-foreground">{t('end_of_list')}</p>
      )}

      <BottomSheet open={!!answerModal} onClose={() => setAnswerModal(null)} title={answerTitle}>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4">{answerList}</div>
      </BottomSheet>
    </div>
  );

  // ── Large screens: classic layout ──
  if (loading && !list.extra) return <div className="py-16 text-center text-muted-foreground">{t('loading')}</div>;

  return (
    <div>
      {/* ── Classic header with underline (compact on mobile, full on desktop) ── */}
      <header className="mb-4 sm:mb-6">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{t('my_tasks')}</h1>
            <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
          </div>
          {stats.total > 0 && (
            <p className="text-xs sm:text-sm text-muted-foreground">
              <span className="font-bold text-foreground">{stats.completed}</span>
              {' / '}{stats.total} {isAr ? 'مكتملة' : 'completed'}
              <span className="mx-1.5 text-border">·</span>
              <span className="font-semibold text-foreground">{pct}%</span>
            </p>
          )}
        </div>
        {/* Rule: thin full line with a short accent segment (classic detail) */}
        <div className="mt-2 sm:mt-3 h-px bg-border relative">
          <span className="absolute -top-px start-0 h-0.5 w-14 sm:w-20 bg-primary" />
        </div>
      </header>

      {/* ── Cards (left) + Search panel (right) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-6 lg:items-start">
        {/* Cards */}
        <div className="lg:order-1">
          {filteredTotal === 0 && !loading ? (
            <div className="text-center py-20 text-muted-foreground border border-dashed border-border">
              <CalendarSearch size={40} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">
                {hasFilters
                  ? (isAr ? 'لا توجد قراءات مطابقة للبحث' : 'No tasks match your search')
                  : t('no_tasks')}
              </p>
              {hasFilters && (
                <button onClick={clearAll} className="text-primary text-sm hover:underline mt-2 inline-block">
                  {isAr ? 'مسح البحث' : 'Clear search'}
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 lg:gap-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
                {displayed.map(task => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    isAr={isAr}
                    t={t}
                    onClick={handleCardClick}
                    sc={getStatusConfig(task)}
                  />
                ))}
              </div>

              {isLargeScreen ? (
                <Paginator
                  page={list.page}
                  totalPages={list.totalPages}
                  onPageChange={changePage}
                  disabled={loading}
                />
              ) : hasMore ? (
                <div ref={sentinelRef} className="py-6 text-center text-sm text-muted-foreground">
                  {t('loading')}
                </div>
              ) : displayed.length > PAGE_SIZE && (
                <p className="py-6 text-center text-xs text-muted-foreground">{t('end_of_list')}</p>
              )}
            </>
          )}
        </div>

        {/* Search / filter panel — right side on desktop, top on mobile */}
        <aside className="order-first lg:order-2 mb-4 lg:mb-0 lg:sticky lg:top-6">
          <div className="border border-border bg-card shadow-sm rounded-lg lg:rounded-none overflow-hidden">
            {/* Header — a tappable bar on mobile, static title on desktop */}
            <button
              type="button"
              onClick={() => setFiltersOpen(o => !o)}
              className={`w-full px-4 py-3 flex items-center gap-2 cursor-pointer lg:cursor-default lg:border-b lg:border-border ${
                filtersOpen ? 'border-b border-border' : ''
              }`}
            >
              <Search size={15} className="text-muted-foreground" />
              <h2 className="text-sm font-bold uppercase tracking-wide text-foreground">
                {isAr ? 'بحث' : 'Search'}
              </h2>
              {activeFilterCount > 0 && (
                <span className="ms-1 text-[11px] font-bold bg-primary text-primary-foreground rounded-full min-w-[18px] h-[18px] inline-flex items-center justify-center px-1">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown
                size={16}
                className={`ms-auto lg:hidden text-muted-foreground transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {/* Body — collapsible on mobile, always open on desktop */}
            <div className={`p-4 space-y-4 ${filtersOpen ? 'block' : 'hidden'} lg:block`}>
              {/* Text search */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                  {isAr ? 'الكلمة المفتاحية' : 'Keyword'}
                </label>
                <Input
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث في القراءات...' : 'Search tasks...'}
                  className="rounded-none"
                />
              </div>

              {/* Status select */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                  {isAr ? 'الحالة' : 'Status'}
                </label>
                <Select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="rounded-none"
                >
                  <option value="all">{isAr ? `الكل (${stats.total})` : `All (${stats.total})`}</option>
                  <option value="completed">{isAr ? `مكتملة (${stats.completed})` : `Completed (${stats.completed})`}</option>
                  <option value="incomplete">{isAr ? `غير مكتملة (${incomplete})` : `Not completed (${incomplete})`}</option>
                </Select>
              </div>

              {/* Date range */}
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                  {isAr ? 'من تاريخ' : 'From date'}
                </label>
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={e => setDateFrom(e.target.value)}
                  className="rounded-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1.5">
                  {isAr ? 'إلى تاريخ' : 'To date'}
                </label>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={e => setDateTo(e.target.value)}
                  className="rounded-none"
                />
              </div>

              {hasFilters && (
                <button
                  onClick={clearAll}
                  className="w-full flex items-center justify-center gap-1.5 text-sm py-2 border border-border text-muted-foreground hover:text-destructive hover:border-destructive/50 transition-colors"
                >
                  <X size={13} />
                  {isAr ? 'مسح الكل' : 'Clear all'}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>

      {/* ── Your answers ── */}
      <Dialog open={!!answerModal} onClose={() => setAnswerModal(null)}>
        <DialogContent onClose={() => setAnswerModal(null)} className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{answerTitle}</DialogTitle>
          </DialogHeader>
          <div className="h-0.5 bg-primary -mx-6 mb-4" />
          {answerList}
        </DialogContent>
      </Dialog>
    </div>
  );
}
