"use client";

import { useMemo } from "react";
import { calcAll, unlockAt, type CityResult, type IncentiveStatus, type Plan } from "@/lib/calc";
import { STATES, STATUS_TEXT, type PolicyStatus } from "@/lib/data/states";
import { money } from "@/lib/format";
import { Card, PanelHeader, SourceChips, StatusPill, TeamSize } from "./ui";

const POLICY_STYLE: Record<PolicyStatus, string> = {
  notified: "bg-ok-soft text-ok ring-ok/30",
  partial: "bg-warn-soft text-warn ring-warn/30",
  thin: "bg-neutral-soft text-neutral ring-slate-300",
  draft: "bg-neutral-soft text-neutral ring-slate-300",
};

const RANK: IncentiveStatus[] = ["applied", "estimate", "ineligible", "unverified", "draft", "elsewhere", "notmodeled"];

/** The smallest team size at which one of this city's incentives starts to count, if a bigger team would unlock one. */
function nextUnlock(r: CityResult, plan: Plan): number | null {
  const at = r.incentives.items
    .filter((i) => i.status === "ineligible")
    .map((i) => unlockAt(r.city, plan, i.label))
    .filter((n): n is number => n !== null);
  return at.length ? Math.min(...at) : null;
}

const LEGEND: Record<PolicyStatus, string> = { notified: "Notified", partial: "Partial", thin: "Terms unverified", draft: "Draft" };

export default function IncentivesPanel({ plan, update }: { plan: Plan; update: (p: Partial<Plan>) => void }) {
  const rows = useMemo(() => calcAll({ ...plan, includeTier2: true, rank: "y3" }).sort((a, b) => b.incentives.y1 - a.incentives.y1), [plan]);
  return (
    <div>
      <PanelHeader eyebrow="State GCC policies · as published" title="State incentives and their conditions">
        Ten states target about 1,380 new GCCs and 1.18 million jobs by 2029–31 <SourceChips ids={["S11"]} />, while the market adds roughly 55–100 a year <SourceChips ids={["S9"]} />. Thresholds differ by state, and several headline incentives exclude the metros where most GCCs go.
      </PanelHeader>

      <Card className="mb-6 overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-100 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">What you qualify for at {plan.n} engineers</h3>
          <div className="w-full sm:w-80">
            <TeamSize id="team-size-incentives" value={plan.n} onChange={(v) => update({ n: v })} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[13px]">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">City</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Best status</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Main reason</th>
                <th scope="col" className="px-3 py-2.5 font-medium">Qualifies from</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Year one</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const best = [...r.incentives.items].sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status))[0];
                const counted = r.incentives.items.filter((i) => i.y1 > 0 && (i.status === "applied" || i.status === "estimate"));
                // When more than one incentive adds up to the total, name each part so the sum is checkable.
                const reason =
                  counted.length > 1
                    ? `${counted.map((i) => `${i.label.split(/[:,]/)[0].trim()} ${money(i.y1)}`).join(" + ")}.${best?.status === "estimate" ? " Estimates: eligibility thresholds were not in the sources checked." : ""}`
                    : best?.note;
                const at = counted.length ? null : nextUnlock(r, plan);
                return (
                  <tr key={r.city.id}>
                    <th scope="row" className="px-5 py-3 font-medium text-slate-900">
                      {r.city.name}
                      <span className="block text-xs font-normal text-slate-600">{r.city.state}</span>
                    </th>
                    <td className="px-3 py-3">{best && <StatusPill status={best.status} needs={best.status === "ineligible" && at ? at - plan.n : null} />}</td>
                    <td className="max-w-md px-3 py-3 text-slate-700">{reason}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-800 tabular">{counted.length ? "Counted now" : at ? `${at} people` : "Not available"}</td>
                    <td className="px-5 py-3 text-right font-medium text-slate-900 tabular">{money(r.incentives.y1)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
        {(Object.keys(STATUS_TEXT) as PolicyStatus[]).map((k) => (
          <span key={k} className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${POLICY_STYLE[k]}`}>{LEGEND[k]}</span>
            {STATUS_TEXT[k]}
          </span>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {STATES.map((s) => (
          <Card key={s.name} className="flex flex-col gap-3 p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{s.name}</h3>
                <p className="text-xs text-slate-600">{s.cities}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${POLICY_STYLE[s.status]}`}>{s.statusLabel}</span>
            </div>
            {s.targets.length > 0 && (
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                {s.targets.map(([v, l]) => (
                  <span key={l}>
                    <b className="font-semibold text-slate-800 tabular">{v}</b> {l}
                  </span>
                ))}
              </div>
            )}
            <ul className="flex list-disc flex-col gap-1 pl-4 text-[13px] text-slate-700 marker:text-slate-400">
              {s.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
            <p className="mt-auto rounded-lg bg-slate-50 p-3 text-[13px] leading-relaxed text-slate-700">
              <b className="font-semibold text-slate-900">Conditions: </b>
              {s.catch} <SourceChips ids={s.src} />
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
