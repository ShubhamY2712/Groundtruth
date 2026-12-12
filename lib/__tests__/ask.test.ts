import { describe, expect, it } from "vitest";
import { answerQuestion, detectIntent, findHeadcount, ungroundedNumbers } from "../ask";
import { DEFAULT_PLAN } from "../calc";

describe("ask", () => {
  it("detects intents", () => {
    expect(detectIntent("What incentives does Maharashtra offer?")).toBe("incentives");
    expect(detectIntent("Which city is cheapest?")).toBe("cost");
    expect(detectIntent("How long does setup take?")).toBe("timeline");
    expect(detectIntent("When should we form our own entity?")).toBe("model");
    expect(detectIntent("Office rent in Pune")).toBe("rent");
  });

  it("answers first, then attaches sourced facts", () => {
    const a = answerQuestion("Which city is cheapest for our team?", DEFAULT_PLAN);
    expect(a.answer).toMatch(/Chennai/);
    expect(a.facts.length).toBeGreaterThan(0);
  });

  it("uses the plan's headcount for eligibility", () => {
    expect(answerQuestion("What incentives do we qualify for?", { ...DEFAULT_PLAN, includeTier2: false }).answer).toMatch(/no material state incentive|Gujarat/);
    expect(answerQuestion("What does Maharashtra offer?", { ...DEFAULT_PLAN, n: 150 }).answer).toMatch(/Pune/);
  });

  it("admits when the data is missing", () => {
    expect(answerQuestion("What is the weather in Goa?", DEFAULT_PLAN).answer).toMatch(/no sourced data/);
  });

  it("says so when a question is off-topic, with no stray fact attached", () => {
    for (const q of ["What about US visas?", "What is attrition like in Pune?"]) {
      const a = answerQuestion(q, DEFAULT_PLAN);
      expect(a.answer).toMatch(/no sourced data/);
      expect(a.answer).not.toMatch(/closest/i);
      expect(a.facts).toEqual([]);
    }
  });

  it("still answers a bare city or state question", () => {
    expect(answerQuestion("Tell me about Pune", DEFAULT_PLAN).intent).toBe("cost");
    expect(answerQuestion("What does Maharashtra offer?", DEFAULT_PLAN).intent).toBe("incentives");
    expect(answerQuestion("Is Bengaluru worth it in 2026?", DEFAULT_PLAN).intent).toBe("cost");
  });

  it("answers from a fact only when it matches the question outright", () => {
    const a = answerQuestion("How fast are new GCCs being set up?", DEFAULT_PLAN);
    expect(a.answer).toMatch(/110 new GCCs/);
    expect(a.facts).toHaveLength(1);
  });

  it("only claims tier-2 incentives the team qualifies for", () => {
    const small = answerQuestion("Is a tier-2 city worth it?", { ...DEFAULT_PLAN, n: 60 }).answer;
    expect(small).not.toMatch(/richer/);
    expect(small).toMatch(/no tier-2 city has a confirmed state incentive/);
    expect(small).toMatch(/Ahmedabad's .* is an estimate/);
    const big = answerQuestion("Is a tier-2 city worth it?", { ...DEFAULT_PLAN, n: 120 }).answer;
    expect(big).toMatch(/you qualify for state incentives in .*Mysuru/);
  });

  it("treats rent support as an incentive question", () => {
    expect(detectIntent("Do Bengaluru GCCs get rent support?")).toBe("incentives");
    expect(answerQuestion("Do Bengaluru GCCs get rent support?", DEFAULT_PLAN).answer).toContain("Beyond Bengaluru");
  });

  it("uses a headcount stated in the question", () => {
    expect(findHeadcount("How much would 200 engineers in Pune cost?")).toBe(200);
    expect(findHeadcount("a team of 150 in Chennai")).toBe(150);
    expect(findHeadcount("Is Bengaluru worth it in 2026?")).toBeNull();
    const a = answerQuestion("How much would 200 engineers in Pune cost?", DEFAULT_PLAN);
    expect(a.answer).toContain("for 200 engineers");
    expect(a.answer).toContain("your plan is set to 60");
  });

  it("flags figures an AI answer did not get from the facts", () => {
    const sources = ["Chennai costs ₹4.12 Cr in year one for 60 engineers.", "[F5] Pune rent is ₹95 per sq ft a month."];
    expect(ungroundedNumbers("Chennai is cheapest at ₹4.12 Cr for 60 engineers [F5].", sources)).toEqual([]);
    expect(ungroundedNumbers("Chennai is cheapest at ₹3.9 Cr, about 1,200 a seat.", sources)).toEqual(["3.9", "1200"]);
    expect(ungroundedNumbers("It takes 3 to 6 months.", sources)).toEqual([]);
  });
});
