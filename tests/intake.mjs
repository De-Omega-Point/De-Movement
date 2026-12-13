import assert from "node:assert/strict";
import { valid } from "../supabase/functions/intake/questions.js";
const answers = {
  name: "Example",
  goals: ["Strength"],
  health: "No",
  symptoms: "No",
  movement: "No",
  days: "0",
  where: ["Home"],
  length: "10–15 min",
  consent: true,
};
assert(valid(answers));
for (const patch of [
  { name: " " },
  { consent: false },
  { goals: [] },
  { limits: "stale" },
  { days: "invalid" },
  { future: "a".repeat(601) },
  { extra: "no" },
])
  assert(!valid({ ...answers, ...patch }));
const settings = {
  INTAKE_ORIGIN: "https://example.org",
  INTAKE_COACH_ID: "coach",
  INTAKE_COACH_URL: "https://example.org/coach.html",
  INTAKE_FROM: "sender@example.org",
  INTAKE_TO: "inbox@example.org",
  RESEND_API_KEY: "mock",
  SUPABASE_URL: "https://db.example.org",
};
let handle,
  requests = [];
globalThis.Deno = {
  env: { get: (k) => settings[k] },
  serve: (f) => (handle = f),
};
globalThis.fetch = async (url, opts) => {
  requests.push({ url, body: JSON.parse(opts.body) });
  return Response.json([{ reference_id: "ref", owner_id: "coach" }]);
};
await import("../supabase/functions/intake/index.ts");
const send = async (a) => {
  const body = JSON.stringify({ token: "a".repeat(64), answers: a });
  return (
    await handle(
      new Request("https://example.org", {
        method: "POST",
        headers: {
          origin: settings.INTAKE_ORIGIN,
          "content-type": "application/json",
          "content-length": String(Buffer.byteLength(body)),
        },
        body,
      }),
    )
  ).status;
};
assert.equal(await send({}), 400);
assert.equal(await send(answers), 201);
assert.equal(requests.length, 3);
assert.deepEqual(requests[1].body, {
  from: settings.INTAKE_FROM,
  to: [settings.INTAKE_TO],
  subject: "De-Movement | New intake received",
  text: "Reference ref\nSign in to review: https://example.org/coach.html",
});
settings.INTAKE_COACH_ID = "different";
assert.equal(await send(answers), 201);
assert.equal(requests.length, 4);
console.log("Intake validation and simulated alert isolation passed");
