"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/supabaseClient";
import { SITE } from "@/lib/site";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_NAME = 100;
const MAX_EMAIL = 150;
const MAX_MESSAGE = 4000;

export function EnquiryForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  // Honeypot: a real user never sees or fills this; bots usually do.
  const [website, setWebsite] = useState("");

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const trimmedName = name.trim();
  const trimmedMessage = message.trim();
  const prefix = category ? `[${category}]\n\n` : "";
  const messageLimit = MAX_MESSAGE - prefix.length;
  const isValidEmail = EMAIL_RE.test(email.trim());
  const canSubmit =
    trimmedName.length >= 2 &&
    isValidEmail &&
    trimmedMessage.length >= 10 &&
    trimmedMessage.length <= messageLimit &&
    !submitting;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (!canSubmit) return;

    // Silently drop honeypot hits — behave like success so bots don't retry.
    if (website.trim().length > 0) {
      router.push("/contact/thank-you");
      return;
    }

    setSubmitting(true);

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const { error: insertError } = await supabase.from("enquiries").insert({
        name: trimmedName.slice(0, MAX_NAME),
        email: email.trim().slice(0, MAX_EMAIL),
        message: prefix + trimmedMessage,
        user_id: session?.user?.id ?? null,
      });

      if (insertError) throw insertError;

      router.push("/contact/thank-you");
    } catch (err: unknown) {
      setError(
        err instanceof Error && SITE.supportEmail
          ? `We couldn't send that. Please email ${SITE.supportEmail} instead.`
          : "We couldn't send that. Please try again later."
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-against/30 bg-against/10 px-4 py-3 text-sm text-rose-200"
        >
          {error}
        </div>
      )}

      <div>
        <label htmlFor="enq-name" className="mb-2 block text-sm font-medium text-cream">
          Your name
        </label>
        <input
          id="enq-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME}
          autoComplete="name"
          required
          className="w-full rounded-lg border border-line bg-black/20 px-4 py-3 text-sm text-cream placeholder:text-muted-2/60 focus:border-accent focus:outline-none"
          placeholder="Jordan Bell"
        />
      </div>

      <div>
        <label htmlFor="enq-email" className="mb-2 block text-sm font-medium text-cream">
          Email address
        </label>
        <input
          id="enq-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          maxLength={MAX_EMAIL}
          autoComplete="email"
          required
          className="w-full rounded-lg border border-line bg-black/20 px-4 py-3 text-sm text-cream placeholder:text-muted-2/60 focus:border-accent focus:outline-none"
          placeholder="you@example.com"
        />
        {email.length > 0 && !isValidEmail && (
          <p className="mt-1.5 text-xs text-rose-300">Enter a valid email address.</p>
        )}
      </div>

      <div>
        <label htmlFor="enq-category" className="mb-2 block text-sm font-medium text-cream">
          What are you contacting us about?
        </label>
        <select
          id="enq-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="w-full rounded-lg border border-line bg-surface px-4 py-3 text-sm text-cream"
        >
          <option value="">General enquiry</option>
          <option>Safety report</option>
          <option>Online safety complaint</option>
          <option>Appeal a moderation decision</option>
          <option>Privacy complaint or request</option>
        </select>
        {category && (
          <p className="mt-2 text-xs text-muted-2">
            Include a report reference, room code or account handle if it helps us find the issue.
            Share only the details needed to explain what happened.
          </p>
        )}
      </div>

      <div>
        <label htmlFor="enq-message" className="mb-2 block text-sm font-medium text-cream">
          How can we help?
        </label>
        <textarea
          id="enq-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={messageLimit}
          aria-describedby="enq-message-length"
          rows={6}
          required
          className="w-full resize-y rounded-lg border border-line bg-black/20 px-4 py-3 text-sm leading-6 text-cream placeholder:text-muted-2/60 focus:border-accent focus:outline-none"
          placeholder="Tell us what's on your mind — a bug, a question, or feedback."
        />
        <div id="enq-message-length" className="mt-1.5 flex justify-between text-xs text-muted-2">
          <span>
            {trimmedMessage.length < 10 ? "At least 10 characters." :
              trimmedMessage.length > messageLimit ? "Shorten your message to fit the limit." : ""}
          </span>
          <span>
            {message.length}/{messageLimit}
          </span>
        </div>
      </div>

      {/* Honeypot field — visually hidden, off the tab order, ignored by users. */}
      <div aria-hidden="true" className="absolute left-[-9999px] top-[-9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="enq-website">Leave this field empty</label>
        <input
          id="enq-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full rounded-lg bg-accent px-5 py-3 text-sm font-semibold text-[#0d1117] transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-white/30"
      >
        {submitting ? "Sending…" : "Send enquiry"}
      </button>

      <p className="text-center text-xs text-muted-2">
        {SITE.responseTimePromise}
      </p>
    </form>
  );
}
