import { NextResponse } from "next/server";
import { answerQuestion, ungroundedNumbers } from "@/lib/ask";
import { DEFAULT_PLAN, type Plan } from "@/lib/calc";
import { FACTS } from "@/lib/data/facts";

/**
 * Optional AI-worded answers through Google's Gemini API, on its free tier.
 * Set GEMINI_API_KEY in the environment to turn them on (GEMINI_MODEL picks the model).
 * Without a key, or when the free daily limit runs out, Ask still works: the client keeps the computed answer and its sourced facts.
 */
const geminiKey = process.env.GEMINI_API_KEY;
const geminiModel = process.env.GEMINI_MODEL ?? "gemini-3.5-flash-lite";

export async function GET() {
  return NextResponse.json({ enabled: Boolean(geminiKey), model: geminiKey ? geminiModel : null });
}

function clamp(v: unknown, min: number, max: number, def: number) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
}

function sanitizePlan(raw: unknown): Plan {
  const p = (raw ?? {}) as Partial<Record<keyof Plan, unknown>>;
  return {
    n: clamp(p.n, 10, 500, DEFAULT_PLAN.n),
    senior: clamp(p.senior, 0, 80, DEFAULT_PLAN.senior),
    overhead: clamp(p.overhead, 0, 30, DEFAULT_PLAN.overhead),
    sqft: clamp(p.sqft, 60, 160, DEFAULT_PLAN.sqft),
    rentSrc: p.rentSrc === "alt" ? "alt" : "kf",
    g2000: p.g2000 === true,
    payDiscount: clamp(p.payDiscount, 0, 40, DEFAULT_PLAN.payDiscount),
    rentDiscount: clamp(p.rentDiscount, 0, 60, DEFAULT_PLAN.rentDiscount),
    includeTier2: p.includeTier2 !== false,
    rank: "y3",
    horizon: p.horizon === "y1" ? "y1" : "y3",
  };
}

const NO_DATA = "Groundtruth has no sourced data for that yet.";

export async function POST(req: Request) {
  if (!geminiKey) return NextResponse.json({ error: "AI answers are not configured" }, { status: 501 });

  let body: { question?: unknown; plan?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, 400) : "";
  if (!question) return NextResponse.json({ error: "Question is required" }, { status: 400 });

  const plan = sanitizePlan(body.plan);
  const computed = answerQuestion(question, plan);
  // With no sourced facts there is nothing to word, so the honest "no data" answer stands without a model call.
  if (computed.facts.length === 0) return NextResponse.json({ error: "No sourced facts for this question" }, { status: 422 });

  const planLine = `${plan.n} engineers, ${plan.senior}% senior`;
  const facts = FACTS.map((f) => `[${f.id}] ${f.text}`).join("\n");
  const rules = `You answer questions for a company planning its first Global Capability Centre (GCC) in India.
Use ONLY the facts and the computed answer you are given. Do not use outside knowledge and do not estimate or calculate new numbers.
Start with a direct one- or two-sentence answer, then add at most two short sentences of context. Cite facts inline like [F5].
If the facts do not answer the question, reply exactly: "${NO_DATA}"`;
  const prompt = `The user's plan: ${planLine}.
Computed answer from the planner (trust its numbers): ${computed.answer}

FACTS:
${facts}

QUESTION: ${question}`;

  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": geminiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: rules }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 600 },
      }),
      signal: AbortSignal.timeout(15000),
    });
    // 429 means the free daily or per-minute limit is used up; the client falls back to the computed answer.
    if (r.status === 429) return NextResponse.json({ error: "Free AI limit reached" }, { status: 429 });
    if (!r.ok) throw new Error(`Gemini ${r.status}`);
    const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
    const text = (j.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) throw new Error("Empty answer");
    // Guardrail: an answer with a figure that is in none of the sources is discarded rather than shown.
    const stray = ungroundedNumbers(text, [computed.answer, facts, question, planLine]);
    if (stray.length) return NextResponse.json({ error: "AI answer used figures outside the facts" }, { status: 422 });
    return NextResponse.json({ answer: text, model: geminiModel });
  } catch (e) {
    console.error("ask route failed", e);
    return NextResponse.json({ error: "AI request failed" }, { status: 502 });
  }
}
