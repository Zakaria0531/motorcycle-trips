import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const ANTHROPIC_MESSAGES_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const MODEL = "claude-sonnet-5";

/** Strips a ```json ... ``` (or bare ```) fence if present, then trims
 * to the outermost [ ... ] — handles the common cases of a stray code
 * fence and/or a preamble sentence before the array. */
function extractJsonArrayText(text: string): string {
  let trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced) trimmed = fenced[1].trim();
  const start = trimmed.indexOf("[");
  const end = trimmed.lastIndexOf("]");
  if (start === -1 || end === -1 || end < start) return trimmed;
  return trimmed.slice(start, end + 1);
}

/** Strict path: parse as a JSON array of non-empty strings. Throws on
 * anything else — callers fall back to parseFactsLoosely on failure. */
function parseFactsStrict(text: string): string[] {
  const parsed = JSON.parse(extractJsonArrayText(text));
  if (!Array.isArray(parsed) || parsed.some((f) => typeof f !== "string")) {
    throw new Error("Response was not a JSON array of strings");
  }
  return parsed.map((f) => f.trim()).filter((f) => f.length > 0);
}

/** Fallback for when the model ignores the JSON-only instruction and
 * responds with prose/markdown bullets instead — one fact per line,
 * with common list markers (-, *, •, "1.", "1)") and wrapping quotes
 * stripped off. */
function parseFactsLoosely(text: string): string[] {
  return text
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^["'"'‘’“”]*\s*(?:[-*•]|\d+[.)])?\s*/, "")
        .replace(/["'"'‘’“”]+$/, "")
        .trim()
    )
    .filter((line) => line.length > 0);
}

/** Best-effort human-readable summary of an Anthropic error response
 * body, for logging and for the message returned to the client — falls
 * back to the raw status when the body isn't the expected error shape. */
function describeAnthropicError(status: number, rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody);
    const message = parsed?.error?.message;
    const type = parsed?.error?.type;
    if (message) return `HTTP ${status}${type ? ` (${type})` : ""}: ${message}`;
  } catch {
    // rawBody wasn't JSON — fall through to the generic summary below.
  }
  return `HTTP ${status}`;
}

/** Generates (and caches, by writing to `bikes.fun_facts`) a handful of
 * fun facts about the caller's own bike. Session-scoped — never trusts a
 * client-supplied user id, and only ever updates the row RLS already
 * scopes this session to. Callers (the "My Bike" page) are responsible
 * for only invoking this on first generation or an explicit Regenerate
 * click, never on a routine page load — see that page for the caching
 * rule this exists to support.
 *
 * The whole body is wrapped in a try/catch so nothing here can ever
 * escape as an uncaught exception (which Next.js turns into a bare 502
 * with no JSON body, and no way for the client to show a useful
 * message) — every failure path below returns a proper JSON error
 * instead, and every catch logs the real error server-side. */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.error("[bike/fun-facts] ANTHROPIC_API_KEY is not set");
      return NextResponse.json(
        { error: "Fun facts aren't configured on this deployment (missing API key)." },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => null);
    const brand = typeof body?.brand === "string" ? body.brand.trim() : "";
    const model = typeof body?.model === "string" ? body.model.trim() : "";
    const vehicleType = typeof body?.vehicleType === "string" ? body.vehicleType.trim() : "";
    const subject = [brand, model, vehicleType].filter(Boolean).join(" ");

    if (!subject) {
      return NextResponse.json(
        { error: "Add a brand or model above before generating fun facts." },
        { status: 400 }
      );
    }

    const prompt = `Give 4-5 short, punchy, fun facts about this motorcycle: "${subject}".

Write like a motorcycle enthusiast hyping up the bike to a friend, not
like an encyclopedia entry. Be a little exaggerated, playful, and
opinionated. Use second person ("you") and casual language. Think:
"This bike has insane power and is a complete wheelie machine!" or
"If you need a bike to run from the cops, this bike will do just fine
with its 120hp." That's the tone, match it.

You can still include real specs and history, but deliver them with
attitude, not dryly. Numbers and objective facts (engine size, year,
horsepower) should be accurate, but the framing and language around
them should be fun and a bit cocky, not hedged or cautious. Save the
hedging ("reportedly", "is said to") only for genuinely uncertain
claims, not for the tone itself, don't undercut a fun claim by
softening it into trivia-speak.

Respond with ONLY a JSON array of strings and nothing else — no markdown
code fence, no preamble, no explanation. Each string is one self-
contained fact, 1-2 sentences. Example of the exact expected format:
["fact one", "fact two", "fact three"]`;

    let upstream: Response;
    try {
      upstream = await fetch(ANTHROPIC_MESSAGES_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": ANTHROPIC_VERSION,
        },
        body: JSON.stringify({
          model: MODEL,
          max_tokens: 1024,
          messages: [{ role: "user", content: prompt }],
        }),
      });
    } catch (err) {
      console.error("[bike/fun-facts] network error calling Anthropic:", err);
      return NextResponse.json(
        { error: "Could not reach the fun facts service (network error)." },
        { status: 502 }
      );
    }

    const rawBody = await upstream.text();

    if (!upstream.ok) {
      const detail = describeAnthropicError(upstream.status, rawBody);
      console.error("[bike/fun-facts] Anthropic API returned an error:", detail, rawBody);
      return NextResponse.json(
        { error: `The fun facts service returned an error (${detail}).` },
        { status: 502 }
      );
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch (err) {
      console.error("[bike/fun-facts] Anthropic response was not valid JSON:", err, rawBody);
      return NextResponse.json(
        { error: "The fun facts service returned an unexpected response format." },
        { status: 502 }
      );
    }

    // Anthropic's content array isn't guaranteed to have the text block
    // first — a thinking block (or, in principle, a tool_use block) can
    // precede it — so find it by type rather than assuming content[0].
    const content =
      (json as { content?: Array<{ type?: string; text?: string }> })?.content ?? [];
    const textBlock = content.find((block) => block.type === "text");

    if (!textBlock) {
      console.error(
        "[bike/fun-facts] no text-type block found in Anthropic response; block types present:",
        content.map((block) => block.type)
      );
      return NextResponse.json(
        { error: "The fun facts service response didn't include any text content." },
        { status: 502 }
      );
    }

    const text: string = textBlock.text ?? "";

    let facts: string[];
    try {
      facts = parseFactsStrict(text);
    } catch (strictErr) {
      console.error(
        "[bike/fun-facts] strict JSON parse failed, trying fallback line parse:",
        strictErr,
        text
      );
      facts = parseFactsLoosely(text);
    }

    if (facts.length === 0) {
      console.error(
        "[bike/fun-facts] could not extract any facts from model output; block types present:",
        content.map((block) => block.type),
        "text block content:",
        text
      );
      return NextResponse.json(
        { error: "Couldn't parse the fun facts response from the AI service. Try Regenerate." },
        { status: 502 }
      );
    }

    // Single UPDATE, replacing the array wholesale — never appended to.
    // Nothing above this point ever touches fun_facts, so any failure
    // handled above (including this function's outer catch) leaves the
    // existing (null/empty, on first generation) value untouched.
    const { error: updateError } = await supabase
      .from("bikes")
      .update({ fun_facts: facts })
      .eq("user_id", user.id);
    if (updateError) {
      console.error("[bike/fun-facts] failed to save fun_facts:", updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ funFacts: facts });
  } catch (err) {
    console.error("[bike/fun-facts] unexpected error:", err);
    return NextResponse.json(
      { error: "Something went wrong generating fun facts." },
      { status: 500 }
    );
  }
}
