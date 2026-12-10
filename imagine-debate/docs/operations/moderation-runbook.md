# Moderation and complaints runbook

**Draft for operator review.** This is the proposed process for a staffed release of Imagine Debate. Confirm the accountable owner, reviewer, cover arrangements, public contact and emergency escalation before accepting public users. Store those details and incident records in a restricted owner-controlled system.

## Intake and response

1. Check the Supabase `reports` table and the public contact form's `enquiries` table. The signed-in report flow records the reporter and associated debate. Email is an optional notification and can fail after database storage. The contact form covers profiles and invitations outside a debate, access problems, complaints and appeals. It places the selected category at the start of the stored message to aid triage. Read uncategorised enquiries as well. Use the configured support mailbox only if it is verified and monitored.
2. Log a case reference, received time in UTC, route, category, relevant record IDs, assigned reviewer, status and the next action. Acknowledge a complaint where contact details are available. Give the case reference and a realistic next update. Keep personal data in the restricted case system.
3. Triage imminent danger and child safeguarding concerns ahead of ordinary conduct reports. For an emergency in the UK, call 999. The site is not an emergency service. For detected and previously unreported child sexual exploitation and abuse content, the accountable operator should follow Ofcom's applicable reporting process, including registration for the NCA industry portal where required. Do not open suspicious links or copy, forward or download suspected illegal material. Follow official evidence-handling and retention instructions. [UK emergency reporting](https://www.gov.uk/contact-police) · [Ofcom reporting duty](https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/duty-to-report-child-sexual-exploitation-and-abuse-csea-content-know-the-rules-and-how-to-comply)
4. Review only the relevant record and context. Decide whether the issue is illegal or breaches a specific rule, whether immediate separation is needed and whether official reporting applies. Keep the reporter's identity private when communicating decisions. When a decision affects lawful expression, document the reasons and keep the action proportionate.
5. Use the approved operator controls to restrict contact, suspend a user or remove content from view when justified. Verify the action against both participant accounts and a third account. This snapshot has player blocking and report storage. Operator suspension, selective removal and a case queue still need a tested process. If a serious case cannot be contained, pause the affected feature or access while it is investigated.
6. Tell the person affected what was decided, what they can do next, and how to request review. Give only information they are entitled to receive. Mark closure and a follow-up date where needed. For appeals, arrange a fresh reviewer where practicable and document how the decision was checked. Route any personal-data complaint through the separate privacy process. [ICO complaints guidance](https://ico.org.uk/for-the-public/how-to-make-a-data-protection-complaint/)

## Staff setup and rehearsal

| Control | Evidence to keep before public play |
| --- | --- |
| Ownership and cover | Accountable operator, reviewer and backup named. Hours, urgent escalation and queue check frequency agreed. No public response-time promise until coverage is verified. |
| Reporting and complaints | Synthetic in-room report, signed-out safety report and moderation appeal reach the correct queue. Check storage and receipt with and without email. |
| Blocking and restriction | Two synthetic players and a third control verify unwanted contact stops, a blocked active debate ends without a rating change, and access remains properly scoped. Confirm the available operator procedures for suspensions and removing access to harmful content. |
| Privacy and evidence | Reviewer permissions are limited and access is logged where possible. Define retention, deletion, reporting exceptions and legal holds. Use the originating reference and minimal records rather than copying whole transcripts into email or GitHub. |
| Oversight | Review queue age, recurrence, missed notifications, appeals and serious incidents. Revisit the risk assessment when controls fail or the product changes. |

Suggested private case fields: reference, route, category, date received, risk and urgency, associated internal IDs, reviewer, rule and decision rationale, action taken, external reporting status, outcome communication, appeal, review date and retention decision.
