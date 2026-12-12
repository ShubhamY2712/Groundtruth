"use client";

import { useEffect, useState } from "react";
import { CONFLICTS } from "@/lib/data/conflicts";
import { sourceList, type SourceId } from "@/lib/data/sources";
import { Card, PanelHeader, SourceChip } from "./ui";

export default function SourcesPanel({ flash }: { flash: SourceId | null }) {
  const [query, setQuery] = useState("");
  const [onlyVendor, setOnlyVendor] = useState(false);
  // A source chip elsewhere jumps here, so clear any search that would hide its row.
  useEffect(() => {
    if (flash) {
      setQuery("");
      setOnlyVendor(false);
    }
  }, [flash]);
  const q = query.trim().toLowerCase();
  const shown = sourceList.filter(([id, s]) => (!onlyVendor || s.vendor) && (!q || id.toLowerCase() === q || s.title.toLowerCase().includes(q)));
  return (
    <div>
      <PanelHeader eyebrow="The information asymmetry, measured" title="Even the basics change depending on who you ask">
        Groundtruth never picks a winner silently. It shows every published value with its date and definition, and the spread between them. Where the planner needs one value, the navy dot marks its default and the reason is stated.
      </PanelHeader>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {CONFLICTS.map((c) => {
          const nums = c.values.map((v) => v.value);
          const lo = Math.min(...nums);
          const hi = Math.max(...nums);
          const spread = hi / lo;
          const pos = (v: number) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
          // Red only where the gap is big enough to change a decision; smaller gaps stay neutral.
          const big = spread > 1.15;
          return (
            <Card key={c.question} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-base font-semibold leading-snug text-slate-900">{c.question}</h3>
                <span className={`shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-medium tabular ${big ? "bg-danger-soft text-danger" : "bg-neutral-soft text-neutral"}`}>
                  {spread >= 1.95 ? `${spread.toFixed(1)}× spread` : `${Math.round((spread - 1) * 100)}% apart`}
                </span>
              </div>
              <div className="relative mx-2 mt-5 h-4" aria-hidden="true">
                <div className={`absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded ${big ? "bg-danger-soft" : "bg-slate-200"}`} />
                {c.values.map((v, i) => (
                  <span
                    key={v.who}
                    className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${big ? "border-danger" : "border-neutral"} ${i === c.pick ? "bg-brand-900 ring-2 ring-white" : "bg-white"}`}
                    style={{ left: `${pos(v.value)}%` }}
                  />
                ))}
              </div>
              <div className="mx-2 mt-1 mb-3 flex justify-between text-xs text-slate-600 tabular" aria-hidden="true">
                <span>{c.values.find((v) => v.value === lo)?.display}</span>
                <span>{c.values.find((v) => v.value === hi)?.display}</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[13px]">
                {c.values.map((v, i) => (
                  <li key={v.who} className="grid grid-cols-[76px_minmax(0,1fr)] gap-2">
                    <b className="font-medium text-slate-900 tabular">{v.display}</b>
                    <span className="text-slate-700">
                      {v.who} <SourceChip id={v.src} />
                      {i === c.pick && <span className="ml-1.5 rounded bg-brand-50 px-1.5 py-0.5 text-xs font-medium text-brand-700">Used by default</span>}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 border-t border-dashed border-slate-200 pt-3 text-[13px] leading-relaxed text-slate-600">{c.why}</p>
            </Card>
          );
        })}
      </div>

      <h3 className="mt-10 text-lg font-semibold tracking-tight text-slate-900">Source register</h3>
      <p className="mt-1 mb-4 text-[13px] text-slate-600">Every chip in Groundtruth links here. Sources with a commercial interest in the answer are marked.</p>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by name or ID, e.g. Knight Frank or S12"
          aria-label="Search the source register"
          className="h-10 w-full max-w-sm rounded-lg border border-input bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500"
        />
        <label className="flex items-center gap-2 text-[13px] text-slate-700">
          <input type="checkbox" checked={onlyVendor} onChange={(e) => setOnlyVendor(e.target.checked)} className="size-4 accent-[var(--color-brand-900)]" />
          Only sources with a commercial interest
        </label>
        <span className="text-xs text-slate-600 tabular" aria-live="polite">
          {shown.length} of {sourceList.length} sources
        </span>
      </div>
      <Card className="p-2">
        {shown.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-600">No source matches that search. Try a publisher name, such as Deloitte, or an ID like S7.</p>}
        <ul className="grid gap-x-8 md:grid-cols-2">
          {shown.map(([id, s]) => (
            <li key={id} id={`src-${id}`} className={`grid grid-cols-[44px_minmax(0,1fr)] gap-2 rounded-md border-b border-slate-100 px-3 py-2.5 text-[13px] transition-colors ${flash === id ? "bg-warn-soft" : ""}`}>
              <span className="pt-0.5 font-mono text-xs text-slate-600">{id}</span>
              <span>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-600">
                  {s.title}
                </a>
                {s.self && <span className="ml-2 rounded bg-brand-50 px-1.5 py-0.5 text-xs font-medium text-brand-700">Flexiple</span>}
                {s.vendor && <span className="ml-2 rounded bg-warn-soft px-1.5 py-0.5 text-xs font-medium text-warn">commercial interest</span>}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
