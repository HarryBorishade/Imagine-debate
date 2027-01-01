# Imagine Debate launch checklist

**31 December 2026** — The judge is hosted on Cloudflare and the Render health endpoint responded. The Vercel homepage and signup route redirected to Vercel sign-in. Public play still needs an accessible production site and a complete two-player rehearsal. See the [verified release record](../release-readiness.md).

## First steps for an online pilot

- [x] Apply the Supabase age, participant privacy and judging migrations. Verify the 15 versions and the deployed judge and report handlers.
- [x] Test both Cloudflare secrets with a synthetic debate, install scheduled recovery and stop local judging. Verify duplicate claims and rate-limit handling with simulated responses.
- [x] Complete both formats with two mobile browsers in Docker and verify the verdict, dashboard ratings, age checks, account deletion and access controls. [1 January rehearsal](../../qa/README.md#launch-rehearsal-on-1-january-2027)
- [ ] Check scheduler recovery when an incomplete row precedes a valid debate. A pending legacy fixture without participants blocked later retries in Docker. The hosted queue was empty. Ensure invalid rows cannot stall recovery and confirm how interrupted rooms are handled before launch.
- [ ] Confirm the production domain and access policy in [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection). Verify the intended pilot users can reach signup and sign-in without a Vercel account.
- [ ] Confirm the deployed frontend and Render server versions. Check the socket URL, permitted browser origin, Supabase Auth redirects and the signup token flow. Verify email confirmation and password recovery with the configured mailbox.
- [ ] Run a ranked Structured debate and an unranked Open Exchange using two separate test accounts. Verify room admission, turns, reconnect, both verdicts and a single rating update for the ranked match. Check that Open Exchange and safety closures leave ratings unchanged. Verify a failed review leaves ratings unchanged until a valid result is saved. Check that an unrelated account cannot read the transcript.
- [ ] Deploy `delete-account` to staging and verify the signed-in deletion flow, retained data and backup handling before enabling it in production. Rehearse reporting, notification failure and moderator follow-up.
- [ ] Review and publish an accurate privacy notice covering Cloudflare Workers AI. Confirm how personal information in arguments, provider logs, retention and transfers are handled. Check the [privacy and safety review](release-privacy-safety.md).

## In progress · UK online safety

- [x] Draft the service scope, illegal content assessment and children's access and risk assessment. [Draft assessment](online-safety-assessment.md)
- [x] Draft the moderation, complaints and appeal process and operator terms language. [Runbook](moderation-runbook.md) · [Draft terms](online-safety-terms-draft.md)
- [ ] Operator confirms target markets, launch configuration, legal operator, moderation owner, cover and a monitored contact. Add incident and service evidence, finalise the risk ratings and keep a signed, dated record. Review applicable Ofcom codes and record implementation evidence.
- [ ] Set up and rehearse the actual report and complaint queues, operator restrictions and evidence handling. Confirm and implement any applicable NCA reporting arrangements. Review and approve the public terms, then add a versioned acceptance flow.

## Further release checks

- [ ] Assess Cloudflare feedback quality, consistency and safety for the 16+ audience. Use synthetic examples with close scores, incomplete arguments and attempts to influence the judge. Monitor the free allowance and time to verdict. [Hosted judging](deployment.md#hosted-judging)
- [ ] If going online early, prepare a landing page and synthetic demo with live signup, room access and judging disabled at the service layer. Verify routes and APIs before sharing it.
- [ ] Complete the privacy and data protection work. Verify controller details, lawful bases, providers and transfer safeguards. Confirm retention for debates, reports, accounts, logs and backups and test deletion and rights handling. Check the ICO fee, complaints process, cookie settings and need for a DPIA. Verify that the dashboard explains history without claiming automatic 30-day deletion. [Privacy and safety review](release-privacy-safety.md)
- [ ] Retest the signup age check and existing-user confirmation in staging. Confirm the birth date is absent from signup, account reads and fresh sign-in. Retest blocked-list privacy and participant-only transcript and profile access.
- [ ] Verify rating recovery, rejection of ambiguous transcript IDs and the 100-word limit for both manual and timed-out messages in staging. Decide verdict-only history, restart and retry behaviour separately. [QA findings and retests](../../qa/results/20261210-local/REPORT.md)
- [ ] Reconcile actual staging migration history with the merged repository, restore and verify a staging database, and align the app, socket server and Edge Functions. Test recovery after a missed notification, an interrupted review and a provider outage. Confirm the scheduler targets staging. Large load testing remains deferred. [Deployment guide](deployment.md)
- [ ] Have a UK online safety and data protection adviser review the actual service and documents before opening public rooms, especially if the launch includes 16- and 17-year-olds.

The current app has no subscription or billing flow. Track usage and costs during the pilot.
