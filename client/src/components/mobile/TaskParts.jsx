import { useState } from 'react';
import {
  CheckCircle2, Check, Lock, BookOpen, CalendarDays, MessageSquare,
  Search, SlidersHorizontal, X, Eye, ArrowLeft, ArrowRight, Sparkles,
} from 'lucide-react';
import BottomSheet from './BottomSheet';
import { Input } from '../ui/input';

// Phone/tablet building blocks for the Tasks screen.

const shortDate = (d, isAr, withYear = false) =>
  new Date(d).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    day: 'numeric', month: 'short', ...(withYear && { year: 'numeric' }),
  });

// ── Progress ring ────────────────────────────────────────────
function Ring({ pct, size = 64, stroke = 6 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold" dir="ltr">{pct}%</span>
    </div>
  );
}

// ── Progress card + this week's strip ────────────────────────
export function ProgressCard({ stats, isAr }) {
  const { total, completed, week = [] } = stats;
  const pct = total ? Math.round((completed / total) * 100) : 0;
  const message = total === 0
    ? (isAr ? 'ستظهر قراءاتك هنا فور نشرها' : 'Your readings will appear here')
    : pct === 100
    ? (isAr ? 'أحسنت! أكملت كل القراءات' : 'Well done — all readings completed!')
    : (isAr ? 'استمر في التقدم، خطوة بخطوة' : 'Keep going — one step at a time');
  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <section className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground p-4 shadow-[0_10px_24px_-12px_rgba(90,30,45,0.6)]">
      <span aria-hidden="true" className="absolute -top-12 -end-12 w-36 h-36 rounded-full bg-white/[0.07]" />
      <span aria-hidden="true" className="absolute -bottom-16 start-6 w-32 h-32 rounded-full bg-white/[0.05]" />

      <div className="relative flex items-center gap-4">
        <Ring pct={pct} />
        <div className="min-w-0 flex-1">
          <p className="text-xs opacity-80">{isAr ? 'تقدّمك' : 'Your progress'}</p>
          <p className="text-2xl font-bold leading-tight">
            <span dir="ltr" className="inline-block">{completed}<span className="text-sm font-medium opacity-75"> / {total}</span></span>
          </p>
          <p className="text-xs opacity-85 mt-0.5 truncate">{message}</p>
        </div>
      </div>

      {week.length === 7 && (
        <div className="relative mt-4 pt-3 border-t border-white/15">
          <p className="text-[11px] opacity-75 mb-2">{isAr ? 'آخر ٧ أيام' : 'Last 7 days'}</p>
          <ol className="grid grid-cols-7 gap-1">
            {week.map(day => {
              const d = new Date(`${day.date}T00:00:00Z`);
              const allDone = day.total > 0 && day.done === day.total;
              const someLeft = day.total > 0 && !allDone;
              const isToday = day.date === todayKey;
              return (
                <li key={day.date} className="flex flex-col items-center gap-1">
                  <span className={`text-[10px] ${isToday ? 'font-bold opacity-100' : 'opacity-70'}`}>
                    {d.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'narrow', timeZone: 'UTC' })}
                  </span>
                  <span
                    title={`${day.done}/${day.total}`}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                      allDone ? 'bg-primary-foreground text-primary'
                        : someLeft ? 'border border-dashed border-primary-foreground/70'
                        : 'bg-white/10 opacity-60'
                    } ${isToday ? 'ring-2 ring-offset-2 ring-offset-primary ring-primary-foreground/60' : ''}`}
                  >
                    {allDone ? <Check size={14} strokeWidth={3} /> : d.getUTCDate()}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

// ── "Up next" card ───────────────────────────────────────────
export function NextReadingCard({ task, isAr, onStart }) {
  if (!task) return null;
  const title = isAr && task.title_ar ? task.title_ar : task.title;
  const desc  = isAr && task.description_ar ? task.description_ar : task.description;
  const Arrow = isAr ? ArrowLeft : ArrowRight;

  return (
    <section className="bg-card border border-border rounded-3xl p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
      <p className="flex items-center gap-1.5 text-xs font-bold text-primary mb-2">
        <Sparkles size={14} />
        {isAr ? 'قراءتك التالية' : 'Up next'}
      </p>
      <h2 className="text-lg font-bold leading-snug text-foreground line-clamp-2">{title}</h2>
      {desc && <p className="text-sm text-muted-foreground mt-1 line-clamp-1">{desc}</p>}
      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
        {task.scheduled_at && (
          <span className="flex items-center gap-1"><CalendarDays size={13} />{shortDate(task.scheduled_at, isAr)}</span>
        )}
        {task.question_count > 0 && (
          <span className="flex items-center gap-1"><MessageSquare size={13} />{task.question_count} {isAr ? 'سؤال' : 'questions'}</span>
        )}
      </div>
      <button
        type="button"
        onClick={() => onStart(task)}
        className="mt-4 w-full h-12 rounded-2xl bg-primary text-primary-foreground font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.97] transition-transform"
      >
        {isAr ? 'ابدأ القراءة الآن' : 'Start reading now'}
        <Arrow size={18} />
      </button>
    </section>
  );
}

// ── Search + segmented status + date filter sheet ────────────
export function TaskSearch({
  isAr, stats, query, setQuery, statusFilter, setStatusFilter,
  dateFrom, setDateFrom, dateTo, setDateTo,
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const dateCount = [dateFrom, dateTo].filter(Boolean).length;
  const segments = [
    { key: 'all',        label: isAr ? 'الكل' : 'All',            count: stats.total },
    { key: 'incomplete', label: isAr ? 'المتبقية' : 'To do',       count: stats.total - stats.completed },
    { key: 'completed',  label: isAr ? 'المكتملة' : 'Done',        count: stats.completed },
  ];
  const fmt = d => new Date(`${d}T00:00:00`).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { day: 'numeric', month: 'short' });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <label className="flex-1 min-w-0 flex items-center gap-2 h-12 bg-card border border-border rounded-2xl px-4 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15 transition-shadow">
          <Search size={18} className="text-muted-foreground shrink-0" />
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={isAr ? 'ابحث في القراءات...' : 'Search readings...'}
            enterKeyHint="search"
            className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={isAr ? 'مسح البحث' : 'Clear search'}
              className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0 active:scale-90"
            >
              <X size={14} />
            </button>
          )}
        </label>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-label={isAr ? 'تصفية بالتاريخ' : 'Filter by date'}
          className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 active:scale-90 transition-transform ${
            dateCount ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border'
          }`}
        >
          <SlidersHorizontal size={19} />
          {dateCount > 0 && (
            <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[hsl(var(--warning))] text-white text-[11px] font-bold flex items-center justify-center">
              {dateCount}
            </span>
          )}
        </button>
      </div>

      {/* Segmented control */}
      <div role="tablist" aria-label={isAr ? 'الحالة' : 'Status'} className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-muted">
        {segments.map(sg => {
          const active = statusFilter === sg.key;
          return (
            <button
              key={sg.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(sg.key)}
              className={`h-10 rounded-xl text-sm flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-95 ${
                active ? 'bg-card text-foreground font-bold shadow-sm' : 'text-muted-foreground font-medium'
              }`}
            >
              {sg.label}
              <span className={`text-[11px] rounded-full px-1.5 min-w-[1.3rem] ${active ? 'bg-primary/10 text-primary' : 'bg-background/60'}`}>
                {sg.count}
              </span>
            </button>
          );
        })}
      </div>

      {dateCount > 0 && (
        <button
          type="button"
          onClick={() => { setDateFrom(''); setDateTo(''); }}
          className="h-9 px-3 rounded-full text-sm font-semibold border border-primary/30 bg-primary/10 text-primary inline-flex items-center gap-1.5 active:scale-95"
        >
          <CalendarDays size={14} />
          {dateFrom ? fmt(dateFrom) : '…'} – {dateTo ? fmt(dateTo) : '…'}
          <X size={14} />
        </button>
      )}

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={isAr ? 'تصفية بالتاريخ' : 'Filter by date'}>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground block mb-1.5">{isAr ? 'من تاريخ' : 'From'}</span>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-12 rounded-xl" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-muted-foreground block mb-1.5">{isAr ? 'إلى تاريخ' : 'To'}</span>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-12 rounded-xl" />
            </label>
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => { setDateFrom(''); setDateTo(''); }}
              className="flex-1 h-12 rounded-xl border border-border font-semibold text-foreground active:scale-95 transition-transform"
            >
              {isAr ? 'مسح' : 'Clear'}
            </button>
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="flex-[2] h-12 rounded-xl bg-primary text-primary-foreground font-bold active:scale-95 transition-transform"
            >
              {isAr ? 'تم' : 'Done'}
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

// ── Compact task card: tap anywhere, plus a clear action button ──
export function AppTaskCard({ task, isAr, t, onOpen }) {
  const title = isAr && task.title_ar ? task.title_ar : task.title;
  const desc  = isAr && task.description_ar ? task.description_ar : task.description;

  const st = task.locked
    ? { tile: 'bg-muted text-muted-foreground', icon: <Lock size={18} />, label: t('locked'), labelCls: 'text-muted-foreground',
        btn: 'bg-muted text-muted-foreground', btnIcon: <Lock size={14} />, btnLabel: isAr ? 'مقفلة' : 'Locked' }
    : task.submitted
    ? { tile: 'bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]', icon: <CheckCircle2 size={19} />, label: t('completed'), labelCls: 'text-[hsl(var(--success))]',
        btn: 'bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]', btnIcon: <Eye size={15} />, btnLabel: isAr ? 'إجاباتك' : 'Answers' }
    : { tile: 'bg-primary/10 text-primary', icon: <BookOpen size={18} />, label: t('pending'), labelCls: 'text-[hsl(var(--warning))]',
        btn: 'bg-primary text-primary-foreground shadow-sm', btnIcon: null, btnLabel: isAr ? 'ابدأ' : 'Start' };

  const open = () => { if (!task.locked) onOpen(task); };

  return (
    <article
      onClick={open}
      className={`bg-card border border-border rounded-2xl p-3.5 flex items-center gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)] motion-safe:animate-tab-in transition-transform ${
        task.locked ? 'opacity-65' : 'active:scale-[0.98]'
      }`}
    >
      <span className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${st.tile}`}>{st.icon}</span>

      <div className="min-w-0 flex-1">
        <h3 className="font-bold text-[0.95rem] leading-snug text-foreground truncate">{title}</h3>
        {desc && <p className="text-xs text-muted-foreground truncate mt-0.5">{desc}</p>}
        <p className="flex items-center gap-1.5 text-[11px] mt-1 text-muted-foreground">
          <span className={`font-bold ${st.labelCls}`}>{st.label}</span>
          {task.scheduled_at && <><span aria-hidden="true">·</span><span>{shortDate(task.scheduled_at, isAr)}</span></>}
          {task.question_count > 0 && <><span aria-hidden="true">·</span><span>{task.question_count} {isAr ? 'سؤال' : 'Q'}</span></>}
        </p>
      </div>

      <button
        type="button"
        onClick={e => { e.stopPropagation(); open(); }}
        disabled={task.locked}
        className={`h-9 px-3.5 rounded-full text-xs font-bold flex items-center gap-1 shrink-0 active:scale-90 transition-transform ${st.btn}`}
      >
        {st.btnIcon}{st.btnLabel}
      </button>
    </article>
  );
}

export function TaskSkeleton() {
  return (
    <div className="bg-card border border-border rounded-2xl p-3.5 flex items-center gap-3 animate-pulse" aria-hidden="true">
      <div className="w-11 h-11 rounded-xl bg-muted shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-2/3 rounded-full bg-muted" />
        <div className="h-2.5 w-1/3 rounded-full bg-muted" />
      </div>
      <div className="w-16 h-9 rounded-full bg-muted" />
    </div>
  );
}
