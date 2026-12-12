"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_PLAN, type Plan } from "@/lib/calc";
import { CONFLICTS } from "@/lib/data/conflicts";
import { FACTS } from "@/lib/data/facts";
import { sourceList, type SourceId } from "@/lib/data/sources";
import { SITE } from "@/lib/site";
import { Drawer, SourceNavContext } from "./ui";
import PlanPanel from "./PlanPanel";
import RoadmapPanel from "./RoadmapPanel";
import IncentivesPanel from "./IncentivesPanel";
import SourcesPanel from "./SourcesPanel";
import ProvidersPanel from "./ProvidersPanel";
import AskPanel from "./AskPanel";

const TABS = [
  { id: "plan", label: "Plan" },
  { id: "roadmap", label: "Roadmap" },
  { id: "incentives", label: "State incentives" },
  { id: "sources", label: "Where sources disagree" },
  { id: "providers", label: "Providers" },
] as const;
export type TabId = (typeof TABS)[number]["id"];

/** Plan fields kept in the URL so a scenario can be shared as a link. */
const PARAMS: [keyof Plan, string][] = [
  ["n", "n"],
  ["senior", "s"],
  ["overhead", "oc"],
  ["sqft", "sq"],
  ["rentSrc", "rent"],
  ["g2000", "g2k"],
  ["payDiscount", "pd"],
  ["rentDiscount", "rd"],
  ["includeTier2", "t2"],
  ["rank", "rank"],
  ["horizon", "h"],
];

function readUrl(): { plan: Plan; tab: TabId; ask: boolean } {
  const sp = new URLSearchParams(window.location.search);
  const plan: Plan = { ...DEFAULT_PLAN };
  for (const [key, p] of PARAMS) {
    const v = sp.get(p);
    if (v === null) continue;
    const def = DEFAULT_PLAN[key];
    if (typeof def === "number") {
      const num = Number(v);
      if (Number.isFinite(num)) (plan[key] as number) = num;
    } else if (typeof def === "boolean") (plan[key] as boolean) = v === "1";
    else (plan[key] as string) = v;
  }
  plan.n = Math.min(500, Math.max(10, plan.n));
  if (plan.rentSrc !== "kf" && plan.rentSrc !== "alt") plan.rentSrc = "kf";
  if (plan.rank !== "y3" && plan.rank !== "pool") plan.rank = "y3";
  if (plan.horizon !== "y1" && plan.horizon !== "y3") plan.horizon = "y3";
  const t = sp.get("tab");
  const tab = (TABS.find((x) => x.id === t)?.id ?? "plan") as TabId;
  // Ask used to be a tab; old ?tab=ask links now open the Ask drawer over the Plan.
  return { plan, tab, ask: t === "ask" };
}

function urlFor(plan: Plan, tab: TabId): string {
  const sp = new URLSearchParams();
  if (tab !== "plan") sp.set("tab", tab);
  for (const [key, p] of PARAMS) {
    if (plan[key] === DEFAULT_PLAN[key]) continue;
    const v = plan[key];
    sp.set(p, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
  }
  const q = sp.toString();
  return q ? `?${q}` : window.location.pathname;
}

/** Plan edits replace the current history entry (keeping its saved scroll position); tab changes push a new one. */
function writeUrl(plan: Plan, tab: TabId) {
  window.history.replaceState(window.history.state, "", urlFor(plan, tab));
}

/** Runs after React has painted the new tab, so the page is tall enough to scroll to. */
const afterPaint = (fn: () => void) => requestAnimationFrame(() => requestAnimationFrame(fn));

export default function App() {
  const [plan, setPlan] = useState<Plan>(DEFAULT_PLAN);
  const [tab, setTab] = useState<TabId>("plan");
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState<SourceId | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const current = useRef({ plan, tab });
  useEffect(() => {
    current.current = { plan, tab };
  }, [plan, tab]);

  useEffect(() => {
    const s = readUrl();
    setPlan(s.plan);
    setTab(s.tab);
    setAskOpen(s.ask);
    setReady(true);
    // Back and Forward move between tabs, and each tab comes back where you left it.
    window.history.scrollRestoration = "manual";
    const onPop = (e: PopStateEvent) => {
      const next = readUrl();
      setPlan(next.plan);
      setTab(next.tab);
      const y = typeof e.state?.y === "number" ? e.state.y : 0;
      afterPaint(() => window.scrollTo(0, y));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (ready) writeUrl(plan, tab);
  }, [plan, tab, ready]);

  const update = useCallback((patch: Partial<Plan>) => setPlan((p) => ({ ...p, ...patch })), []);

  const goTab = useCallback((id: TabId) => {
    const { plan: p, tab: from } = current.current;
    if (id === from) return;
    window.history.replaceState({ ...window.history.state, y: window.scrollY }, "", window.location.href);
    window.history.pushState({ y: 0 }, "", urlFor(p, id));
    setTab(id);
    window.scrollTo(0, 0);
  }, []);

  const goToSource = useCallback((id: SourceId) => {
    goTab("sources");
    setFlash(id);
    window.setTimeout(() => document.getElementById(`src-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 60);
    window.setTimeout(() => setFlash(null), 2000);
  }, [goTab]);

  const stats = useMemo(() => ({ facts: FACTS.length, sources: sourceList.length, conflicts: CONFLICTS.length }), []);

  return (
    <SourceNavContext.Provider value={goToSource}>
      <a href="#main" className="sr-only rounded-lg bg-brand-900 px-3 py-2 text-sm font-medium text-on-brand focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50">
        Skip to content
      </a>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3.5 pb-2">
            <div className="flex items-center gap-2.5">
              <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
                <rect width="32" height="32" rx="8" fill="var(--color-brand-900)" />
                <path d="M16 7v13M9 20h14M16 20l-5.5 6M16 20l5.5 6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              </svg>
              <span className="text-lg font-semibold tracking-tight">Groundtruth</span>
            </div>
            <span className="hidden text-sm text-slate-600 md:inline">Plan an India GCC on numbers you can trace</span>
            <div className="ml-auto flex items-center gap-3 text-xs text-slate-600">
              <span className="hidden lg:inline">
                Data as of <b className="font-medium text-slate-800">Oct 2026</b> · <b className="font-medium text-slate-800 tabular">{stats.sources}</b> sources ·{" "}
                <button type="button" onClick={() => goTab("sources")} className="underline decoration-slate-300 underline-offset-2 hover:text-brand-700 hover:decoration-brand-600">
                  <b className="font-medium text-slate-800 tabular">{stats.conflicts}</b> conflicts flagged
                </button>
              </span>
              <button type="button" onClick={() => setAskOpen(true)} aria-haspopup="dialog" className="inline-flex items-center gap-1.5 rounded-lg bg-brand-900 px-3 py-1.5 text-[13px] font-medium text-on-brand shadow-sm hover:bg-brand-950">
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M3 3.5h10v7H7.5L4.5 13v-2.5H3z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                </svg>
                Ask
              </button>
              <a href={SITE.repoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50">
                <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
                </svg>
                Code
              </a>
            </div>
          </div>
          <TabBar tab={tab} goTab={goTab} />
        </div>
      </header>

      <main className="mx-auto max-w-7xl scroll-mt-28 px-4 py-8 outline-none sm:px-6" id="main" tabIndex={-1}>
        <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "plan" && <PlanPanel plan={plan} update={update} goTab={goTab} />}
          {tab === "roadmap" && <RoadmapPanel plan={plan} update={update} />}
          {tab === "incentives" && <IncentivesPanel plan={plan} update={update} />}
          {tab === "sources" && <SourcesPanel flash={flash} />}
          {tab === "providers" && <ProvidersPanel />}
        </div>
      </main>

      <Drawer
        open={askOpen}
        onClose={() => setAskOpen(false)}
        title={
          <>
            <p className="text-xs font-semibold text-brand-700">Answers from the sourced dataset</p>
            <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-slate-900">Ask Groundtruth</h2>
          </>
        }
      >
        <AskPanel plan={plan} />
      </Drawer>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs leading-relaxed text-slate-600 sm:px-6">
          <p>
            Groundtruth is a project by {SITE.author}, compiled from public sources in October 2026. Pay medians and GCC counts come from Flexiple&apos;s public GCC pages. Map boundary: Survey of India outline via the DataMeet community (CC BY 4.0).
          </p>
          <p>About: Groundtruth began as a take-home for Flexiple&apos;s AI Product internship and is now developed as an independent project.</p>
          <p>Incentive amounts are indicative, not legal or tax advice. Confirm eligibility with counsel before relying on them.</p>
        </div>
      </footer>
    </SourceNavContext.Provider>
  );
}

/** The section tabs. On narrow screens they scroll sideways, with a fade on any edge that hides more tabs. */
function TabBar({ tab, goTab }: { tab: TabId; goTab: (id: TabId) => void }) {
  const nav = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = nav.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // Keep the selected tab in view, for example after Back lands on a tab that was scrolled off.
  useEffect(() => {
    const el = nav.current;
    const btn = document.getElementById(`tab-${tab}`);
    if (!el || !btn) return;
    if (btn.offsetLeft < el.scrollLeft) el.scrollLeft = btn.offsetLeft - 16;
    else if (btn.offsetLeft + btn.offsetWidth > el.scrollLeft + el.clientWidth) el.scrollLeft = btn.offsetLeft + btn.offsetWidth - el.clientWidth + 16;
    measure();
  }, [tab, measure]);

  return (
    <div className="relative">
      <nav ref={nav} onScroll={measure} role="tablist" aria-label="Sections" className="-mb-px flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => goTab(t.id)}
            className={`whitespace-nowrap border-b-2 px-3 pt-2 pb-2.5 text-sm font-medium transition ${tab === t.id ? "border-brand-900 text-slate-900" : "border-transparent text-slate-600 hover:text-slate-900"}`}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-white to-transparent transition-opacity ${edges.left ? "opacity-100" : "opacity-0"}`} />
      <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-end bg-gradient-to-l from-white via-white/80 to-transparent transition-opacity ${edges.right ? "opacity-100" : "opacity-0"}`}>
        <svg className="size-3.5 text-slate-600" viewBox="0 0 16 16" fill="none">
          <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </div>
  );
}
