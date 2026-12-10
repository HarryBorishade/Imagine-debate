"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/supabaseClient";
import { BirthDateField, eligibleBirthDate } from "./BirthDateField";

export function PlayerAgeGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "confirm" | "ready">("loading");
  const [birthDate, setBirthDate] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) { setState("loading"); router.replace("/auth/login"); return; }
      setState(session.user.app_metadata.debate_age_16 === true ? "ready" : "confirm");
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!eligibleBirthDate(birthDate) || saving) return;
    setError("");
    setSaving(true);
    try {
      const { error: failure } = await supabase.rpc("confirm_debate_age", { p_birth_date: birthDate });
      if (failure) throw new Error(failure.message);
      const { data, error: refreshError } = await supabase.auth.refreshSession();
      if (refreshError || !data.session?.user.app_metadata.debate_age_16) throw new Error("Sign in again to continue.");
      setBirthDate("");
      setState("ready");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm your age. Please try again.");
    } finally { setSaving(false); }
  }

  if (state === "ready") return children;
  if (state === "loading") return <main className="p-8 text-muted">Checking your account...</main>;
  return <main className="mx-auto max-w-md space-y-5 px-5 py-12">
    <h1 className="font-serif text-3xl text-cream">Confirm your age to play</h1>
    <form onSubmit={confirm} className="space-y-5">
      <BirthDateField value={birthDate} onChange={setBirthDate} />
      {error && <p role="alert" className="text-rose-300">{error}</p>}
      <button disabled={saving || !eligibleBirthDate(birthDate)} className="rounded-lg bg-accent px-5 py-2 text-ink disabled:opacity-50">{saving ? "Checking..." : "Continue"}</button>
    </form>
    <Link href="/settings" className="block text-sm text-muted underline">Manage or delete my account</Link>
  </main>;
}
