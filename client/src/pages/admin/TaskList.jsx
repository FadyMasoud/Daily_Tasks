import { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';
import { Input } from '../../components/ui/input';
import { useToast } from '../../components/ui/toast';
import { useConfirm } from '../../components/ui/confirm-dialog';
import { Pencil, Trash2, Plus, Check, X, Search, BookOpen, CalendarClock, Globe, Zap, Link2, HelpCircle, ListChecks } from 'lucide-react';
import useMediaQuery from '../../hooks/useMediaQuery';
import { toLocalInput, fromLocalInput } from '../../lib/datetime';
import { useOnTasksChanged } from '../../hooks/useAppSettings';
import BottomSheet from '../../components/mobile/BottomSheet';
import {
  SearchBar, Segmented, SheetField, SheetButtons, Fab, TogglePill, CardSkeleton, EmptyState,
} from '../../components/mobile/AdminParts';

const EMPTY_FILTERS = {
  name: '', scheduled: '', auto: 'all', published: 'all', requires: 'all', questions: '',
};

export default function AdminTaskList() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editSchedule, setEditSchedule] = useState('');
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const isAr = i18n.language === 'ar';
  const isLarge = useMediaQuery('(min-width: 1024px)');

  const fetchTasks = useCallback(async () => {
    try {
      const { data } = await axios.get('/api/tasks');
      setTasks(data);
    } catch {
      toast({ title: t('error'), variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchTasks(); }, [fetchTasks]);
  // Kept alive in the phone app: refresh after a reading is uploaded or edited.
  useOnTasksChanged(fetchTasks);

  const toggle = async (id, field, currentVal) => {
    try {
      const before = tasks.find(x => x.id === id);
      const { data } = await axios.patch(`/api/tasks/${id}`, { [field]: currentVal ? 0 : 1 });
      setTasks(prev => prev.map(t => t.id === id ? { ...t, ...data } : t));
      // The server keeps "published" and the date in step — say so when it moved the date.
      if (field === 'is_published' && before && before.scheduled_at !== data.scheduled_at) {
        toast({
          title: data.is_published ? (isAr ? 'تم النشر الآن' : 'Published now') : (isAr ? 'تم إلغاء النشر' : 'Unpublished'),
          description: data.is_published
            ? (isAr ? 'تم تحديث موعد النشر إلى الآن.' : 'The publish time was updated to now.')
            : (isAr ? 'تمت إزالة الموعد السابق، اختر موعداً جديداً للنشر.' : 'The past time was cleared — pick a new publish time.'),
        });
      }
    } catch {
      toast({ title: t('error'), variant: 'destructive' });
    }
  };

  const saveSchedule = async (id) => {
    try {
      const before = tasks.find(x => x.id === id);
      const { data } = await axios.patch(`/api/tasks/${id}`, { scheduled_at: fromLocalInput(editSchedule) });
      setTasks(prev => prev.map(t => t.id === id ? { ...t, ...data } : t));
      if (before && !!before.is_published !== !!data.is_published && !data.is_published) {
        toast({
          title: isAr ? 'تم إلغاء النشر مؤقتاً' : 'Unpublished for now',
          description: isAr ? 'سيتم نشر القراءة تلقائياً في الموعد الجديد.' : 'It will be published automatically at the new time.',
        });
      }
      setEditingId(null);
    } catch {
      toast({ title: t('error'), variant: 'destructive' });
    }
  };

  const deleteTask = async (id) => {
    const ok = await confirm({
      type: 'delete',
      title: t('confirm_delete_task_title'),
      message: t('confirm_delete_task_msg'),
      confirmLabel: t('delete'),
      cancelLabel: t('cancel'),
    });
    if (!ok) return;
    try {
      await axios.delete(`/api/tasks/${id}`);
      setTasks(prev => prev.filter(t => t.id !== id));
      toast({ title: t('success') });
    } catch {
      toast({ title: t('error'), variant: 'destructive' });
    }
  };

  // ── Filtering: general search + per-column filters ──
  const norm = (v) => (v ?? '').toString().toLowerCase();
  const setFilter = (key, val) => setFilters(f => ({ ...f, [key]: val }));

  const filtered = useMemo(() => {
    const g = norm(search).trim();
    return tasks.filter(task => {
      const scheduledStr = task.scheduled_at ? new Date(task.scheduled_at).toLocaleString() : '';
      const nameHay = `${task.title || ''} ${task.title_ar || ''}`;

      if (g) {
        const hay = norm(`${nameHay} ${scheduledStr} ${task.question_count || 0}`);
        if (!hay.includes(g)) return false;
      }
      if (filters.name && !norm(nameHay).includes(norm(filters.name))) return false;
      if (filters.scheduled && !norm(scheduledStr).includes(norm(filters.scheduled))) return false;
      if (filters.auto !== 'all' && !!task.auto_schedule !== (filters.auto === 'yes')) return false;
      if (filters.published !== 'all' && !!task.is_published !== (filters.published === 'yes')) return false;
      if (filters.requires !== 'all' && !!task.requires_previous !== (filters.requires === 'yes')) return false;
      if (filters.questions && !norm(task.question_count || 0).includes(norm(filters.questions))) return false;
      return true;
    });
  }, [tasks, search, filters]);

  const hasActiveFilters = search || Object.keys(EMPTY_FILTERS).some(k => filters[k] !== EMPTY_FILTERS[k]);
  const clearAll = () => { setSearch(''); setFilters(EMPTY_FILTERS); };

  // Reusable Yes/No/All column select
  const BoolFilter = ({ value, onChange }) => (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      className="h-8 w-full text-xs px-1.5 rounded-md border border-input bg-transparent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      <option value="all">{isAr ? 'الكل' : 'All'}</option>
      <option value="yes">{isAr ? 'نعم' : 'Yes'}</option>
      <option value="no">{isAr ? 'لا' : 'No'}</option>
    </select>
  );

  if (!isLarge) {
    return (
      <TaskListApp
        {...{ t, isAr, tasks, filtered, loading, search, setSearch, filters, setFilter, clearAll, hasActiveFilters,
              toggle, deleteTask, saveSchedule, editingId, setEditingId, editSchedule, setEditSchedule }}
      />
    );
  }

  if (loading) return <div className="p-8 text-center">{t('loading')}</div>;

  return (
    <div>
      <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
        <h1 className="text-2xl font-bold">{t('task_list')}</h1>
        <div className="flex items-center gap-2">
          {/* General search */}
          <div className="relative">
            <Search size={14} className="absolute start-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث عام...' : 'Search all...'}
              className="h-9 w-44 sm:w-56 ps-8"
            />
          </div>
          <Link to="/admin/upload">
            <Button size="sm"><Plus size={14} className="mr-1" />{t('upload_task')}</Button>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted">
              {/* Column labels */}
              <tr>
                <th className="px-4 py-3 text-start font-medium">#</th>
                <th className="px-4 py-3 text-start font-medium">{t('task_name_en')}</th>
                <th className="px-4 py-3 text-start font-medium">{t('scheduled_at')}</th>
                <th className="px-4 py-3 text-center font-medium">Auto</th>
                <th className="px-4 py-3 text-center font-medium">{t('published')}</th>
                <th className="px-4 py-3 text-center font-medium">Req. Prev</th>
                <th className="px-4 py-3 text-center font-medium">{t('questions_count')}</th>
                <th className="px-4 py-3 text-center font-medium">{t('actions')}</th>
              </tr>
              {/* Per-column search row */}
              <tr className="bg-muted/50 border-t border-border">
                <th className="px-2 py-2" />
                <th className="px-2 py-2">
                  <Input
                    value={filters.name}
                    onChange={e => setFilter('name', e.target.value)}
                    placeholder={isAr ? 'بحث بالاسم' : 'Name'}
                    className="h-8 text-xs"
                  />
                </th>
                <th className="px-2 py-2">
                  <Input
                    value={filters.scheduled}
                    onChange={e => setFilter('scheduled', e.target.value)}
                    placeholder={isAr ? 'التاريخ' : 'Date'}
                    className="h-8 text-xs"
                  />
                </th>
                <th className="px-2 py-2"><BoolFilter value={filters.auto} onChange={v => setFilter('auto', v)} /></th>
                <th className="px-2 py-2"><BoolFilter value={filters.published} onChange={v => setFilter('published', v)} /></th>
                <th className="px-2 py-2"><BoolFilter value={filters.requires} onChange={v => setFilter('requires', v)} /></th>
                <th className="px-2 py-2">
                  <Input
                    value={filters.questions}
                    onChange={e => setFilter('questions', e.target.value)}
                    placeholder="#"
                    className="h-8 text-xs text-center"
                  />
                </th>
                <th className="px-2 py-2 text-center">
                  {hasActiveFilters && (
                    <button
                      onClick={clearAll}
                      title={isAr ? 'مسح الفلاتر' : 'Clear filters'}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-md border border-border text-muted-foreground hover:text-destructive hover:border-destructive/50 transition-colors"
                    >
                      <X size={14} />
                    </button>
                  )}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                    {hasActiveFilters
                      ? (isAr ? 'لا توجد نتائج مطابقة' : 'No matching results')
                      : t('no_tasks')}
                  </td>
                </tr>
              ) : filtered.map((task, idx) => (
                <tr key={task.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-4 py-3 text-muted-foreground">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{task.title}</div>
                    {task.title_ar && <div className="text-xs text-muted-foreground" dir="rtl">{task.title_ar}</div>}
                  </td>
                  <td className="px-4 py-3">
                    {editingId === task.id ? (
                      <div className="flex items-center gap-1">
                        <Input
                          type="datetime-local"
                          value={editSchedule}
                          onChange={e => setEditSchedule(e.target.value)}
                          className="h-7 text-xs w-48"
                        />
                        <button onClick={() => saveSchedule(task.id)} className="text-primary hover:text-primary/80"><Check size={14} /></button>
                        <button onClick={() => setEditingId(null)} className="text-destructive hover:text-destructive/80"><X size={14} /></button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingId(task.id); setEditSchedule(toLocalInput(task.scheduled_at)); }}
                        className="text-muted-foreground hover:text-foreground text-xs"
                      >
                        {task.scheduled_at ? new Date(task.scheduled_at).toLocaleString() : '—'}
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggle(task.id, 'auto_schedule', task.auto_schedule)}>
                      <Badge variant={task.auto_schedule ? 'success' : 'muted'}>{task.auto_schedule ? 'Yes' : 'No'}</Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggle(task.id, 'is_published', task.is_published)}>
                      <Badge variant={task.is_published ? 'success' : 'warning'}>{task.is_published ? t('published') : t('unpublished')}</Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={() => toggle(task.id, 'requires_previous', task.requires_previous)}>
                      <Badge variant={task.requires_previous ? 'default' : 'muted'}>{task.requires_previous ? 'Yes' : 'No'}</Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Badge variant="secondary">{task.question_count || 0}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-center gap-1">
                      <Link to={`/admin/upload?edit=${task.id}`}>
                        <Button variant="ghost" size="icon" className="h-7 w-7"><Pencil size={12} /></Button>
                      </Link>
                      <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={() => deleteTask(task.id)}>
                        <Trash2 size={12} />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Result count */}
      {hasActiveFilters && (
        <p className="text-xs text-muted-foreground mt-3 text-center">
          {filtered.length} / {tasks.length} {isAr ? 'نتيجة' : 'results'}
        </p>
      )}
    </div>
  );
}

// ── Phone / tablet ──────────────────────────────────────────────
function TaskListApp({
  t, isAr, tasks, filtered, loading, search, setSearch, filters, setFilter, clearAll, hasActiveFilters,
  toggle, deleteTask, saveSchedule, editingId, setEditingId, editSchedule, setEditSchedule,
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const published = tasks.filter(x => x.is_published).length;
  const sheetCount = ['auto', 'requires'].filter(k => filters[k] !== 'all').length;
  const yesNo = [
    { key: 'all', label: isAr ? 'الكل' : 'All' },
    { key: 'yes', label: isAr ? 'نعم' : 'Yes' },
    { key: 'no',  label: isAr ? 'لا' : 'No' },
  ];
  const editing = tasks.find(x => x.id === editingId);
  const fmt = d => new Date(d).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });

  return (
    <div className="space-y-4">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        {[
          { label: isAr ? 'الكل' : 'Total',        value: tasks.length,             cls: 'text-foreground' },
          { label: t('published'),                  value: published,                cls: 'text-[hsl(var(--success))]' },
          { label: t('unpublished'),                value: tasks.length - published, cls: 'text-[hsl(var(--warning))]' },
        ].map(c => (
          <div key={c.label} className="bg-card border border-border rounded-2xl px-3 py-3 text-center shadow-[0_1px_2px_rgba(0,0,0,0.05)]">
            <p className={`text-2xl font-bold leading-none ${c.cls}`}>{loading ? '–' : c.value}</p>
            <p className="text-[11px] text-muted-foreground mt-1.5 truncate">{c.label}</p>
          </div>
        ))}
      </div>

      <SearchBar
        value={search}
        onChange={setSearch}
        placeholder={isAr ? 'ابحث في القراءات...' : 'Search readings...'}
        clearLabel={isAr ? 'مسح البحث' : 'Clear search'}
        onFilter={() => setSheetOpen(true)}
        filterCount={sheetCount}
        filterLabel={t('filter')}
      />

      <Segmented
        label={t('published')}
        value={filters.published}
        onChange={v => setFilter('published', v)}
        options={[
          { key: 'all', label: isAr ? 'الكل' : 'All' },
          { key: 'yes', label: t('published') },
          { key: 'no',  label: t('unpublished') },
        ]}
      />

      {hasActiveFilters && (
        <div className="flex items-center justify-between px-1">
          <p className="text-xs text-muted-foreground">
            {filtered.length} / {tasks.length} {isAr ? 'نتيجة' : 'results'}
          </p>
          <button type="button" onClick={clearAll} className="text-xs font-bold text-primary flex items-center gap-1 active:scale-95">
            <X size={13} />{isAr ? 'مسح الفلاتر' : 'Clear filters'}
          </button>
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
          Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />)
        ) : filtered.length === 0 ? (
          <EmptyState icon={ListChecks} text={hasActiveFilters ? (isAr ? 'لا توجد نتائج مطابقة' : 'No matching results') : t('no_tasks')} />
        ) : filtered.map(task => {
          const title = isAr && task.title_ar ? task.title_ar : task.title;
          const sub   = isAr ? (task.title_ar ? task.title : '') : task.title_ar;
          return (
            <article key={task.id} className="bg-card border border-border rounded-2xl p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.05)] motion-safe:animate-tab-in">
              <div className="flex items-start gap-3">
                <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  task.is_published ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                }`}>
                  <BookOpen size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-[0.95rem] leading-snug text-foreground line-clamp-2">{title}</h3>
                  {sub && <p className="text-xs text-muted-foreground truncate mt-0.5" dir="auto">{sub}</p>}
                </div>
                <div className="flex items-center gap-1 -me-1 shrink-0">
                  <Link
                    to={`/admin/upload?edit=${task.id}`}
                    aria-label={t('edit')}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground active:bg-accent active:scale-90 transition-transform"
                  >
                    <Pencil size={16} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    aria-label={t('delete')}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-muted-foreground active:bg-destructive/10 active:text-destructive active:scale-90 transition-transform"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Schedule (tap to change) */}
              <button
                type="button"
                onClick={() => { setEditingId(task.id); setEditSchedule(toLocalInput(task.scheduled_at)); }}
                className="mt-3 w-full h-10 px-3 rounded-xl bg-muted/60 flex items-center gap-2 text-sm text-foreground active:scale-[0.98] transition-transform"
              >
                <CalendarClock size={16} className="text-primary shrink-0" />
                <span className="truncate">{task.scheduled_at ? fmt(task.scheduled_at) : (isAr ? 'بدون موعد' : 'Not scheduled')}</span>
                <Pencil size={13} className="ms-auto text-muted-foreground shrink-0" />
              </button>

              {/* Quick toggles */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <TogglePill
                  on={!!task.is_published}
                  onClick={() => toggle(task.id, 'is_published', task.is_published)}
                  onLabel={t('published')} offLabel={t('unpublished')} icon={Globe}
                />
                <TogglePill
                  on={!!task.auto_schedule}
                  onClick={() => toggle(task.id, 'auto_schedule', task.auto_schedule)}
                  onLabel={isAr ? 'نشر تلقائي' : 'Auto publish'} icon={Zap} tone="primary"
                />
                <TogglePill
                  on={!!task.requires_previous}
                  onClick={() => toggle(task.id, 'requires_previous', task.requires_previous)}
                  onLabel={isAr ? 'تتطلب السابقة' : 'Needs previous'} icon={Link2} tone="primary"
                />
                <span className="h-8 px-3 rounded-full text-xs font-bold bg-muted text-muted-foreground inline-flex items-center gap-1.5">
                  <HelpCircle size={13} />{task.question_count || 0} {isAr ? 'سؤال' : 'Q'}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      <Fab to="/admin/upload" icon={Plus} label={t('upload_task')} />

      {/* Filters */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={t('filter')}>
        <div className="p-4 space-y-4">
          <SheetField label={isAr ? 'نشر تلقائي' : 'Auto publish'}>
            <Segmented options={yesNo} value={filters.auto} onChange={v => setFilter('auto', v)} />
          </SheetField>
          <SheetField label={isAr ? 'تتطلب إكمال السابقة' : 'Requires previous'}>
            <Segmented options={yesNo} value={filters.requires} onChange={v => setFilter('requires', v)} />
          </SheetField>
          <SheetButtons
            onClear={() => { setFilter('auto', 'all'); setFilter('requires', 'all'); }}
            onDone={() => setSheetOpen(false)}
            clearLabel={isAr ? 'مسح' : 'Clear'}
            doneLabel={isAr ? 'تم' : 'Done'}
          />
        </div>
      </BottomSheet>

      {/* Change schedule */}
      <BottomSheet open={!!editing} onClose={() => setEditingId(null)} title={isAr ? 'موعد النشر' : 'Publish time'}>
        <form className="p-4 space-y-4" onSubmit={e => { e.preventDefault(); saveSchedule(editingId); }}>
          {editing && (
            <p className="text-sm font-semibold text-foreground line-clamp-2">
              {isAr && editing.title_ar ? editing.title_ar : editing.title}
            </p>
          )}
          <Input
            type="datetime-local"
            value={editSchedule}
            onChange={e => setEditSchedule(e.target.value)}
            className="h-12 rounded-xl"
          />
          <SheetButtons
            onClear={() => setEditSchedule('')}
            clearLabel={isAr ? 'بدون موعد' : 'No date'}
            doneLabel={t('save_changes')}
          />
        </form>
      </BottomSheet>
    </div>
  );
}
