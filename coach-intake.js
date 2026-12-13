import { fields } from "./supabase/functions/intake/questions.js";
export function startInbox(client) {
  const panel = document.querySelector("#intakes");
  panel.hidden = false;
  const list = panel.querySelector("section"),
    status = panel.querySelector("[role=status]"),
    link = panel.querySelector("input");
  const hex = (bytes) =>
    Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
  const table = () => client.from("dm_intakes");
  const issue = panel.querySelector("#issue");
  issue.onclick = async () => {
    issue.disabled = true;
    link.hidden = true;
    link.value = "";
    status.textContent = "Creating invitation…";
    try {
      const token = hex(crypto.getRandomValues(new Uint8Array(32)));
      const token_hash = hex(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(token),
          ),
        ),
      );
      const { error } = await table().insert({ token_hash });
      if (error) throw error;
      link.value = new URL("intake.html#" + token, location.href).href;
      link.hidden = false;
      link.select();
      try {
        await navigator.clipboard.writeText(link.value);
        status.textContent =
          "Copied. Share privately with one adult. Valid for seven days and one submission.";
      } catch {
        status.textContent =
          "Copy this private link now. It expires after seven days or one submission.";
      }
    } catch {
      status.textContent =
        "Invitation unavailable. Check your session and intake setup.";
    } finally {
      issue.disabled = false;
    }
  };
  link.onclick = () => link.select();
  panel.querySelector("#reload-intakes").onclick = async () => {
    list.textContent = "Checking inbox…";
    try {
      const { data, error } = await table()
        .select("id,submitted_at,notified_at")
        .not("submitted_at", "is", null)
        .order("submitted_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      list.textContent = data.length
        ? "Latest submissions"
        : "No submissions yet.";
      for (const row of data) {
        const item = document.createElement("details"),
          summary = document.createElement("summary"),
          content = document.createElement("div");
        summary.textContent =
          new Date(row.submitted_at).toLocaleString("en-AU") +
          " · " +
          row.id +
          " · " +
          (row.notified_at ? "Email accepted" : "Email unconfirmed");
        item.style.cssText =
          "overflow-wrap:anywhere;padding:14px 0;cursor:pointer";
        item.append(summary, content);
        list.append(item);
        item.ontoggle = async () => {
          content.replaceChildren();
          if (!item.open) return;
          content.textContent = "Opening…";
          try {
            const { data, error } = await table()
              .select("answers")
              .eq("id", row.id)
              .single();
            if (error || !data?.answers) throw Error();
            if (!item.open) return;
            content.textContent =
              "Discuss safety and any unanswered concerns before planning exercise.";
            for (const [key, label] of fields) {
              const value = data.answers[key];
              if (!value) continue;
              const p = document.createElement("p"),
                b = document.createElement("b");
              b.textContent = label;
              p.append(
                b,
                document.createElement("br"),
                Array.isArray(value) ? value.join(", ") : value,
              );
              content.append(p);
            }
          } catch {
            content.textContent =
              "Could not open this intake. Check your session.";
          }
        };
      }
    } catch {
      list.textContent =
        "Inbox unavailable. Check your session and intake setup.";
    }
  };
  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      panel.replaceChildren();
      panel.hidden = true;
    }
  });
  window.addEventListener("pagehide", () => {
    list.replaceChildren();
    link.value = "";
    link.hidden = true;
  });
}
