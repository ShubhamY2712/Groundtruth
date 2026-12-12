"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { calcAll, recommendModel, readiness, unlockAt, type CityResult, type IncentiveStatus, type Plan } from "@/lib/calc";
import { money } from "@/lib/format";
import { memoText } from "@/lib/memo";
import type { TabId } from "./App";
import IndiaMap from "./IndiaMap";
import { AssumptionChip, Card, ConflictChip, Drawer, EstimateChip, PanelHeader, Segmented, Slider, SourceChip, SourceChips, StatusPill, TeamSize } from "./ui";

type Props = { plan: Plan; update: (p: Partial<Plan>) => void; goTab: (t: TabId) => void };
type View = "bars" | "table" | "map";

const horizonWord = (plan: Plan) => (plan.horizon === "y1" ? "year-one" : "3-year");
const net = (r: CityResult, plan: Plan) => (plan.horizon === "y1" ? r.y1 : r.y3);

export default function PlanPanel({ plan, update, goTab }: Props) {
  const rows = useMemo(() => calcAll(plan), [plan]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [view, setView] = useState<View>("bars");
  const change = useRankChanges(rows);
  const openRow = rows.find((r) => r.city.id === openId) ?? null;

  const heading =
    view === "map" ? "Year-one cost per engineer, by city" : plan.rank === "pool" ? "Cities ranked by talent depth" : `Cities ranked by ${horizonWord(plan)} net cost`;

  return (
    <div>
      <PanelHeader eyebrow="For first-time GCC teams · 10–500 people" title="Where should your first India centre go, and what will it really cost?">
        Set your team size. Groundtruth ranks cities by fully-loaded cost, counts only the state incentives you qualify for, and links every number to its source.
      </PanelHeader>

      <AnswerCard plan={plan} rows={rows} onOpen={setOpenId} />

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ScenarioBar plan={plan} update={update} />
          <Readout plan={plan} rows={rows} />

          <section aria-labelledby="ranking-heading">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 id="ranking-heading" className="text-base font-semibold text-slate-900">
                  {heading}
                </h3>
                <p className="text-[13px] text-slate-600">
                  {view === "map"
                    ? "Bubble size shows the known GCC count. Darker bubbles cost more per engineer in year one."
                    : `Net of the incentives you qualify for, for ${plan.n} engineers. Select a city for the breakdown.`}
                </p>
              </div>
              <div className="w-56">
                <Segmented
                  label="Show ranking as"
                  value={view}
                  onChange={setView}
                  options={[
                    { value: "bars", label: "Bars" },
                    { value: "table", label: "Table" },
                    { value: "map", label: "Map" },
                  ]}
                />
              </div>
            </div>
            <p className="sr-only" aria-live="polite">
              {change.msg}
            </p>
            {view === "bars" && <CityBars rows={rows} plan={plan} change={change} onOpen={setOpenId} />}
            {view === "table" && <CityTable rows={rows} plan={plan} onOpen={setOpenId} />}
            {view === "map" && <IndiaMap rows={rows} plan={plan} />}
          </section>

          <div className="grid gap-5 md:grid-cols-2">
            <ModelCard n={plan.n} goTab={goTab} />
            <MemoCard plan={plan} rows={rows} />
          </div>
        </div>

        <Assumptions plan={plan} update={update} />
      </div>

      <Drawer
        open={Boolean(openRow)}
        onClose={() => setOpenId(null)}
        wide
        title={
          openRow && (
            <>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                {openRow.city.tier === 2 ? "Tier-2 city" : "Metro"} · {openRow.city.state}
              </p>
              <h3 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">{openRow.city.name}</h3>
            </>
          )
        }
      >
        {openRow && <CityDetail r={openRow} plan={plan} />}
      </Drawer>
    </div>
  );
}

/* ---------- Answer first ---------- */

/** What a city's incentives come to at this team size, in words: counted, estimated, unlocks at N, or none. */
function incentiveSummary(r: CityResult, plan: Plan): { status: IncentiveStatus; needs: number | null; text: string } {
  const counted = r.incentives.items.filter((i) => (i.status === "applied" || i.status === "estimate") && i.y1 > 0);
  if (counted.length) {
    const est = counted.every((i) => i.status === "estimate");
    return { status: est ? "estimate" : "applied", needs: null, text: `${money(r.incentives.y1)} off year one${est ? ", estimated" : ""}` };
  }
  const unlocks = r.incentives.items
    .filter((i) => i.status === "ineligible")
    .map((i) => unlockAt(r.city, plan, i.label))
    .filter((n): n is number => n !== null);
  if (unlocks.length) {
    const at = Math.min(...unlocks);
    return { status: "ineligible", needs: at - plan.n, text: `State support starts at ${at} people` };
  }
  return { status: "ineligible", needs: null, text: "No state incentive for this setup" };
}

function AnswerCard({ plan, rows, onOpen }: { plan: Plan; rows: CityResult[]; onOpen: (id: string) => void }) {
  const top = rows.slice(0, 3);
  if (!top.length) return null;
  const sen = Math.round((plan.n * plan.senior) / 100);
  const by = plan.rank === "pool" ? "talent depth" : `${horizonWord(plan)} net cost`;
  return (
    <section aria-labelledby="answer-heading" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 id="answer-heading" className="text-base font-semibold text-slate-900">
        Best fit for {plan.n} engineers, by {by}
      </h3>
      <ol className="mt-4 grid gap-3 md:grid-cols-3">
        {top.map((r, i) => {
          const inc = incentiveSummary(r, plan);
          return (
            <li key={r.city.id}>
              <button
                type="button"
                onClick={() => onOpen(r.city.id)}
                className={`flex h-full w-full flex-col gap-3 rounded-xl border p-4 text-left transition-colors duration-[var(--motion-press)] hover:border-brand-600 ${i === 0 ? "border-brand-900/40 bg-brand-50/60" : "border-slate-200 bg-white"}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-semibold text-slate-900">
                    <span className="mr-1.5 text-sm font-medium text-slate-600 tabular">{i + 1}.</span>
                    {r.city.name}
                  </span>
                  <span className="truncate text-xs text-slate-600">{r.city.tier === 2 ? "Tier 2 · " : ""}{r.city.state}</span>
                </span>
                <span className="flex items-end justify-between gap-3">
                  <span>
                    <span className="block text-xs text-slate-600">{plan.horizon === "y1" ? "Year one, net" : "3 years, net"}</span>
                    <span className="block text-[28px] font-semibold leading-tight tracking-tight text-slate-900 tabular">{money(net(r, plan))}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-xs text-slate-600">{plan.horizon === "y1" ? "3 years" : "Year one"}</span>
                    <span className="block text-[15px] font-medium text-slate-800 tabular">{money(plan.horizon === "y1" ? r.y3 : r.y1)}</span>
                  </span>
                </span>
                <span className="flex flex-col items-start gap-1">
                  <StatusPill status={inc.status} needs={inc.needs} />
                  <span className="text-[13px] text-slate-700">{inc.text}</span>
                </span>
                {r.payEstimated && <span className="text-xs text-warn">Pay is estimated from the nearest metro</span>}
              </button>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-[13px] leading-relaxed text-slate-600">
        Assumes {sen} senior engineers, {plan.overhead}% employer on-costs, {plan.sqft} sq ft a seat and {plan.rentSrc === "kf" ? "Knight Frank" : "CRE Matrix"} rents
        {plan.includeTier2 ? `, with tier-2 pay ${plan.payDiscount}% below the nearest metro` : ""}. Reaching operational readiness takes {readiness(plan.n).label} in any of these cities.
      </p>
    </section>
  );
}

function ScenarioBar({ plan, update }: { plan: Plan; update: (p: Partial<Plan>) => void }) {
  const [edit, setEdit] = useState(false);
  return (
    <Card className="p-4">
      <button type="button" aria-expanded={edit} onClick={() => setEdit(!edit)} className="flex w-full items-center justify-between gap-3 text-left text-[15px] sm:hidden">
        <span className="font-medium text-slate-900 tabular">
          {plan.n} engineers · {plan.horizon === "y1" ? "Year one" : "3 years"} · {plan.rank === "pool" ? "Talent depth" : "Net cost"}
        </span>
        <span className="text-[13px] font-medium text-brand-600">{edit ? "Done" : "Edit"}</span>
      </button>
      <div className={`${edit ? "mt-4 grid" : "hidden"} gap-4 sm:mt-0 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end xl:grid-cols-[minmax(0,1fr)_auto_auto]`}>
        <TeamSize value={plan.n} onChange={(v) => update({ n: v })} />
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-slate-700">Horizon</span>
          <Segmented label="Horizon" value={plan.horizon} onChange={(v) => update({ horizon: v })} options={[{ value: "y1", label: "Year one" }, { value: "y3", label: "3 years" }]} />
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium text-slate-700">Rank by</span>
          <Segmented label="Rank cities by" value={plan.rank} onChange={(v) => update({ rank: v })} options={[{ value: "y3", label: "Net cost" }, { value: "pool", label: "Talent depth" }]} />
        </div>
      </div>
    </Card>
  );
}

function Readout({ plan, rows }: { plan: Plan; rows: CityResult[] }) {
  const byNet = [...rows].sort((a, b) => net(a, plan) - net(b, plan));
  const metros = byNet.filter((r) => r.city.tier === 1);
  if (!metros.length) return null;
  const best = byNet[0];
  const cheap = metros[0];
  const dear = metros[metros.length - 1];
  const share = (r: CityResult) => Math.round((r.talent / r.gross) * 100);
  const [lo, hi] = [Math.min(share(cheap), share(dear)), Math.max(share(cheap), share(dear))];
  const applied = rows.filter((r) => r.incentives.items.some((i) => i.status === "applied"));
  const estimated = rows.filter((r) => r.incentives.items.some((i) => i.status === "estimate") && !applied.includes(r));
  const caveat = best.payEstimated
    ? `${best.city.name}'s pay is an estimate, ${plan.payDiscount}% below the nearest metro, because no source publishes tier-2 pay by role.`
    : "Office rent sources disagree by up to 37% for the same quarter. Switch the rent source under Assumptions to see how much it moves.";
  return (
    <Card className="p-5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600">Readout</h3>
      <ul className="mt-3 flex flex-col gap-2.5 text-[15px] leading-relaxed text-slate-800">
        <li>
          <b className="font-semibold">{best.city.name}</b> costs the least over {plan.horizon === "y1" ? "year one" : "3 years"} at <b className="font-semibold tabular">{money(net(best, plan))}</b>.
          {best !== cheap && <> The cheapest metro is {cheap.city.name} at <span className="tabular">{money(net(cheap, plan))}</span>.</>} {dear.city.name} costs{" "}
          <span className="tabular">{(net(dear, plan) / net(cheap, plan)).toFixed(1)}×</span> as much as {cheap.city.name}. Talent is {lo === hi ? `about ${lo}` : `${lo}–${hi}`}% of the bill, so pay matters far more than rent.
        </li>
        <li>
          {applied.length > 0 ? (
            <>
              You qualify for state incentives in <b className="font-semibold">{applied.map((r) => r.city.name).join(", ")}</b>.
            </>
          ) : (
            <>
              At {plan.n} people you qualify for <b className="font-semibold">no confirmed state incentive</b>
              {estimated.length ? " (Gujarat's are estimates with unverified thresholds)" : ""}.{plan.n < 100 && " Maharashtra and Beyond Bengaluru support start at 100."}
            </>
          )}
        </li>
        <li className="text-slate-700">{caveat}</li>
      </ul>
    </Card>
  );
}

/* ---------- Ranking ---------- */

type Change = { moves: Record<string, number>; newly: string[]; tick: number; msg: string };

/** Notes which cities moved, and which newly qualify, after a setting changes, so the reader sees cause and effect. */
function useRankChanges(rows: CityResult[]): Change {
  const prev = useRef<{ order: string[]; q: Set<string> } | null>(null);
  const [change, setChange] = useState<Change>({ moves: {}, newly: [], tick: 0, msg: "" });
  useEffect(() => {
    const order = rows.map((r) => r.city.id);
    const q = new Set(rows.filter((r) => r.incentives.items.some((i) => i.status === "applied")).map((r) => r.city.id));
    const p = prev.current;
    prev.current = { order, q };
    if (!p) return;
    const moves: Record<string, number> = {};
    order.forEach((id, i) => {
      const j = p.order.indexOf(id);
      if (j >= 0 && j !== i) moves[id] = j - i;
    });
    const newly = [...q].filter((id) => !p.q.has(id));
    if (!Object.keys(moves).length && !newly.length) return;
    const name = (id: string) => rows.find((r) => r.city.id === id)!.city.name;
    const moved = Object.entries(moves)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .slice(0, 3)
      .map(([id, d]) => `${name(id)} moved ${d > 0 ? "up" : "down"} ${Math.abs(d)}`);
    const msg = ["Ranking updated.", ...moved.map((m) => `${m}.`), ...newly.map((id) => `${name(id)} now qualifies for a state incentive.`)].join(" ");
    // Deferred so the ranking paints first and the cue arrives with it.
    const t1 = window.setTimeout(() => setChange((c) => ({ moves, newly, tick: c.tick + 1, msg })), 0);
    const t2 = window.setTimeout(() => setChange((c) => ({ ...c, moves: {}, newly: [] })), 4000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [rows]);
  return change;
}

/** Round axis steps in rupees: 1, 2, 2.5 or 5 times a power of ten. */
function ticks(max: number): number[] {
  const raw = max / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) out.push(v);
  return out;
}

function parts(r: CityResult, plan: Plan) {
  const k = plan.horizon === "y1" ? 1 : 3;
  const talent = r.talent * k;
  const space = r.space * k;
  const inc = plan.horizon === "y1" ? r.incentives.y1 : r.incentives.y3;
  const incOnSpace = Math.min(inc, space);
  return { talent, space, inc, gross: talent + space, talentNet: talent - (inc - incOnSpace), spaceNet: space - incOnSpace };
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
      <span className="flex items-center gap-1.5">
        <i className="inline-block size-3 rounded-sm bg-talent" />
        Talent
      </span>
      <span className="flex items-center gap-1.5">
        <i className="inline-block size-3 rounded-sm bg-office" />
        Office
      </span>
      <span className="flex items-center gap-1.5">
        <i className="hatch inline-block size-3 rounded-sm" />
        Incentive, subtracted
      </span>
    </div>
  );
}

function CityBars({ rows, plan, change, onOpen }: { rows: CityResult[]; plan: Plan; change: Change; onOpen: (id: string) => void }) {
  const max = Math.max(...rows.map((r) => parts(r, plan).gross));
  const axis = ticks(max);
  const top = axis[axis.length - 1];
  const w = (v: number) => `${(Math.max(0, v) / top) * 100}%`;
  const grid = "grid grid-cols-[24px_minmax(0,1fr)_112px_16px] items-center gap-x-3 sm:grid-cols-[28px_150px_minmax(0,1fr)_120px_16px]";
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 px-4 py-2.5">
        <Legend />
      </div>
      <ol className="divide-y divide-slate-100">
        {rows.map((r, i) => {
          const p = parts(r, plan);
          const moved = change.moves[r.city.id];
          const isNew = change.newly.includes(r.city.id);
          return (
            <li key={r.city.id} className="relative">
              {(moved || isNew) && <span key={change.tick} className="anim-moved pointer-events-none absolute inset-0" aria-hidden="true" />}
              <button type="button" onClick={() => onOpen(r.city.id)} className={`${grid} relative w-full gap-y-2 px-4 py-3 text-left transition-colors duration-[var(--motion-press)] hover:bg-slate-50`}>
                <span className="text-xs font-medium text-slate-600 tabular">{String(i + 1).padStart(2, "0")}</span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                    {r.city.name}
                    {r.city.tier === 2 && <span className="whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">Tier 2</span>}
                    {moved ? (
                      <span className="text-xs font-semibold text-slate-700 tabular">
                        {moved > 0 ? "▲" : "▼"}
                        {Math.abs(moved)}
                        <span className="sr-only">{moved > 0 ? " places up" : " places down"}</span>
                      </span>
                    ) : null}
                    {isNew && <StatusPill status="applied" />}
                  </span>
                  <span className="block truncate text-xs text-slate-600">{r.city.state}</span>
                </span>
                <span className="col-span-3 col-start-2 row-start-2 flex h-4 gap-[2px] sm:col-span-1 sm:col-start-3 sm:row-start-1" aria-hidden="true">
                  <span className="h-full rounded-l-sm bg-talent transition-[width] duration-[var(--motion-rank)] ease-[var(--ease-standard)]" style={{ width: w(p.talentNet) }} />
                  <span className="h-full bg-office transition-[width] duration-[var(--motion-rank)] ease-[var(--ease-standard)]" style={{ width: w(p.spaceNet) }} />
                  {p.inc > 0 && <span className="hatch h-full rounded-r-sm transition-[width] duration-[var(--motion-rank)] ease-[var(--ease-standard)]" style={{ width: w(p.inc) }} />}
                </span>
                <span className="text-right text-sm font-semibold text-slate-900 tabular">
                  {money(net(r, plan))}
                  <span className="block text-xs font-normal text-slate-600">{p.inc > 0 ? `−${money(p.inc)} ${plan.horizon === "y1" ? "in yr 1" : "over 3 yrs"}` : plan.horizon === "y1" ? `3 yr ${money(r.y3)}` : `yr 1 ${money(r.y1)}`}</span>
                </span>
                <svg className="size-4 text-slate-600" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </li>
          );
        })}
      </ol>
      <div className={`${grid} hidden border-t border-slate-100 px-4 pt-2 pb-3 sm:grid`} aria-hidden="true">
        <span />
        <span className="text-xs text-slate-600">{plan.horizon === "y1" ? "Year one" : "3 years"}, ₹</span>
        <span className="relative h-4">
          {axis.map((t) => (
            <span key={t} className="absolute top-0 -translate-x-1/2 text-xs text-slate-600 tabular" style={{ left: `${(t / top) * 100}%` }}>
              {t === 0 ? "0" : money(t).replace("₹", "")}
            </span>
          ))}
        </span>
        <span />
        <span />
      </div>
    </Card>
  );
}

function CityTable({ rows, plan, onOpen }: { rows: CityResult[]; plan: Plan; onOpen: (id: string) => void }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-[13px]">
        <caption className="sr-only">
          Cities ranked for {plan.n} engineers, with talent, office and incentive costs in year one, and net cost for year one and three years.
        </caption>
        <thead className="bg-slate-50 text-xs text-slate-600">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">#</th>
            <th scope="col" className="px-3 py-2.5 font-medium">City</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Talent, yr 1</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Office, yr 1</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Incentives, yr 1</th>
            <th scope="col" className="px-3 py-2.5 text-right font-medium">Net, yr 1</th>
            <th scope="col" className="px-4 py-2.5 text-right font-medium">Net, 3 yrs</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((r, i) => (
            <tr key={r.city.id} className="h-10">
              <td className="px-4 text-slate-600 tabular">{i + 1}</td>
              <th scope="row" className="px-3 font-medium">
                <button type="button" onClick={() => onOpen(r.city.id)} className="text-left text-slate-900 underline decoration-slate-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-600">
                  {r.city.name}
                </button>
                {r.payEstimated && <EstimateChip />}
              </th>
              <td className="px-3 text-right text-slate-800 tabular">{money(r.talent)}</td>
              <td className="px-3 text-right text-slate-800 tabular">{money(r.space)}</td>
              <td className="px-3 text-right text-slate-800 tabular">{r.incentives.y1 ? `−${money(r.incentives.y1)}` : "0"}</td>
              <td className={`px-3 text-right tabular ${plan.horizon === "y1" ? "font-semibold text-slate-900" : "text-slate-800"}`}>{money(r.y1)}</td>
              <td className={`px-4 text-right tabular ${plan.horizon === "y3" ? "font-semibold text-slate-900" : "text-slate-800"}`}>{money(r.y3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

/* ---------- City breakdown ---------- */

function Row({ label, value, strong, sub }: { label: ReactNode; value: string; strong?: boolean; sub?: boolean }) {
  return (
    <div className={`flex items-start justify-between gap-3 py-1.5 text-[13px] ${strong ? "border-t border-slate-300 pt-2 font-semibold text-slate-900" : "border-b border-dashed border-slate-200"}`}>
      <span className={strong ? "" : sub ? "text-slate-700" : "text-slate-700"}>{label}</span>
      <span className={`whitespace-nowrap tabular ${strong ? "" : "text-slate-900"}`}>{value}</span>
    </div>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1">
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-600">{title}</h4>
      {children}
    </section>
  );
}

function CityDetail({ r, plan }: { r: CityResult; plan: Plan }) {
  const c = r.city;
  const rentGap = r.rentAlt ? Math.round((Math.abs(r.rentAlt - r.rent) / Math.min(r.rentAlt, r.rent)) * 100) : 0;
  const rentSrc = c.rent ? (plan.rentSrc === "kf" ? "S4" : c.rent.altSrc) : plan.rentSrc === "kf" ? "S4" : "S5";
  const otherName = plan.rentSrc === "kf" ? "CRE Matrix" : "Knight Frank";
  const altSpace = r.rentAlt !== null ? plan.n * plan.sqft * r.rentAlt * 12 : 0;
  return (
    <div className="flex flex-col gap-6 px-5 py-5">
      <Block title="Cost that adds up · year one">
        <Row label={`Salaries (${r.nJun} engineers + ${r.nSen} senior)`} value={money(r.salary)} />
        <Row label={<>Employer on-costs, {plan.overhead}% <AssumptionChip /></>} value={money(r.talent - r.salary)} />
        <Row label={<>Office at ₹{r.rent}/sq ft a month {r.rentEstimated ? <EstimateChip /> : <SourceChip id={rentSrc} />}</>} value={money(r.space)} />
        <Row label="Gross cost" value={money(r.gross)} strong />
        <Row label="Incentives you qualify for" value={r.incentives.y1 ? `−${money(r.incentives.y1)}` : "0"} />
        <Row label="Net, year one" value={money(r.y1)} strong />
        <div className="mt-1 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-xs text-slate-600">Per engineer, year one</p>
            <p className="text-[15px] font-semibold text-slate-900 tabular">{money(r.perHead)}</p>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-xs text-slate-600">Net over 3 years</p>
            <p className="text-[15px] font-semibold text-slate-900 tabular">{money(r.y3)}</p>
          </div>
        </div>
      </Block>

      {r.rentAlt !== null && !r.rentEstimated && (
        <section className={`rounded-lg p-3.5 text-[13px] leading-relaxed ${rentGap > 15 ? "bg-danger-soft text-slate-800" : "bg-slate-50 text-slate-700"}`}>
          <h4 className="mb-1 flex items-center text-xs font-semibold uppercase tracking-wider text-slate-700">
            Sources disagree {rentGap > 15 && <ConflictChip>{rentGap}% apart</ConflictChip>}
          </h4>
          {otherName} puts office rent at <b className="font-semibold tabular">₹{r.rentAlt}/sq ft</b>, against the ₹{r.rent} used above{rentGap <= 15 ? ` (${rentGap}% apart)` : ""}. Using it would make the office line{" "}
          <b className="font-semibold tabular">{money(altSpace)}</b>. This is shown apart because it is an alternative, not a cost to add. Switch the rent source under Assumptions to use it.
        </section>
      )}

      <Block title={`Incentives that subtract · ${c.state}`}>
        <div className="flex flex-col gap-3">
          {r.incentives.items.map((it) => {
            const at = it.status === "ineligible" ? unlockAt(c, plan, it.label) : null;
            return (
              <div key={it.label} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-start gap-2">
                  <StatusPill status={it.status} needs={at ? at - plan.n : null} />
                  <span className="text-[13px] font-medium leading-snug text-slate-900">
                    {it.label} <SourceChips ids={it.src} />
                  </span>
                </div>
                <p className="text-[13px] leading-relaxed text-slate-600">{it.note}</p>
              </div>
            );
          })}
        </div>
      </Block>

      <Block title="Talent and peers">
        <Row label={<>Engineer median pay {r.payEstimated ? <EstimateChip /> : <SourceChip id="S2" />}</>} value={`₹${r.swe} L`} />
        <Row label="Senior (6+ yrs) median pay" value={`₹${r.seniorPay} L`} />
        <Row label="Professionals tracked" value={c.pool ? `${c.pool}M` : "not published"} />
        <Row label={<>GCCs here {c.gccs && <SourceChip id={c.gccs.src} />}</>} value={c.gccs?.label ?? "not published"} />
        <p className="mt-2 text-[13px] leading-relaxed text-slate-600">
          {c.peers.length ? (
            <>
              Peers: <span className="font-medium text-slate-800">{c.peers.join(", ")}</span> <SourceChip id={c.tier === 2 ? "S7" : "S10"} />
            </>
          ) : (
            "No named peers in our sample yet."
          )}
        </p>
        {r.payEstimated && <p className="text-[13px] leading-relaxed text-warn">Pay is estimated: nearest-metro median minus {plan.payDiscount}%. No source publishes tier-2 pay by role.</p>}
        {c.note && <p className="text-[13px] leading-relaxed text-slate-600">{c.note}</p>}
      </Block>
    </div>
  );
}

/* ---------- Assumptions, setup model, memo ---------- */

function Assumptions({ plan, update }: { plan: Plan; update: (p: Partial<Plan>) => void }) {
  return (
    <Card className="flex flex-col gap-5 p-5 lg:sticky lg:top-28">
      <div>
        <h3 className="text-base font-semibold text-slate-900">Assumptions</h3>
        <p className="mt-0.5 text-[13px] text-slate-600">Dashed chips mark assumptions you can change.</p>
      </div>
      <Slider
        id="senior"
        label="Senior share (6+ yrs)"
        value={plan.senior}
        min={0}
        max={80}
        step={5}
        display={`${plan.senior}%`}
        onChange={(v) => update({ senior: v })}
        hint={
          <>
            City pay medians from Flexiple&apos;s talent graph <SourceChip id="S2" />
          </>
        }
      />
      <Slider id="overhead" label="Employer on-costs" value={plan.overhead} min={0} max={30} step={1} display={`${plan.overhead}%`} onChange={(v) => update({ overhead: v })} hint={<>PF, gratuity, insurance on top of salary <AssumptionChip /></>} />
      <Slider id="sqft" label="Office space per seat" value={plan.sqft} min={60} max={160} step={5} display={`${plan.sqft} sq ft`} onChange={(v) => update({ sqft: v })} hint={<>Leasable area per person <AssumptionChip /></>} />
      <div className="flex flex-col gap-1.5">
        <span className="text-[13px] font-medium text-slate-700">Office rent source</span>
        <Segmented label="Rent source" value={plan.rentSrc} onChange={(v) => update({ rentSrc: v })} options={[{ value: "kf", label: "Knight Frank" }, { value: "alt", label: "CRE Matrix" }]} />
        <p className="text-xs text-slate-600">
          Both Q1 2026. They disagree by up to 37% <ConflictChip />
        </p>
      </div>
      <hr className="border-slate-200" />
      <label className="flex items-start gap-2.5 text-[13px] text-slate-700" htmlFor="t2">
        <input id="t2" type="checkbox" checked={plan.includeTier2} onChange={(e) => update({ includeTier2: e.target.checked })} className="mt-0.5 size-4 accent-brand-900" />
        <span>
          <span className="font-medium">Include tier-2 cities</span>
          <span className="block text-xs text-slate-600">Mysuru, Coimbatore, Ahmedabad, Nagpur, Indore</span>
        </span>
      </label>
      {plan.includeTier2 && (
        <div className="flex flex-col gap-4 rounded-lg bg-slate-50 p-3">
          <Slider
            id="pd"
            label="Tier-2 pay discount"
            value={plan.payDiscount}
            min={0}
            max={40}
            step={5}
            display={`${plan.payDiscount}%`}
            onChange={(v) => update({ payDiscount: v })}
            hint={
              <>
                vs nearest metro. Sources say 15–35% <SourceChips ids={["S26", "S8"]} /> <AssumptionChip />
              </>
            }
          />
          <Slider
            id="rd"
            label="Tier-2 rent discount"
            value={plan.rentDiscount}
            min={0}
            max={60}
            step={5}
            display={`${plan.rentDiscount}%`}
            onChange={(v) => update({ rentDiscount: v })}
            hint={
              <>
                Source says 35–50% <SourceChip id="S28" /> <AssumptionChip />
              </>
            }
          />
        </div>
      )}
      <label className="flex items-start gap-2.5 text-[13px] text-slate-700" htmlFor="g2000">
        <input id="g2000" type="checkbox" checked={plan.g2000} onChange={(e) => update({ g2000: e.target.checked })} className="mt-0.5 size-4 accent-brand-900" />
        <span>
          <span className="font-medium">Parent is Forbes Global 2000 or Fortune 1000</span>
          <span className="block text-xs text-slate-600">Unlocks Tamil Nadu&apos;s payroll subsidy at 200+ jobs</span>
        </span>
      </label>
    </Card>
  );
}

function ModelCard({ n, goTab }: { n: number; goTab: (t: TabId) => void }) {
  const m = recommendModel(n);
  return (
    <Card className="flex flex-col gap-3 p-5">
      <h3 className="text-base font-semibold text-slate-900">Setup model</h3>
      <p className="text-[15px] font-medium text-slate-900">{m.title}.</p>
      <p className="text-[13px] leading-relaxed text-slate-600">
        {m.why} <SourceChips ids={m.src} />
      </p>
      <div className="flex flex-col">
        <Row label={<>Time to operational readiness <SourceChip id="S19" /></>} value={readiness(n).label} />
        <Row label="Notice periods to plan around" value="60–90 days" />
      </div>
      <button type="button" onClick={() => goTab("roadmap")} className="mt-1 self-start text-[13px] font-medium text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline">
        See the week-by-week roadmap and break-even →
      </button>
    </Card>
  );
}

function MemoCard({ plan, rows }: { plan: Plan; rows: CityResult[] }) {
  const memo = useMemo(() => memoText(plan, rows), [plan, rows]);
  const [msg, setMsg] = useState<string | null>(null);
  const say = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 2200);
  };
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      say(done);
    } catch {
      say("Copy failed. Select the text instead.");
    }
  };
  const download = () => {
    const blob = new Blob([memo], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gcc-plan-${plan.n}-engineers.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    say("Downloaded");
  };
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-5">
      <h3 className="text-base font-semibold text-slate-900">Board memo and share link</h3>
      <p className="text-[13px] text-slate-600">A Markdown summary of this plan with sources, and a link that reopens this exact scenario.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => copy(memo, "Memo copied")} className="rounded-lg bg-brand-900 px-3.5 py-2 text-[13px] font-medium text-on-brand shadow-sm hover:bg-brand-950">
          Copy memo
        </button>
        <button type="button" onClick={download} className="rounded-lg border border-slate-300 px-3.5 py-2 text-[13px] font-medium text-slate-800 hover:bg-slate-50">
          Download .md
        </button>
        <button type="button" onClick={() => copy(window.location.href, "Link copied")} className="rounded-lg border border-slate-300 px-3.5 py-2 text-[13px] font-medium text-slate-800 hover:bg-slate-50">
          Copy scenario link
        </button>
      </div>
      <p className="h-4 text-xs font-medium text-ok" aria-live="polite">
        {msg}
      </p>
      <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
        <MemoPreview text={memo} />
      </div>
      <details className="text-[13px] text-slate-600">
        <summary className="cursor-pointer">Show the Markdown</summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap text-slate-700">{memo}</pre>
      </details>
    </Card>
  );
}

/** Renders the memo's own small Markdown subset (headings, bullets, one table) so readers see it as the board will. */
function MemoPreview({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith("# ")) blocks.push(<h4 key={i} className="text-base font-semibold text-slate-900">{line.slice(2)}</h4>);
    else if (line.startsWith("## ")) blocks.push(<h5 key={i} className="mt-2 text-[13px] font-semibold text-slate-900">{line.slice(3)}</h5>);
    else if (line.startsWith("- ")) {
      const items: string[] = [];
      while (i < lines.length && lines[i].startsWith("- ")) items.push(lines[i++].slice(2));
      i--;
      blocks.push(
        <ul key={i} className="list-disc space-y-0.5 pl-4">
          {items.map((t) => <li key={t}>{t}</li>)}
        </ul>,
      );
    } else if (line.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].startsWith("|")) rows.push(lines[i++].split("|").slice(1, -1).map((c) => c.trim()));
      i--;
      const [head, , ...body] = rows;
      blocks.push(
        <table key={i} className="w-full text-left tabular">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600">{head.map((h) => <th key={h} scope="col" className="py-1 pr-2 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {body.map((r) => (
              <tr key={r[1]} className="border-b border-slate-100">{r.map((c, j) => <td key={j} className="py-1 pr-2">{c}</td>)}</tr>
            ))}
          </tbody>
        </table>,
      );
    } else if (line.trim()) blocks.push(<p key={i}>{line}</p>);
  }
  return <div className="flex flex-col gap-2 text-xs leading-relaxed text-slate-700">{blocks}</div>;
}
