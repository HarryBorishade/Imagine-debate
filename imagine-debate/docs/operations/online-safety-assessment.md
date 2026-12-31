# UK online safety assessment for Imagine Debate

**Draft for operator review · 10 December 2026.** This covers the proposed interactive UK service on the December development branch. The 31 December review found that Vercel required sign-in for the signup route and that Cloudflare hosted the judge. The draft describes the risks of reopening with the current features. The operator must confirm the legal entity, the actual launch configuration and evidence, then approve and retain the final record.

## Scope and evidence

| Question | Working conclusion |
| --- | --- |
| Can one user encounter another user's content? | Yes. Players see another person's written arguments, display name and motion, and can receive friend requests and invitations. Private two-player rooms still permit user-to-user content. |
| What is the UK connection? | The proposed assessment assumes the service targets or is available to UK users in a way that creates a UK link. Confirm the operator's location, target markets, launch date and usage. Use [Ofcom's Regulation Checker](https://www.ofcom.org.uk/os-toolkit/regulation-checker/regulation-checker) to assess the actual configuration and record the result. |
| Which features are assessed? | Signup and profiles, friend discovery and invitations, room codes, lobby, written turns, transcript and verdict, account controls and reports. A public page with a synthetic demo and no user interaction has a different risk profile. |
| What evidence was used? | The [project handover](../HANDOVER.md), [friends and profiles design](../product/friends-and-profiles.md), [server implementation](../../backend/src/socketServer.ts), and [December QA report](../../qa/results/20261210-local/REPORT.md). The QA used synthetic users and provider responses. It verifies selected controls but supplies no real-user prevalence, incident, moderation-response or live deployment evidence. |

Before finalising, review the latest applicable Ofcom Risk Profiles and registers, the staging feature inventory and access controls, any prior reports or complaints, known usage and age signals, and evidence from a controlled adult pilot if available. Record why any evidence is unavailable and how that affects confidence. Check whether any changes since the earlier launch require a fresh assessment. See [Ofcom's illegal content duties](https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/illegal-content-duties-under-the-online-safety-act) and [assessment toolkit](https://www.ofcom.org.uk/os-toolkit/assessment-tool).

## Illegal content risks

The ratings below are provisional priorities for the current design. Likelihood reflects how a feature could be used and the controls evidenced locally, given unknown live incidence. Impact reflects possible harm if it happens. At approval, assign and justify Ofcom's negligible, low, medium or high rating per kind using the current risk tables. The controls under consideration need evidence before they can lower a rating.

| Kind of harm | Route and existing constraint | Likelihood / impact | Priority action or verification |
| --- | --- | --- | --- |
| Terrorism | Text in motions or turns could promote or signpost extremist content. Two-player rooms limit simultaneous reach. | Low / severe | Prohibit and triage separately from legitimate discussion. Escalate credible threats. |
| Child sexual exploitation and abuse | One-to-one interaction and unreliable age separation can enable sexual exploitation. Consider grooming, imagery and URLs separately below. | Possible / severe | Restrict unknown contact for any youth launch and verify the safeguarding reporting process. |
| Grooming | A user can invite, discover or reach another player and try to move the conversation elsewhere. Discovery defaults off and blocks stop future pairings. | Possible / severe | Prevent risky adult contact with younger players and test reporting from social and room flows. |
| Child sexual abuse imagery | The app has no known image upload or attachment flow. Confirm that previews, rendered content and admin intake cannot display user-supplied media. | Low / severe | Keep inputs text-only and test rendering. Apply the applicable Ofcom reporting rules if detected. |
| Links to child sexual abuse material | Plain text can contain URLs even when there are no uploads or previews. | Possible / severe | Prohibit sharing. Assess restricting suspicious links and train reviewers to avoid opening or copying them. |
| Hate offences | Personal attacks or incitement can appear in arguments, names or topics. The word filter has limited context. | Possible / serious | Prompt reporting and human moderation. Distinguish targeted attacks from discussion or quotation in context. |
| Harassment, stalking, threats and abuse | Players can target one another through debate messages, requests or repeated contact. Blocking works for the tested pair, and multiple accounts are a gap. | Possible / serious | Test blocking, review repeat reports and add controls for abusive re-contact. |
| Controlling or coercive behaviour | A known person could use repeated invitations or threats to pressure someone. Invite-only access reduces entry by outsiders. | Possible / serious | Support safe blocking, complaint handling and account restrictions. |
| Intimate image abuse | Text could reference, threaten to share or link to intimate material. There is no known image upload feature. | Low / severe | Restrict sharing, avoid previewing URLs, and triage consent concerns promptly. |
| Extreme pornography | Text links could direct people to prohibited material. No intended adult content or media feed. | Low / severe | Prohibit, review URL exposure and implement removal and escalation. |
| Sexual exploitation of adults | Someone could solicit or pressure an opponent privately. No payment or marketplace functions in scope. | Low / severe | Recognise coercion and exploitation in triage, block contact and escalate appropriately. |
| Human trafficking | Private text could be misused to contact or recruit. No listings or recruitment tools. | Low / severe | Prohibit and escalate credible reports. Reassess if messaging features expand. |
| Unlawful immigration offences | Private text could be misused to arrange unlawful activity. No travel, listing or payment tools. | Low / serious | Review facilitation reports in context. Ordinary debate about immigration is distinct. |
| Fraud and financial offences | A player could send scams or payment requests or impersonate another person. No transactions in the app. | Possible / serious | Prohibit payment solicitation and impersonation. Review malicious links and suspicious accounts. |
| Proceeds of crime | Private text could be used to coordinate activity. The service has no wallet or payment flow. | Low / serious | Handle through illegal activity triage and reassess if payments are added. |
| Drugs and psychoactive substances | An opponent could solicit a transaction or promote illicit supply in messages. No catalogue or checkout. | Low / serious | Prohibit trading or facilitation. Distinguish discussion of policy. |
| Firearms, knives and weapons offences | A motion or argument could be used for illicit solicitation or to make a credible threat. | Low / severe | Prohibit facilitation, triage credible threats promptly and preserve records only as authorised. |
| Encouraging suicide or serious self-harm | A targeted message could reach an opponent in a time-pressured session. A word filter cannot reliably recognise intent. | Possible / severe | Explicit policy and priority review. Provide a way to exit, block and report without continuing the debate. |
| Foreign interference | Impersonation or co-ordinated accounts could exploit topical discussions. No public feed or mass sharing in the checkout. | Low / serious | Review coordinated activity and distinguish it from legitimate political speech. |
| Animal cruelty | Users could promote offences or link to illegal material. There are no known attachment uploads. | Low / serious | Prohibit facilitation and review reports or malicious links. |
| Cyberflashing | Unsolicited sexual imagery could be linked in text. Direct file or image delivery is not a documented feature. | Low / serious | Verify that prompts, links and verdicts do not create image previews. Explicitly prohibit this use. |
| Other illegal content | Possible doxxing, stalking or unlawful threats to privacy outside the priority categories, and potentially defamatory material. Legal status depends on context. | Possible / serious | Provide a contact path, triage by evidence, and seek review in disputed or high-impact cases. |

## Children's access and content risks

**Stage 1, can children normally access?** The current 16+ flow admits 16- and 17-year-olds, and birth date self-declaration does not prevent younger users from entering a false date. On the current design, proceed to stage 2.

**Stage 2, child user condition.** Usage by age is unavailable. A free app for debate practice that expressly admits older teenagers could attract a material share of children in the context of this service. Treat the 16+ interactive design as likely to be accessed by children for planning and validate the evidence with the operator. If the product changes to an effectively gated adult-only service, record a new assessment based on the actual access controls and evidence. A written 18+ requirement alone does not establish exclusion. [Ofcom children's access guidance](https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/childrens-access-assessment-duties-under-the-online-safety-act)

These are provisional concerns for the 16+ design. Give separate consideration to under-16 access if the declared threshold can be bypassed. Complete the final ratings with the current [Ofcom protection of children guidance](https://www.ofcom.org.uk/online-safety/protecting-children/protection-of-children-duties-under-the-online-safety-act).

| Content | Exposure and proposed control | Likelihood / impact |
| --- | --- | --- |
| Pornographic content | Explicit written content or external links. Prohibit for all players, review links and avoid media previews. | Possible / serious |
| Encouragement of suicide | Direct targeting through an opposing player's text. Prohibit and prioritise reports involving immediate danger. | Possible / severe |
| Encouragement of self-harm | Could appear in direct messages in a debate or in a motion. Review in context and provide an immediate exit route. | Possible / severe |
| Promotion of eating disorders | Could appear in a topic, argument or feedback. Prohibit promotion and assess how to avoid harmful material reappearing in the verdict. | Possible / serious |
| Abuse and hate | An opponent can address another by name or target a protected characteristic. Test report, block and moderator action. | Possible / serious |
| Bullying | Repeated invitations, targeted arguments or re-contact. Default discovery off, restrict unknown contact and review repeat reports. | Possible / serious |
| Violence | Threats, glorification or links in free text. Escalate credible threats and moderate in context. | Possible / serious |
| Dangerous challenges | Text could encourage harmful conduct. Prohibit and intervene if reported. | Low / serious |
| Harmful substance content | Text could encourage unsafe use. Prohibit and distinguish health education from promotion. | Low / serious |
| Depression content | Text promoting despair can appear in turns or AI feedback. Assess as potential non-designated content and follow Ofcom's notification guidance if relevant content is identified. | Possible / serious |
| Body stigma | Comments targeting a person's appearance can appear in turns, especially if a user reveals personal details. Assess as potential non-designated content and follow Ofcom's notification guidance if relevant content is identified. | Possible / serious |
| Other harm and cumulative exposure | Repeated ill treatment, pressure to disclose personal information or a harmful AI response can compound one another. Verify privacy settings, report routes and output safeguards before youth access. | Possible / serious |

The 31 December deployment uses Cloudflare Workers AI for judging. Review its current terms, data handling and model safeguards for the intended age group. Test whether prompts can cause unsafe feedback or reveal personal details. Record the operator’s decision on age assurance and access in the [launch checklist](launch-checklist.md). [Cloudflare data handling](https://developers.cloudflare.com/workers-ai/platform/data-usage/)

## Measures, owners and review

Use the [moderation runbook](moderation-runbook.md) to assign responsibility, record the report process and gather proof that each control actually works. Before enabling public rooms, map the applicable codes by service type, size and final risk rating. For each applicable measure, record the source, implementation or alternative, why it addresses the risk, accountable person, date and staging evidence. Record unresolved items as open.

Keep a dated copy of each approved assessment and the decisions supporting it. Schedule an annual review as a baseline and reassess after a serious incident or material changes to age access, invitations, uploads, moderation, judging, geography or applicable Ofcom guidance. Store incidents and user identifiers in the restricted case system rather than alongside this repository document. [Ofcom record-keeping guidance](https://www.ofcom.org.uk/siteassets/resources/documents/online-safety/information-for-industry/illegal-harms/record-keeping-and-review-guidance.pdf)
