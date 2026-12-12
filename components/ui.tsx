"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { SOURCES, type Source, type SourceId } from "@/lib/data/sources";
import { STATUS_LABEL, type IncentiveStatus } from "@/lib/calc";

/** Lets any source chip jump to the source register. */
export const SourceNavContext = createContext<(id: SourceId) => void>(() => {});

const POP_W = 288;

/**
 * A source reference. Clicking it opens a small card with the source's title and link, so the reader
 * can check a number without leaving the page. The register is one more click away.
 * Built from spans so it stays valid inside a paragraph; positioned fixed so card edges never clip it.
 */
export function SourceChip({ id }: { id: SourceId }) {
  const go = useContext(SourceNavContext);
  const s: Source = SOURCES[id];
  const popId = useId();
  const chip = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ top: number; left: number; width: number } | null>(null);

  const close = (refocus = false) => {
    setAt(null);
    if (refocus) chip.current?.focus();
  };

  const open = () => {
    const r = chip.current!.getBoundingClientRect();
    const width = Math.min(POP_W, window.innerWidth - 16);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
    const below = r.bottom + 6;
    // Open upwards when there is no room below.
    const top = below + 150 > window.innerHeight && r.top > 170 ? r.top - 6 - 150 : below;
    setAt({ top, left, width });
  };

  useEffect(() => {
    if (!at) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!chip.current?.contains(t) && !pop.current?.contains(t)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const onMove = () => close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [at]);

  const flag = s.self ? "Published by Flexiple" : s.vendor ? "Published by a company that sells GCC services" : null;

  return (
    <span className="relative">
      <button
        ref={chip}
        type="button"
        onClick={() => (at ? close() : open())}
        aria-expanded={Boolean(at)}
        aria-controls={at ? popId : undefined}
        aria-label={`Source ${id}: ${s.title}`}
        className={`ml-1 inline-flex items-center rounded border px-1.5 py-0.5 align-[1px] font-mono text-xs leading-none transition-colors duration-[var(--motion-press)] hover:border-brand-600 hover:text-brand-700 ${at ? "border-brand-600 bg-white text-brand-700" : "border-slate-300 bg-slate-50 text-slate-600"}`}
      >
        {id}
      </button>
      {at && (
        <span
          ref={pop}
          id={popId}
          role="dialog"
          aria-label={`Source ${id}`}
          style={{ position: "fixed", top: at.top, left: at.left, width: at.width }}
          className="anim-fade z-30 block rounded-lg border border-slate-200 bg-white p-3 text-left font-sans text-[13px] leading-snug font-normal tracking-normal normal-case text-slate-700 shadow-lg"
        >
          <span className="block font-mono text-xs text-slate-600">{id}</span>
          <span className="mt-0.5 block font-medium text-slate-900">{s.title}</span>
          {flag && <span className="mt-1 block text-xs text-warn">{flag}</span>}
          <span className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium">
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 underline-offset-2 hover:underline">
              Open source ↗
            </a>
            <button
              type="button"
              onClick={() => {
                close();
                go(id);
              }}
              className="text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
            >
              See in source register
            </button>
          </span>
        </span>
      )}
    </span>
  );
}

export function SourceChips({ ids }: { ids: SourceId[] }) {
  return (
    <>
      {ids.map((id) => (
        <SourceChip key={id} id={id} />
      ))}
    </>
  );
}

export function AssumptionChip({ children = "assumption" }: { children?: ReactNode }) {
  return <span className="ml-1 inline-flex items-center rounded border border-dashed border-input px-1.5 py-0.5 align-[1px] text-xs leading-none text-slate-600">{children}</span>;
}

export function ConflictChip({ children = "sources disagree" }: { children?: ReactNode }) {
  return (
    <span className="ml-1 inline-flex items-center gap-1 whitespace-nowrap rounded bg-danger-soft px-1.5 py-0.5 align-[1px] text-xs font-medium leading-none text-danger">
      <WarnIcon />
      {children}
    </span>
  );
}

export function EstimateChip() {
  return <span className="ml-1 inline-flex items-center rounded border border-dashed border-warn/60 bg-warn-soft px-1.5 py-0.5 align-[1px] text-xs font-medium leading-none text-warn">est.</span>;
}

function WarnIcon() {
  return (
    <svg className="size-3 shrink-0" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M6 1.2 11 10.4H1z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M6 4.6v2.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="6" cy="8.6" r=".7" fill="currentColor" />
    </svg>
  );
}

type Badge = { label: string; tone: string; shape: ReactNode };

const dot = (inner: ReactNode) => (
  <svg className="size-3 shrink-0" viewBox="0 0 12 12" aria-hidden="true">
    {inner}
  </svg>
);

const SHAPES = {
  counted: dot(
    <>
      <circle cx="6" cy="6" r="5.5" fill="currentColor" />
      <path d="M3.4 6.2 5.2 8 8.6 4.4" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </>,
  ),
  estimate: dot(<circle cx="6" cy="6" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 1.6" />),
  notYet: dot(
    <>
      <circle cx="6" cy="6" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="M6 1.2a4.8 4.8 0 0 1 0 9.6z" fill="currentColor" />
    </>,
  ),
  unverified: dot(
    <>
      <circle cx="6" cy="6" r="4.8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 1.6" />
      <text x="6" y="8.4" textAnchor="middle" fontSize="7" fontWeight="700" fill="currentColor">
        ?
      </text>
    </>,
  ),
  draft: dot(
    <>
      <rect x="1.5" y="1.5" width="9" height="9" rx="1" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M1.5 7.5 7.5 1.5M4.5 10.5l6-6" stroke="currentColor" strokeWidth="1.1" />
    </>,
  ),
  dash: dot(<path d="M2.5 6h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />),
};

function badgeFor(status: IncentiveStatus, needs?: number | null): Badge {
  switch (status) {
    case "applied":
      return { label: "Counted", tone: "bg-ok-soft text-ok ring-1 ring-inset ring-ok/30", shape: SHAPES.counted };
    case "estimate":
      return { label: "Counted, estimate", tone: "border border-dashed border-ok/60 bg-ok-soft text-ok", shape: SHAPES.estimate };
    case "ineligible":
      return needs
        ? { label: `Not yet: needs ${needs} more`, tone: "bg-warn-soft text-warn ring-1 ring-inset ring-warn/30", shape: SHAPES.notYet }
        : { label: "Not eligible", tone: "bg-neutral-soft text-neutral ring-1 ring-inset ring-slate-300", shape: SHAPES.dash };
    case "unverified":
      return { label: "Unverified", tone: "bg-neutral-soft text-neutral ring-1 ring-inset ring-slate-300", shape: SHAPES.unverified };
    case "draft":
      return { label: "Draft", tone: "bg-neutral-soft text-neutral ring-1 ring-inset ring-slate-300", shape: SHAPES.draft };
    case "elsewhere":
      return { label: "Not in this city", tone: "bg-neutral-soft text-neutral ring-1 ring-inset ring-slate-300", shape: SHAPES.dash };
    case "notmodeled":
      return { label: "Not modelled", tone: "bg-neutral-soft text-neutral ring-1 ring-inset ring-slate-300", shape: SHAPES.dash };
  }
}

/** One status vocabulary everywhere: a word, a shape and a colour. `needs` is how many more people would unlock it. */
export function StatusPill({ status, needs }: { status: IncentiveStatus; needs?: number | null }) {
  const b = badgeFor(status, needs);
  return (
    <span title={STATUS_LABEL[status]} className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${b.tone}`}>
      {b.shape}
      {b.label}
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03] ${className}`}>{children}</div>;
}

export function PanelHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 max-w-3xl">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">{eyebrow}</p>
      <h2 className="mt-1.5 text-balance text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">{title}</h2>
      {children && <div className="mt-2 text-base leading-relaxed text-slate-600">{children}</div>}
    </div>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-lg bg-slate-100 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors duration-[var(--motion-press)] ${o.value === value ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:text-slate-900"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
  hint,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
  hint?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-[13px] font-medium text-slate-700">
        {label}
        <output htmlFor={id} className="text-[13px] font-semibold text-brand-900 tabular">
          {display}
        </output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
      {hint && <p className="text-xs leading-relaxed text-slate-600">{hint}</p>}
    </div>
  );
}

/** Team size as a number field and a slider, kept in step. */
export function TeamSize({ value, onChange, id = "team" }: { value: number; onChange: (v: number) => void; id?: string }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = (raw: string) => {
    const v = Number(raw);
    if (!Number.isFinite(v) || raw.trim() === "") return setDraft(String(value));
    const n = Math.min(500, Math.max(10, Math.round(v)));
    setDraft(String(n));
    if (n !== value) onChange(n);
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-slate-700">
        Engineers in year one
      </label>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={10}
          max={500}
          step={5}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit((e.target as HTMLInputElement).value)}
          className="h-10 w-20 rounded-lg border border-input bg-white px-2.5 text-[15px] font-semibold text-slate-900 tabular"
        />
        <input type="range" aria-label="Engineers in year one, slider" min={10} max={500} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-w-0 flex-1" />
      </div>
    </div>
  );
}

/**
 * A side panel on wide screens and a bottom sheet on phones. Children stay mounted while closed,
 * so a conversation or a scroll position survives closing and reopening.
 */
export function Drawer({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const back = useRef<HTMLElement | null>(null);
  // Held in a ref so a parent re-render (a new onClose function) doesn't re-run the open effect and move focus.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement as HTMLElement | null;
    const first = panel.current?.querySelector<HTMLElement>("[data-autofocus]") ?? panel.current;
    first?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !panel.current) return;
      // Keep keyboard focus inside the open panel.
      const f = panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,textarea,select,summary,[tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      back.current?.focus();
    };
  }, [open]);

  return (
    <div hidden={!open}>
      <div className="anim-fade fixed inset-0 z-40 bg-slate-900/30" onClick={onClose} aria-hidden="true" />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`anim-drawer fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-2xl bg-white shadow-2xl outline-none md:inset-y-0 md:right-0 md:left-auto md:max-h-none md:w-full md:rounded-none ${wide ? "md:max-w-2xl" : "md:max-w-xl"}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div id={titleId} className="min-w-0">
            {title}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid size-9 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900">
            <svg className="size-4" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
