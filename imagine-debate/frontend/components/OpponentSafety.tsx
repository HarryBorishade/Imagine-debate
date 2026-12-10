"use client";

import { useState } from "react";
import { supabase } from "@/supabaseClient";
import { readFunctionError } from "@/lib/functionInvoke";
import { trackEvent } from "@/lib/analytics";

export function OpponentSafety({ debateId, onBlocked }: { debateId: string; onBlocked?: () => void }) {
  const [blocking, setBlocking] = useState(false);
  const [blockNotice, setBlockNotice] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportReceipt, setReportReceipt] = useState<{ reference?: string } | null>(null);

  const handleSubmitReport = async () => {
    const trimmed = reportReason.trim();

    if (trimmed.length < 10) {
      setReportError("Please describe the issue in at least 10 characters.");
      return;
    }

    setReportSubmitting(true);
    setReportError("");

    try {
      const { data, error } = await supabase.functions.invoke("submit-report", {
        body: { debateId, reason: trimmed },
      });

      if (error) {
        setReportError(await readFunctionError(error));
        return;
      }

      if (!data?.success) {
        setReportError(data?.error || "Could not submit the report.");
        return;
      }

      trackEvent("report_submitted");
      const reportId = data.reportId;
      setReportReceipt({
        reference: typeof reportId === "number" || typeof reportId === "string" ? String(reportId) : undefined,
      });
      setReportReason("");
    } catch (err) {
      setReportError(
        err instanceof Error ? err.message : "Could not submit the report."
      );
    } finally {
      setReportSubmitting(false);
    }
  };

  const closeReportDialog = () => {
    setReportOpen(false);
    setReportError("");
    setReportReceipt(null);
  };

  async function blockOpponent() {
    if (!window.confirm("Block this opponent? Any active debate together ends without a score. Your friendship and pending invitations will be removed.")) return;
    setBlocking(true);
    try {
      const { error } = await supabase.rpc("block_debate_opponent", { p_code: debateId });
      if (error) throw new Error(error.message);
      setBlockNotice("Player blocked. You can manage blocked players in Friends.");
      onBlocked?.();
    } catch (err) {
      setBlockNotice(err instanceof Error ? err.message : "Could not block this player. Please try again.");
    } finally { setBlocking(false); }
  }

  return <>
    <button disabled={blocking} onClick={blockOpponent} className="rounded-lg border border-line px-3 py-2 text-xs text-muted hover:text-cream">
      {blocking ? "Blocking..." : "Block opponent"}
    </button>
    <button onClick={() => setReportOpen(true)} className="rounded-lg border border-line px-3 py-2 text-xs text-muted hover:text-cream">
      Report
    </button>
    {blockNotice && <p role="status" className="w-full text-sm text-cream">{blockNotice}</p>}
      {reportOpen && (
        <div role="dialog" aria-modal="true" aria-label="Report opponent" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-sm card-panel border-t-2 border-t-accent p-6">
            {reportReceipt ? (
              <>
                <p className="eyebrow mb-3">Report sent</p>
                <h2 className="font-serif text-xl text-[#fffaf0] mb-3">
                  Thanks — we&apos;ll take a look
                </h2>
                <p className="text-muted text-sm leading-relaxed mb-6">
                  Your report has been recorded.
                  {reportReceipt.reference && <> Keep reference <strong>{reportReceipt.reference}</strong> if you need to follow up.</>}
                </p>
                <button
                  onClick={closeReportDialog}
                  className="w-full rounded-lg px-5 py-3 bg-accent hover:bg-accent-strong text-[#0d1117] text-sm font-semibold transition-colors"
                >
                  Close
                </button>
              </>
            ) : (
              <>
                <p className="eyebrow mb-3">Report this debate</p>
                <h2 className="font-serif text-xl text-[#fffaf0] mb-3">
                  What went wrong?
                </h2>
                <p className="text-muted text-sm leading-relaxed mb-4">
                  Describe the issue — abusive language, harassment, cheating,
                  or another concern. Your report will be saved for review.
                </p>

                <textarea
                  aria-label="Report details"
                  maxLength={2000}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="What happened?"
                  rows={4}
                  className="w-full resize-none rounded-xl border border-line bg-black/20 text-cream px-4 py-3 text-sm leading-relaxed placeholder:text-muted-2/60 focus:outline-none focus:border-accent transition-colors mb-3"
                />

                {reportError && (
                  <p role="alert" className="text-rose-400 text-sm mb-3">{reportError}</p>
                )}

                <div className="flex gap-2">
                  <button
                    onClick={closeReportDialog}
                    disabled={reportSubmitting}
                    className="flex-1 rounded-lg px-5 py-3 bg-black/20 hover:bg-white/8 border border-line text-muted hover:text-cream text-sm font-medium transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSubmitReport}
                    disabled={reportSubmitting || reportReason.trim().length < 10}
                    className="flex-1 rounded-lg px-5 py-3 bg-accent hover:bg-accent-strong disabled:bg-white/10 disabled:text-white/30 disabled:cursor-not-allowed text-[#0d1117] text-sm font-semibold transition-colors"
                  >
                    {reportSubmitting ? "Sending…" : "Submit report"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

  </>;
}
