"use client";

import { useEffect, useRef, useState } from "react";
import { answerQuestion, SUGGESTED_QUESTIONS, type Answer } from "@/lib/ask";
import type { Plan } from "@/lib/calc";
import { Card, SourceChips } from "./ui";

type Turn = { id: number; question: string; result: Answer; ai?: { text: string; model: string } | null; aiState: "off" | "loading" | "done" | "error"; aiError?: number };

export default function AskPanel({ plan }: { plan: Plan }) {
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [ai, setAi] = useState<{ enabled: boolean; model?: string }>({ enabled: false });
  const nextId = useRef(1);

  useEffect(() => {
    fetch("/api/ask")
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((j) => setAi({ enabled: Boolean(j.enabled), model: j.model }))
      .catch(() => setAi({ enabled: false }));
  }, []);

  const ask = async (question: string) => {
    const text = question.trim();
    if (!text) return;
    const id = nextId.current++;
    const result = answerQuestion(text, plan);
    // With no sourced facts there is nothing for the AI to write from, so the honest "no data" answer stands.
    const useAi = ai.enabled && result.facts.length > 0;
    const turn: Turn = { id, question: text, result, aiState: useAi ? "loading" : "off" };
    setTurns((t) => [turn, ...t].slice(0, 6));
    setQ("");
    if (!useAi) return;
    try {
      const r = await fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: text, plan }) });
      if (!r.ok) {
        const status = r.status;
        setTurns((t) => t.map((x) => (x.id === id ? { ...x, aiState: "error", aiError: status } : x)));
        return;
      }
      const j = (await r.json()) as { answer: string; model: string };
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, ai: { text: j.answer, model: j.model }, aiState: "done" } : x)));
    } catch {
      setTurns((t) => t.map((x) => (x.id === id ? { ...x, aiState: "error" } : x)));
    }
  };

  return (
    <div className="flex flex-col gap-4 px-5 py-5">
      <p className="text-[13px] leading-relaxed text-slate-600">
        Answers are worked out from your plan ({plan.n} engineers, or the team size you name) and show the sourced facts behind them. If the data isn&apos;t there, it says so instead of guessing.
        {ai.enabled && ` AI wording is on (${ai.model}) and uses only the same facts.`}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex gap-2"
      >
        <input
          id="question"
          data-autofocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. What incentives do we qualify for in Maharashtra?"
          aria-label="Your question"
          className="min-w-0 flex-1 rounded-lg border border-input bg-white px-3.5 py-2.5 text-[15px] shadow-sm outline-none placeholder:text-slate-500 focus:border-brand-600"
        />
        <button type="submit" className="rounded-lg bg-brand-900 px-4 py-2.5 text-sm font-medium text-on-brand shadow-sm hover:bg-brand-950">
          Ask
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((s) => (
          <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 transition-colors duration-[var(--motion-press)] hover:border-brand-600 hover:text-brand-700">
            {s}
          </button>
        ))}
      </div>

      {turns.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-5 text-center text-sm text-slate-600">Pick a suggested question or type your own.</p>}

      <div className="flex flex-col gap-4" aria-live="polite">
        {turns.map((t) => (
          <Card key={t.id} className="anim-fade overflow-hidden">
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-900">{t.question}</div>
            <div className="flex flex-col gap-4 p-4">
              <div>
                <p className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-700">
                  Answer
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                    {t.aiState === "done" && t.ai ? `Worded by ${t.ai.model} from the facts below` : t.aiState === "loading" ? "Computed · AI wording on the way" : "Computed from the sourced facts"}
                  </span>
                </p>
                <p className="text-[15px] leading-relaxed whitespace-pre-line text-slate-800">{t.aiState === "done" && t.ai ? t.ai.text : t.result.answer}</p>
                {t.aiState === "done" && t.ai && (
                  <details className="mt-2 text-[13px] text-slate-600">
                    <summary className="cursor-pointer">Show the computed answer</summary>
                    <p className="mt-1 leading-relaxed">{t.result.answer}</p>
                  </details>
                )}
                {t.aiState === "error" && <p className="mt-1 text-[13px] text-slate-600">{aiFallbackNote(t.aiError)}</p>}
              </div>
              {t.result.facts.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-slate-600">Sourced facts behind this answer</p>
                  <ol className="flex flex-col gap-2">
                    {t.result.facts.map((f) => (
                      <li key={f.id} className="grid grid-cols-[36px_minmax(0,1fr)] gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-[13px] leading-relaxed text-slate-700">
                        <span className="font-mono text-xs text-slate-600">{f.id}</span>
                        <span>
                          {f.text} <SourceChips ids={f.src} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

/** Why the computed answer is showing instead of the AI-worded one. */
function aiFallbackNote(status?: number) {
  if (status === 429) return "Today\u2019s free AI limit is used up, so this is the computed answer.";
  if (status === 422) return "The AI wording used a figure that isn\u2019t in the sources, so it was set aside. This is the computed answer.";
  return "AI wording isn\u2019t available right now, so this is the computed answer.";
}
