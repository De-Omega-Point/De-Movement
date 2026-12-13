import { formatIntake } from "./email.js";
import { valid } from "./questions.js";
const env = (k: string) => Deno.env.get(k) || "";
const origin = env("INTAKE_ORIGIN");
const headers = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "apikey,content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Cache-Control": "no-store",
};
const reply = (status: number) =>
  Response.json({ saved: status === 201 }, { status, headers });
async function db(path: string, body: unknown, method = "POST") {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  return fetch(env("SUPABASE_URL") + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(7000),
  });
}
async function alertCoach(
  id: string,
  owner: string,
  answers: Record<string, unknown>,
) {
  if (
    owner !== env("INTAKE_COACH_ID") ||
    !env("RESEND_API_KEY") ||
    !env("INTAKE_TO") ||
    !env("INTAKE_FROM")
  )
    return;
  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(4000),
    headers: {
      Authorization: "Bearer " + env("RESEND_API_KEY"),
      "Content-Type": "application/json",
      "Idempotency-Key": "intake-" + id,
    },
    body: JSON.stringify({
      from: env("INTAKE_FROM"),
      to: [env("INTAKE_TO")],
      ...formatIntake(id, answers),
    }),
  });
  if (sent.ok)
    await db(
      "dm_intakes?id=eq." + id,
      { notified_at: new Date().toISOString() },
      "PATCH",
    );
}
Deno.serve(async (req: Request) => {
  if (!origin || req.headers.get("origin") !== origin) return reply(403);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (
    req.method !== "POST" ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply(400);
  if (
    !env("INTAKE_COACH_ID") ||
    !env("INTAKE_FROM") ||
    !env("INTAKE_TO") ||
    !env("RESEND_API_KEY")
  )
    return reply(503);
  const length = Number(req.headers.get("content-length"));
  if (!length || length > 24000) return reply(413);
  const payload = await req.json().catch(() => null);
  if (
    typeof payload?.token !== "string" ||
    !/^[a-f0-9]{64}$/.test(payload.token) ||
    payload.notice !== "email-v2" ||
    !valid(payload.answers)
  )
    return reply(400);
  try {
    const hash = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(payload.token),
    );
    const digest_hex = Array.from(new Uint8Array(hash), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
    const result = await db("rpc/dm_receive_intake", {
      digest_hex,
      response_body: payload.answers,
      expected_coach: env("INTAKE_COACH_ID"),
    });
    if (!result.ok) return reply(503);
    const [row] = await result.json();
    if (!row) return reply(410);
    try {
      await alertCoach(row.reference_id, row.owner_id, payload.answers);
    } catch {
      /* Inbox stays authoritative. */
    }
    return reply(201);
  } catch {
    return reply(503);
  }
});
