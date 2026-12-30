# Imagine Debate launch checklist

This is the repository's list of work to resume before bringing playable access back online. The site is currently offline according to the owner. The December branch and QA record are development evidence.

## In progress · UK online safety

- [x] Draft the service scope, illegal content assessment and children's access and risk assessment. [Draft assessment](online-safety-assessment.md)
- [x] Draft the moderation, complaints and appeal process and operator terms language. [Runbook](moderation-runbook.md) · [Draft terms](online-safety-terms-draft.md)
- [ ] Operator confirms target markets, launch configuration, legal operator, moderation owner, cover and a monitored contact. Add incident and service evidence, finalise the risk ratings and keep a signed, dated record. Review applicable Ofcom codes and record implementation evidence.
- [ ] Set up and rehearse the actual report and complaint queues, operator restrictions and evidence handling. Confirm and implement any applicable NCA reporting arrangements. Review and approve the public terms, then add a versioned acceptance flow.

## Saved for later

- [ ] Decide the launch audience and AI setup. An interactive service retaining Gemini needs an effectively enforced adult-only policy and active Cloud Billing for UK availability. A 16+ launch needs to remove Gemini or use a provider whose terms allow the intended audience. Reassess age access and protections once decided. [Gemini API terms](https://aistudio.google.com/docs/terms#age-requirements)
- [ ] If going online early, prepare a landing page and synthetic demo with live signup, room access and judging disabled at the service layer. Verify routes and APIs before sharing it.
- [ ] Complete the privacy and data protection work. Verify controller details, lawful bases, providers and transfer safeguards. Confirm retention for debates, reports, accounts, logs and backups and test deletion and rights handling. Check the ICO fee, complaints process, cookie settings and need for a DPIA. Verify that the dashboard explains history without claiming automatic 30-day deletion. [Privacy and safety review](release-privacy-safety.md)
- [ ] Verify the signup age check in staging. Confirm the birth date is absent from signup, account reads and fresh sign-in. Retest blocked-list privacy and participant-only transcript and profile access.
- [ ] Verify rating recovery, rejection of ambiguous transcript IDs and the 100-word limit for both manual and timed-out messages in staging. Decide verdict-only history, restart and retry behaviour separately. [QA findings and retests](../../qa/results/20261210-local/REPORT.md)
- [ ] Reconcile actual staging migration history with the merged repository, restore and verify a staging database, and align the app, socket server and Edge Functions. Run a small, controlled two-account rehearsal with simulated judging before spending credits on live judging. Large load testing remains deferred. [Deployment guide](deployment.md)
- [ ] Have a UK online safety and data protection adviser review the actual service and documents before opening public rooms, especially if the launch includes 16- and 17-year-olds.
