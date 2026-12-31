# Imagine Debate documentation

The [buyer and maintainer handover](HANDOVER.md) is the starting point for evaluating or taking over Imagine Debate. For the next release, use the [launch checklist](operations/launch-checklist.md) and [31 December verification record](release-readiness.md#live-status-on-31-december-2026).

| Area | Documents |
| --- | --- |
| Product | [Debate formats](product/debate-format-proposal.md), [friends, invitations and profiles](product/friends-and-profiles.md) |
| Operations | [Launch checklist](operations/launch-checklist.md), [deployment and configuration](operations/deployment.md), [Cloudflare judging](operations/deployment.md#hosted-judging), [privacy and safety review](operations/release-privacy-safety.md), [release readiness](release-readiness.md), [password recovery](password-recovery.md) |
| Online safety | [UK risk assessment draft](operations/online-safety-assessment.md), [moderation and complaints runbook](operations/moderation-runbook.md), [draft safety terms](operations/online-safety-terms-draft.md) |
| Developer setup | [Project quick start](../README.md), [frontend notes](../frontend/README.md) |
| QA evidence | [Docker commands](../qa/README.md), [10 December QA report](../qa/results/20261210-local/REPORT.md) |
| Screenshots | [Homepage](assets/homepage.png) |
| History | [Archive guide](archive/README.md) |

Keep current behaviour in `product/`, operating instructions in `operations/` and reference screenshots in `assets/`. Archive superseded design notes under `archive/`. Keep one-off internal notes with account or environment details in the ignored `archive/local/` folder. Place new test runs in their own folder under `qa/results/` and link a run from the handover when it changes the project's release status.
