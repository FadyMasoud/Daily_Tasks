import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ChevronLeft, ChevronRight, CheckCircle, Clock, Lock, CalendarDays, ArrowLeft, ArrowRight } from 'lucide-react';
import useMediaQuery from '../../hooks/useMediaQuery';
import { useToast } from '../../components/ui/toast';
import { useOnTasksChanged } from '../../hooks/useAppSettings';

const DAYS_AR    = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const DAYS_EN    = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const MONTHS_AR  = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const MONTHS_EN  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
// Short weekday names for the phone grid
const DAYS_AR_SHORT = ['أحد','اثنين','ثلاثاء','أربعاء','خميس','جمعة','سبت'];
const DAYS_EN_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

export default function UserCalendar() {
  const { i18n } = useTranslation();
  const navigate  = useNavigate();
  const { toast } = useToast();
  const isAr      = i18n.language === 'ar';
  const isLargeScreen = useMediaQuery('(min-width: 1024px)');

  const today = new Date();
  const [year,        setYear]        = useState(today.getFullYear());
  const [month,       setMonth]       = useState(today.getMonth());
  const [tasks,       setTasks]       = useState([]);
  const [selectedDay, setSelectedDay] = useState(today.getDate());
  const [loading,     setLoading]     = useState(true);

  const DAYS   = isAr ? DAYS_AR   : DAYS_EN;
  const MONTHS = isAr ? MONTHS_AR : MONTHS_EN;

  const load = useCallback(() => {
    axios.get('/api/tasks')
      .then(({ data }) => setTasks(data))
      .catch(() => toast({ title: 'خطأ', variant: 'destructive' }))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  useOnTasksChanged(load);

  const tasksByDate = useMemo(() => {
    const map = {};
    tasks.forEach(task => {
      const raw = task.scheduled_at || task.created_at;
      if (!raw) return;
      const key = raw.slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(task);
    });
    return map;
  }, [tasks]);

  const daysInMonth  = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const pad  = n => String(n).padStart(2, '0');
  const dateStr = d => `${year}-${pad(month + 1)}-${pad(d)}`;

  const prevMonth = () => {
    setSelectedDay(1);
    if (month === 0) { setYear(y => y - 1); setMonth(11); }
    else setMonth(m => m - 1);
  };
  const nextMonth = () => {
    setSelectedDay(1);
    if (month === 11) { setYear(y => y + 1); setMonth(0); }
    else setMonth(m => m + 1);
  };

  const isToday = d =>
    d === today.getDate() &&
    month === today.getMonth() &&
    year  === today.getFullYear();

  const selectedKey   = dateStr(selectedDay);
  const selectedTasks = tasksByDate[selectedKey] || [];

  const goToday = () => {
    setYear(today.getFullYear());
    setMonth(today.getMonth());
    setSelectedDay(today.getDate());
  };

  // ── Phones & tablets: app calendar ──
  if (!isLargeScreen) return (
    <AppCalendar
      isAr={isAr} loading={loading} year={year} month={month} MONTHS={MONTHS}
      daysInMonth={daysInMonth} firstDayOfWeek={firstDayOfWeek} dateStr={dateStr}
      tasksByDate={tasksByDate} selectedDay={selectedDay} setSelectedDay={setSelectedDay}
      isToday={isToday} prevMonth={prevMonth} nextMonth={nextMonth} goToday={goToday}
      selectedTasks={selectedTasks} onOpenTask={task => navigate(`/user/tasks/${task.id}`)}
    />
  );

  if (loading) return <div className="flex items-center justify-center h-screen text-muted-foreground">جاري التحميل...</div>;

  return (
    <div className="flex flex-col lg:flex-row min-h-[600px] lg:h-[calc(100vh-160px)]">

      {/* ── Calendar panel ── */}
      <div className="flex-1 flex flex-col overflow-auto">

        {/* Month / year header */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={isAr ? nextMonth : prevMonth}
            className="p-2 rounded-xl hover:bg-accent transition-colors"
          >
            <ChevronRight size={20} />
          </button>

          <div className="text-center select-none">
            <h2 className="text-2xl font-bold tracking-tight">{MONTHS[month]}</h2>
            {/* Year strip */}
            <div className="flex items-center justify-center gap-2 mt-1">
              <button onClick={() => setYear(y => y - 1)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors px-1">
                {year - 1}
              </button>
              <span className="text-sm font-bold px-2.5 py-0.5 bg-primary text-primary-foreground rounded-full">
                {year}
              </span>
              <button onClick={() => setYear(y => y + 1)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors px-1">
                {year + 1}
              </button>
            </div>
          </div>

          <button
            onClick={isAr ? prevMonth : nextMonth}
            className="p-2 rounded-xl hover:bg-accent transition-colors"
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        {/* Day-of-week headers */}
        <div className="grid grid-cols-7 mb-1">
          {DAYS.map(d => (
            <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-2">
              {isAr ? d.slice(0, 5) : d}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 gap-1 flex-1">
          {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`e${i}`} />)}

          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d        = i + 1;
            const key      = dateStr(d);
            const dayTasks = tasksByDate[key] || [];
            const done     = dayTasks.filter(t => t.submitted).length;
            const pending  = dayTasks.filter(t => !t.submitted && !t.locked).length;
            const sel      = d === selectedDay;
            const tod      = isToday(d);

            return (
              <button
                key={d}
                onClick={() => setSelectedDay(d)}
                className={[
                  'relative flex flex-col items-center justify-start rounded-2xl pt-2 pb-1 px-1 transition-all duration-150 min-h-[52px]',
                  sel
                    ? 'bg-primary text-primary-foreground shadow-lg scale-105 z-10'
                    : tod
                    ? 'ring-2 ring-primary hover:bg-accent'
                    : 'hover:bg-accent',
                ].join(' ')}
              >
                <span className={`text-sm font-semibold leading-none ${tod && !sel ? 'text-primary' : ''}`}>
                  {d}
                </span>
                {dayTasks.length > 0 && (
                  <div className="flex gap-0.5 mt-1.5 flex-wrap justify-center">
                    {done    > 0 && <span className={`w-1.5 h-1.5 rounded-full ${sel ? 'bg-[#7FAB7A]' : 'bg-[#3D6B35]'}`} />}
                    {pending > 0 && <span className={`w-1.5 h-1.5 rounded-full ${sel ? 'bg-[#E8D090]' : 'bg-[#C4963A]'}`} />}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-4 text-xs text-muted-foreground select-none">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#3D6B35] inline-block" />
            {isAr ? 'مكتملة' : 'Completed'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C4963A] inline-block" />
            {isAr ? 'معلقة' : 'Pending'}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full ring-2 ring-primary inline-block" />
            {isAr ? 'اليوم' : 'Today'}
          </span>
        </div>
      </div>

      {/* ── Side panel ── */}
      <div className="w-full lg:w-[300px] border-t lg:border-t-0 lg:border-s border-border flex flex-col bg-card max-h-[500px] lg:max-h-none overflow-hidden">
        {/* Panel header */}
        <div className="px-5 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-2">
            <CalendarDays size={16} className="text-primary" />
            <span className="font-semibold text-sm">
              {MONTHS[month]} {selectedDay}،  {year}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {selectedTasks.length > 0
              ? `${selectedTasks.length} ${isAr ? 'قراءة' : 'task(s)'}`
              : isAr ? 'لا توجد قراءات' : 'No tasks'}
          </p>
        </div>

        {/* Task list */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {selectedTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-center">
              <CalendarDays size={44} className="mb-3 opacity-20" />
              <p className="text-sm">{isAr ? 'لا توجد قراءات في هذا اليوم' : 'No tasks on this day'}</p>
            </div>
          ) : selectedTasks.map(task => (
            <div
              key={task.id}
              onClick={() => !task.locked && !task.submitted && navigate(`/user/tasks/${task.id}`)}
              className={[
                'rounded-xl border p-3.5 transition-all',
                task.submitted
                  ? 'border-[#B8CEB4] bg-[#F0F5EF] dark:bg-[#0E1F0D] dark:border-[#2D4D2A]'
                  : task.locked
                  ? 'border-border bg-muted/20 opacity-60'
                  : 'border-[#E2CC88] bg-[#FDF7E8] dark:bg-[#2B1E00] dark:border-[#604E1A] cursor-pointer hover:shadow-sm hover:-translate-y-0.5',
              ].join(' ')}
            >
              <div className="flex items-start gap-2.5">
                {task.submitted
                  ? <CheckCircle size={15} className="text-[#3D6B35] mt-0.5 shrink-0" />
                  : task.locked
                  ? <Lock        size={15} className="text-muted-foreground mt-0.5 shrink-0" />
                  : <Clock       size={15} className="text-[#A07830] mt-0.5 shrink-0" />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium leading-snug truncate">
                    {isAr && task.title_ar ? task.title_ar : task.title}
                  </p>
                  <p className={`text-xs mt-0.5 ${
                    task.submitted ? 'text-[#3D6B35]' : task.locked ? 'text-muted-foreground' : 'text-[#A07830]'
                  }`}>
                    {task.submitted
                      ? (isAr ? 'مكتملة' : 'Completed')
                      : task.locked
                      ? (isAr ? 'مقفلة' : 'Locked')
                      : (isAr ? 'اضغط للبدء' : 'Tap to start')}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Phone/tablet calendar ─────────────────────────────────────
// Round day buttons, swipe sideways to change month, and the chosen day's
// readings listed underneath as cards with a real button.
function AppCalendar({
  isAr, loading, year, month, MONTHS, daysInMonth, firstDayOfWeek, dateStr,
  tasksByDate, selectedDay, setSelectedDay, isToday, prevMonth, nextMonth, goToday,
  selectedTasks, onOpenTask,
}) {
  const DAYS = isAr ? DAYS_AR_SHORT : DAYS_EN_SHORT;
  const touchX = useRef(null);
  const [swipeDir, setSwipeDir] = useState(0); // restarts the slide animation

  const go = (dir) => { setSwipeDir(d => (Math.abs(d) + 1) * dir); dir > 0 ? nextMonth() : prevMonth(); };
  const onTouchStart = e => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = e => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) < 50) return;
    // Swipe toward the reading direction's end = next month
    const towardStart = isAr ? dx > 0 : dx < 0;
    go(towardStart ? 1 : -1);
  };

  // This month's totals
  let monthDone = 0, monthPending = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    (tasksByDate[dateStr(d)] || []).forEach(t => { if (t.submitted) monthDone++; else if (!t.locked) monthPending++; });
  }

  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;
  const Arrow = isAr ? ArrowLeft : ArrowRight;
  const selectedDate = new Date(year, month, selectedDay);
  const navBtn = 'w-10 h-10 rounded-full bg-muted flex items-center justify-center text-foreground active:scale-90 transition-transform';

  return (
    <div className="space-y-4">
      <section className="bg-card border border-border rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.06)] p-3">
        {/* Month header */}
        <div className="flex items-center gap-2 px-1 pb-3">
          <button onClick={() => go(-1)} aria-label={isAr ? 'الشهر السابق' : 'Previous month'} className={navBtn}>
            <PrevIcon size={20} />
          </button>
          <div className="flex-1 text-center select-none">
            <h2 className="text-xl font-extrabold leading-tight">{MONTHS[month]}</h2>
            <p className="text-xs text-muted-foreground font-semibold">{year}</p>
          </div>
          <button onClick={() => go(1)} aria-label={isAr ? 'الشهر التالي' : 'Next month'} className={navBtn}>
            <NextIcon size={20} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 px-1 pb-3">
          <div className="flex gap-2 text-xs font-semibold">
            <span className="flex items-center gap-1.5 rounded-full bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))] px-2.5 py-1">
              <span className="w-2 h-2 rounded-full bg-[#3D6B35]" />{monthDone} {isAr ? 'مكتملة' : 'done'}
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-[hsl(var(--warning)/0.14)] text-[hsl(var(--warning))] px-2.5 py-1">
              <span className="w-2 h-2 rounded-full bg-[#C4963A]" />{monthPending} {isAr ? 'معلقة' : 'pending'}
            </span>
          </div>
          <button
            onClick={goToday}
            className="h-8 px-3.5 rounded-full border border-primary/40 text-primary text-xs font-bold active:scale-95 transition-transform"
          >
            {isAr ? 'اليوم' : 'Today'}
          </button>
        </div>

        {/* Weekdays */}
        <div className="grid grid-cols-7 border-t border-border pt-2">
          {DAYS.map(d => (
            <div key={d} className="text-center text-[11px] font-bold text-muted-foreground py-1.5 truncate">{d}</div>
          ))}
        </div>

        {/* Days (swipe to change month) */}
        <div
          key={`${year}-${month}-${swipeDir}`}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          className="grid grid-cols-7 gap-y-1 motion-safe:animate-tab-in touch-pan-y"
        >
          {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`e${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d = i + 1;
            const dayTasks = tasksByDate[dateStr(d)] || [];
            const done     = dayTasks.some(t => t.submitted);
            const pending  = dayTasks.some(t => !t.submitted && !t.locked);
            const sel = d === selectedDay;
            const tod = isToday(d);
            return (
              <button
                key={d}
                onClick={() => setSelectedDay(d)}
                aria-pressed={sel}
                aria-label={`${d} ${MONTHS[month]}${dayTasks.length ? ` — ${dayTasks.length}` : ''}`}
                className="flex flex-col items-center py-0.5 active:scale-90 transition-transform"
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-[15px] font-semibold transition-colors ${
                    sel ? 'bg-primary text-primary-foreground shadow-md'
                      : tod ? 'ring-2 ring-primary text-primary font-extrabold'
                      : 'text-foreground'
                  }`}
                >
                  {d}
                </span>
                <span className="h-2 flex items-center gap-0.5 mt-0.5">
                  {done    && <span className="w-1.5 h-1.5 rounded-full bg-[#3D6B35]" />}
                  {pending && <span className="w-1.5 h-1.5 rounded-full bg-[#C4963A]" />}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Selected day's readings */}
      <section>
        <div className="flex items-baseline justify-between px-1 mb-2">
          <h3 className="font-bold text-foreground">
            {selectedDate.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' })}
          </h3>
          <span className="text-xs text-muted-foreground">
            {selectedTasks.length > 0 ? `${selectedTasks.length} ${isAr ? 'قراءة' : 'reading(s)'}` : ''}
          </span>
        </div>

        {loading ? (
          <div className="h-24 rounded-2xl bg-muted animate-pulse" />
        ) : selectedTasks.length === 0 ? (
          <div className="bg-card border border-dashed border-border rounded-2xl py-10 text-center text-muted-foreground">
            <CalendarDays size={40} className="mx-auto mb-2 opacity-25" />
            <p className="text-sm">{isAr ? 'لا توجد قراءات في هذا اليوم' : 'No readings on this day'}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {selectedTasks.map(task => {
              const title = isAr && task.title_ar ? task.title_ar : task.title;
              const st = task.submitted
                ? { icon: <CheckCircle size={18} />, circle: 'bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))]', text: isAr ? 'مكتملة' : 'Completed', textCls: 'text-[hsl(var(--success))]' }
                : task.locked
                ? { icon: <Lock size={17} />, circle: 'bg-muted text-muted-foreground', text: isAr ? 'مقفلة — أكمل السابقة أولاً' : 'Locked — finish the previous one', textCls: 'text-muted-foreground' }
                : { icon: <Clock size={17} />, circle: 'bg-[hsl(var(--warning)/0.14)] text-[hsl(var(--warning))]', text: isAr ? 'لم تبدأ بعد' : 'Not started', textCls: 'text-[hsl(var(--warning))]' };
              const canStart = !task.submitted && !task.locked;
              return (
                <article key={task.id} className="bg-card border border-border rounded-2xl p-3.5 flex items-center gap-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)] motion-safe:animate-tab-in">
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${st.circle}`}>{st.icon}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[0.95rem] leading-snug truncate">{title}</p>
                    <p className={`text-xs mt-0.5 ${st.textCls}`}>{st.text}</p>
                  </div>
                  {canStart && (
                    <button
                      onClick={() => onOpenTask(task)}
                      className="h-10 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform"
                    >
                      {isAr ? 'ابدأ' : 'Start'}<Arrow size={16} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
