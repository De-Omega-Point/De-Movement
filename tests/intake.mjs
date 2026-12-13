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
  const body = JSON.stringify({
    token: "a".repeat(64),
    answers: a,
    notice: "email-v2",
  });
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
const mail = requests[1].body;
assert.deepEqual(mail.to, [settings.INTAKE_TO]);
assert.equal(mail.html.match(/background:#deedda/g).length, 7);
assert(mail.html.includes("☑ Strength"));
assert(mail.text.includes("[x] Home"));
assert(!mail.subject.includes(answers.name));
assert(!mail.html.includes("What adjustments"));
assert(!mail.html.includes("a".repeat(64)));
assert.equal(
  await send({ ...answers, health: "Yes", limits: "<img src=x>\nA & B" }),
  201,
);
assert(requests[4].body.html.includes("&lt;img src=x&gt;<br>A &amp; B"));
assert(!requests[4].body.html.includes("<img"));
settings.INTAKE_COACH_ID = "different";
assert.equal(await send(answers), 201);
assert.equal(requests.length, 7);
console.log(
  "Form validation, email layout, HTML escaping and recipient isolation passed",
);
