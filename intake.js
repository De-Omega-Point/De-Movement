import {
  sections,
  show,
  valid,
} from "./supabase/functions/intake/questions.js";
const $ = (s) => document.querySelector(s),
  form = $("form"),
  box = $("#questions"),
  next = $("[type=submit]"),
  back = $("#back"),
  bar = $("progress");
let token = location.hash.slice(1),
  step = 0,
  answers = {},
  busy = false;
const cfg = window.DEMOVEMENT_CONFIG;
const multi = (k) => ["goals", "where"].includes(k);
function read() {
  const fd = new FormData(form);
  for (const [k] of sections[step][1]) {
    const v = multi(k) ? fd.getAll(k) : fd.get(k)?.trim();
    if (v?.length && show(k, answers)) answers[k] = v;
    else delete answers[k];
  }
  answers.consent = fd.has("consent");
}
function update() {
  read();
  for (const [k] of sections[step][1])
    $("#row-" + k).hidden = !show(k, answers);
  for (const c of form.querySelectorAll("[name=goals]"))
    c.disabled = !c.checked && answers.goals?.length === 3;
}
function draw() {
  const [title, questions] = sections[step];
  form.hidden = bar.hidden = false;
  $("#count").textContent = "Step " + (step + 1) + " of 7";
  bar.value = step + 1;
  $("h1").textContent = title;
  $("#intro").textContent = [
    "What would make a difference to your day? Allow about five minutes. This form is for adults. Your completed form will be emailed to Sammie at De-Movement and stored in the coaching portal to plan your sessions. You can discuss health details privately instead. Nothing is submitted until the last step. Refreshing clears your answers.",
    "This is for planning only. We’ll review safety together before exercise. Choose “Discuss privately” to keep details offline. Please leave out medication names and medical records.",
    "Tell us about your usual day. You don’t need to try any movements now.",
    "A typical week is enough. There’s no fitness test here.",
    "Share only what you’d like considered. Both questions are optional.",
    "Choose what works even on a busy week.",
    "Review your answers using Back before you send them.",
  ][step];
  box.replaceChildren();
  for (const [k, label, type, req] of questions) {
    const row = document.createElement("fieldset");
    row.id = "row-" + k;
    row.innerHTML =
      "<legend>" + label + (req ? "" : " (optional)") + "</legend>";
    if (Array.isArray(type)) {
      const group = document.createElement("div");
      group.className = "options";
      for (const option of type) {
        const l = document.createElement("label"),
          c = document.createElement("input");
        l.className = "option";
        c.type = multi(k) ? "checkbox" : "radio";
        c.name = k;
        c.value = option;
        c.required = !!req && !multi(k);
        c.checked = multi(k)
          ? !!answers[k]?.includes(option)
          : answers[k] === option;
        l.append(c, option);
        group.append(l);
      }
      row.append(group);
    } else {
      const input = document.createElement(
        type === "area" ? "textarea" : "input",
      );
      input.maxLength = type === "area" ? 600 : 60;
      input.name = k;
      input.required = !!req;
      input.value = answers[k] || "";
      input.setAttribute("aria-label", label);
      row.className = "field";
      row.append(input);
    }
    box.append(row);
  }
  if (step === 6)
    box.insertAdjacentHTML(
      "beforeend",
      '<label class="option"><input name="consent" type="checkbox" required>I’m 18 or older and consent to De-Movement storing my answers, including any health information, in Supabase and emailing my completed form via Resend to Sammie at De-Movement for coaching. Email carries privacy risks. I can discuss sensitive details privately instead. I can contact my coach to request access, correction or deletion.</label>',
    );
  back.hidden = !step;
  next.textContent = step === 6 ? "Send to coach" : "Continue";
  $("#error").textContent = "";
  update();
  $("h1").focus();
  window.scrollTo(0, 0);
}
back.onclick = () => {
  if (!busy && step) {
    read();
    step--;
    draw();
  }
};
form.onchange = update;
form.onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  read();
  if (sections[step][1].some(([k, , , req]) => req && !answers[k])) {
    $("#error").textContent = "Please complete each required question.";
    return;
  }
  if (step < 6) {
    step++;
    draw();
    return;
  }
  if (!valid(answers)) {
    $("#error").textContent = "Please go back and check your answers.";
    return;
  }
  busy = next.disabled = back.disabled = true;
  next.textContent = "Sending…";
  try {
    const res = await fetch(cfg.supabaseUrl + "/functions/v1/intake", {
      method: "POST",
      headers: {
        apikey: cfg.supabaseAnonKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({ token, answers, notice: "email-v2" }),
      signal: AbortSignal.timeout(22000),
    });
    if (!res.ok || !(await res.json()).saved) throw Error();
    answers = {};
    token = "";
    box.replaceChildren();
    history.replaceState(null, "", location.pathname);
    form.hidden = bar.hidden = true;
    $("#count").textContent = "Received";
    $("h1").textContent = "Thanks for sharing.";
    $("#intro").textContent =
      "Your answers are ready for your coach to review. Please wait for your coach to follow up before starting a new programme.";
    $("h1").focus();
  } catch {
    $("#error").textContent =
      "We couldn’t confirm delivery. Check your connection and try again. If this link has expired or was already used, contact your coach.";
    busy = next.disabled = back.disabled = false;
    next.textContent = "Try again";
  }
};
if (/^[a-f0-9]{64}$/.test(token) && cfg?.supabaseUrl) draw();
