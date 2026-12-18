import { Link } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';

// Phone/tablet building blocks shared by the admin screens.

/** Rounded search field with an optional filter button (badge = active filter count). */
export function SearchBar({ value, onChange, placeholder, onFilter, filterCount = 0, filterLabel, clearLabel, onSubmit }) {
  return (
    <div className="flex items-center gap-2">
      <form
        onSubmit={e => { e.preventDefault(); onSubmit?.(); }}
        className="flex-1 min-w-0 flex items-center gap-2 h-12 bg-card border border-border rounded-2xl px-4 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15 transition-shadow"
      >
        <Search size={18} className="text-muted-foreground shrink-0" />
        <input
          type="search"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          enterKeyHint="search"
          className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        {value && (
          <button
            type="button"
            onClick={() => { onChange(''); }}
            aria-label={clearLabel}
            className="w-7 h-7 rounded-full bg-muted flex items-center justify-center shrink-0 active:scale-90"
          >
            <X size={14} />
          </button>
        )}
      </form>
      {onFilter && (
        <button
          type="button"
          onClick={onFilter}
          aria-label={filterLabel}
          className={`relative w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 active:scale-90 transition-transform ${
            filterCount ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border'
          }`}
        >
          <SlidersHorizontal size={19} />
          {filterCount > 0 && (
            <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[hsl(var(--warning))] text-white text-[11px] font-bold flex items-center justify-center">
              {filterCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
}

/** iOS-style segmented control. options: [{ key, label, count? }] */
export function Segmented({ options, value, onChange, label }) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="grid gap-1 p-1 rounded-2xl bg-muted"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(o => {
        const active = value === o.key;
        return (
          <button
            key={o.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.key)}
            className={`h-10 rounded-xl text-sm flex items-center justify-center gap-1.5 transition-all duration-200 active:scale-95 min-w-0 ${
              active ? 'bg-card text-foreground font-bold shadow-sm' : 'text-muted-foreground font-medium'
            }`}
          >
            <span className="truncate">{o.label}</span>
            {o.count !== undefined && (
              <span className={`text-[11px] rounded-full px-1.5 min-w-[1.3rem] ${active ? 'bg-primary/10 text-primary' : 'bg-background/60'}`}>
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Labelled segmented control for a filter sheet. */
export function SheetField({ label, children }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground mb-1.5 px-1">{label}</p>
      {children}
    </div>
  );
}

/** "Clear" + "Done" buttons at the bottom of a filter sheet. */
export function SheetButtons({ onClear, onDone, clearLabel, doneLabel, doneDisabled }) {
  return (
    <div className="flex gap-3 pt-1">
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="flex-1 h-12 rounded-xl border border-border font-semibold text-foreground active:scale-95 transition-transform"
        >
          {clearLabel}
        </button>
      )}
      <button
        type={onDone ? 'button' : 'submit'}
        onClick={onDone}
        disabled={doneDisabled}
        className="flex-[2] h-12 rounded-xl bg-primary text-primary-foreground font-bold active:scale-95 transition-transform disabled:opacity-60"
      >
        {doneLabel}
      </button>
    </div>
  );
}

/**
 * Floating action button above the tab bar (e.g. "+ Upload reading").
 * Give `to` for a link or `onClick` for an action.
 */
export function Fab({ to, onClick, icon: Icon, label }) {
  const cls =
    'fixed z-30 end-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] h-14 ps-4 pe-5 rounded-2xl bg-primary text-primary-foreground font-bold flex items-center gap-2 shadow-[0_10px_24px_-8px_rgba(90,30,45,0.55)] active:scale-95 transition-transform motion-safe:animate-pop';
  const body = <><Icon size={21} strokeWidth={2.4} /><span className="text-[0.95rem]">{label}</span></>;
  return (
    <>
      {/* Room under the last card so the button never covers it */}
      <div aria-hidden="true" className="h-16" />
      {to
        ? <Link to={to} className={cls}>{body}</Link>
        : <button type="button" onClick={onClick} className={cls}>{body}</button>}
    </>
  );
}

/** Small pill that shows an on/off state and flips it on tap. */
export function TogglePill({ on, onClick, onLabel, offLabel, icon: Icon, tone = 'success' }) {
  const onCls = {
    success: 'bg-[hsl(var(--success)/0.12)] text-[hsl(var(--success))] border-[hsl(var(--success)/0.3)]',
    primary: 'bg-primary/10 text-primary border-primary/30',
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`h-8 px-3 rounded-full text-xs font-bold border inline-flex items-center gap-1.5 active:scale-90 transition-all ${
        on ? onCls : 'bg-transparent text-muted-foreground border-border'
      }`}
    >
      {Icon && <Icon size={13} />}
      {on ? onLabel : (offLabel ?? onLabel)}
    </button>
  );
}

/** Small round avatar with the user's first letter. */
export function Avatar({ name, size = 'w-10 h-10 text-sm' }) {
  return (
    <span className={`${size} rounded-full bg-primary/10 text-primary border border-primary/20 font-semibold flex items-center justify-center shrink-0`}>
      {name?.[0]?.toUpperCase() || '?'}
    </span>
  );
}

export function CardSkeleton() {
  return (
    <div className="bg-card border border-border rounded-2xl p-3.5 animate-pulse space-y-3" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-muted shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-2/3 rounded-full bg-muted" />
          <div className="h-2.5 w-1/3 rounded-full bg-muted" />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="h-7 w-20 rounded-full bg-muted" />
        <div className="h-7 w-16 rounded-full bg-muted" />
      </div>
    </div>
  );
}

/** Friendly empty state. */
export function EmptyState({ icon: Icon, text }) {
  return (
    <div className="text-center py-14 text-muted-foreground">
      <span className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
        <Icon size={26} className="opacity-60" />
      </span>
      <p className="text-sm">{text}</p>
    </div>
  );
}
