import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleJudge, MODEL, STALE_CLAIM_MS } from "../supabase/functions/judge-debate/judge.ts";

// Outbound-only process. Run on the machine hosting Ollama, never in a browser.
const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
if (!url || !key) throw new Error("The worker needs the backend Supabase URL and service key.");
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function modelReady() {
  try {
    const response = await fetch("http://127.0.0.1:11434/api/show", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL }),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function takeNext() {
  const cutoff = new Date(Date.now() - STALE_CLAIM_MS).toISOString();
  const { data, error } = await db.from("debates")
    .select("id").eq("status", "completed").is("ended_reason", null)
    .or(`appraisal_status.eq.pending,and(appraisal_status.eq.processing,appraisal_started_at.lt.${cutoff})`)
    .order("created_at").limit(1).maybeSingle();
  if (error) throw new Error("Could not read the review queue.");
  if (!data) return false;
  const request = new Request("http://localhost/judge-debate", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ debateId: data.id }),
  });
  const response = await handleJudge(request, true);
  if (!response.ok) throw new Error(`A review did not finish (${response.status}).`);
  console.log("Review completed.");
  return true;
}

if (!await modelReady()) throw new Error(`Start Ollama and load ${MODEL} before running the worker.`);
console.log(`Ready to review with ${MODEL}.`);
const once = Deno.args.includes("--once");
while (true) {
  try {
    const reviewed = await takeNext();
    if (once) break;
    if (reviewed) continue;
  } catch {
    if (once) throw new Error("The review could not be completed.");
    console.warn("The review queue is temporarily unavailable.");
  }
  await new Promise((resolve) => setTimeout(resolve, 10000));
}
