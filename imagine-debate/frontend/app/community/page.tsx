import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { MarketingHeader } from "@/components/MarketingHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Community rules",
  description: "How to debate respectfully and report a concern on Imagine Debate.",
  alternates: { canonical: "/community" },
};

export default function CommunityPage() {
  return (
    <div className="flex min-h-screen flex-col bg-ink text-cream">
      <MarketingHeader />
      <main id="main-content" className="mx-auto w-full max-w-3xl flex-1 px-5 py-12 sm:py-16">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Community rules" }]} />
        <p className="eyebrow">Debate with respect</p>
        <h1 className="mt-4 font-serif text-4xl text-[#fffaf0] sm:text-5xl">Community rules</h1>
        <p className="mt-4 text-sm text-muted-2">Last updated: 10 December 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-7 text-muted">
          <p>You must be 16 or older to play. Debate the idea and treat the other player with respect. These rules apply to your username, topics, messages and other content you submit.</p>
          <ul className="list-disc space-y-2 pl-5">
            <li>Do not threaten, harass, bully or repeatedly target another person.</li>
            <li>Do not attack people because of protected characteristics or encourage violence or hatred.</li>
            <li>Do not share private information about someone without permission, impersonate others, or use the service to spam or scam.</li>
            <li>Do not post illegal content or attempt to bypass safety measures.</li>
          </ul>
          <p>We use an automated language filter on debate messages, topics, descriptions, usernames and public handles. It can make mistakes and does not catch every form of abuse. Please do not rely on it as the only safeguard.</p>
          <section className="space-y-3" aria-labelledby="report-heading">
            <h2 id="report-heading" className="font-serif text-xl text-cream">Report content or contact</h2>
            <p>Use <strong>Report</strong> in the debate room or outcome if you encounter harmful or illegal content. To report a profile or invitation, or if you cannot sign in, select <strong>Safety report</strong> on the <Link href="/contact#contact-form" className="text-accent underline">contact form</Link>.</p>
            <p><strong>Block opponent</strong> stops future debates between you and closes an active debate without a score. You can still report it afterward.</p>
            <p>If someone is in immediate danger, <a href="https://www.gov.uk/contact-police" className="text-accent underline">call 999 in the UK</a>.</p>
          </section>
          <section className="space-y-3" aria-labelledby="complaints-heading">
            <h2 id="complaints-heading" className="font-serif text-xl text-cream">Make a complaint or appeal</h2>
            <p>Use the <Link href="/contact#contact-form" className="text-accent underline">contact form</Link> to complain about how we handle safety concerns or ask us to review a moderation decision. Include the report reference if you have one and briefly explain what happened or why you disagree.</p>
            {SITE.supportEmail && <p>You can also email <a href={`mailto:${SITE.supportEmail}`} className="text-accent underline">{SITE.supportEmail}</a>.</p>}
            <p>Share only what we need to find the issue. Avoid copying harmful material into a report. The <Link href="/privacy" className="text-accent underline">privacy policy</Link> explains how we handle report and account details.</p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
