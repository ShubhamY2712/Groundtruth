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
        className={`ml-1 inline-flex items-center rounded border px-1.5 py-0.5 align-[1px] font-mono text-[10.5px] leading-none transition hover:border-brand-500 hover:text-brand-600 ${at ? "border-brand-500 bg-white text-brand-600" : "border-slate-200 bg-slate-50 text-slate-500"}`}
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
          className="z-30 block rounded-lg border border-slate-200 bg-white p-3 text-left font-sans text-[13px] leading-snug font-normal tracking-normal normal-case text-slate-700 shadow-lg"
        >
          <span className="block font-mono text-[11px] text-slate-500">{id}</span>
          <span className="mt-0.5 block font-medium text-slate-900">{s.title}</span>
          {flag && <span className="mt-1 block text-xs text-amber-700">{flag}</span>}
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
  return <span className="ml-1 inline-flex items-center rounded border border-dashed border-slate-400 px-1.5 py-0.5 align-[1px] font-mono text-[10.5px] leading-none text-slate-500">{children}</span>;
}

export function ConflictChip({ children = "conflict" }: { children?: ReactNode }) {
  return <span className="ml-1 inline-flex items-center whitespace-nowrap rounded bg-rose-50 px-1.5 py-0.5 align-[1px] font-mono text-[10.5px] font-medium leading-none text-rose-600">{children}</span>;
}

export function EstimateChip() {
  return <span className="ml-1 inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 align-[1px] font-mono text-[10.5px] font-medium leading-none text-amber-700">est.</span>;
}

const STATUS_STYLE: Record<IncentiveStatus, string> = {
  applied: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  estimate: "bg-amber-50 text-amber-700 ring-amber-200",
  ineligible: "bg-orange-50 text-orange-700 ring-orange-200",
  elsewhere: "bg-slate-100 text-slate-600 ring-slate-200",
  notmodeled: "bg-slate-100 text-slate-600 ring-slate-200",
  draft: "bg-slate-100 text-slate-600 ring-slate-200",
  unverified: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function StatusPill({ status }: { status: IncentiveStatus }) {
  return <span className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/[0.03] ${className}`}>{children}</div>;
}

export function PanelHeader({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 max-w-3xl">
      <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">{eyebrow}</p>
      <h2 className="mt-1.5 text-balance text-2xl font-semibold tracking-tight text-slate-900 sm:text-[28px]">{title}</h2>
      {children && <div className="mt-2 text-[15px] leading-relaxed text-slate-600">{children}</div>}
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
          className={`flex-1 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition ${o.value === value ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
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
        <output htmlFor={id} className="font-mono text-[13px] font-medium text-brand-600 tabular">
          {display}
        </output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
      {hint && <p className="text-xs leading-relaxed text-slate-500">{hint}</p>}
    </div>
  );
}
