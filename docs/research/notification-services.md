# Which notification services fit Cadence?

Research for issue #4 (wayfinder map #3). Sources were checked on **2026-11-29**. Vendor pricing and feature gates change often, so check them again before signing anything.

## What we need

Cadence is a React Router v7 + TypeScript app on a single server with SQLite (Drizzle). It has low thousands of users (Students and Instructors). We want to buy, not build:

- an in-app inbox (a React component with seen/unseen state),
- email and SMS,
- event notifications ("your question was answered"),
- scheduled re-engagement nudges ("you haven't watched in 7 days"), which need delays, scheduling, throttling, and ideally digests,
- a hosted preference UI,
- EU data residency.

**Volume used for the cost estimates below:** about 3,000 users × ~4 notifications/month × ~2 channels ≈ **~12k triggers / ~24k channel deliveries per month**. Vendors count usage differently (per message, per channel delivery, or per workflow run), so compare the unit as well as the price.

## Comparison at a glance

| | Knock | Novu | Courier | SuprSend | MagicBell | DIY (Resend/Postmark + Twilio) |
|---|---|---|---|---|---|---|
| React inbox | `@knocklabs/react`. Seen/read/unread, badge counts unseen by default, WebSocket real-time [K2] | `@novu/react` `<Inbox/>`. Read/unread, snooze (Cloud only), headless hooks [N3][N2] | `@trycourier/courier-react` v9. Unread badge, real-time cross-device sync [C3] | `@suprsend/react` (drop-in or headless). Old `react-inbox` package is end-of-support [S3] | `@magicbell/react`. Read/unread documented, seen not documented [M3] | Build it yourself (a table plus a component) |
| Hosted preference UI | Yes. Hosted preference center via signed URL, default preference set only [K4] | `Preferences` component inside the Inbox. No hosted page found [N3][N2] | Yes. Hosted page or embedded components [C5] | Yes. Hosted page (auto-generated, `{{$hosted_preference_url}}`) plus embedded [S4] | `UserPreferences` React component. No hosted page found [M3] | Build it yourself |
| Email/SMS providers | SendGrid, Postmark, Twilio, Telnyx and others [K5] | Email, in-app, SMS, chat, push [N1] | Provider-agnostic. Providers configured per workspace [C2] | BYO providers (e.g. Twilio, SendGrid), billed separately [S1] | Email: SES, Mailgun, SendGrid, SMTP. SMS: Twilio [M2] | Resend or Postmark, Twilio direct |
| Delay / schedule / throttle / digest | Delay, Batch (digest), Throttle, Wait-for-event, Branch, Fetch [K3]. **Schedules**: recipient-timezone-aware recurring cron per user [K6] | Delay (fixed, scheduled in subscriber TZ, dynamic), Digest (regular, backoff, timed), Throttle. **Free tier caps delay and digest at 1 day and throttle at 1 h** [N4] | Journeys: Delay (≤93 days), Throttle (drops over-limit), Digest [C5]. Pricing page lists digest/batching under **Enterprise** [C1] | Delay, Batch, Digest (recurring schedule), Throttle, Time Window [S5]. **Pricing gates digest/batch and preferences to Business ($250)** [S1] | `wait`, `pause`, `abort`, conditional `if`. No digest or throttle documented [M4] | Our own cron and queries (trivial on one server) |
| EU data residency | **Not yet.** "Expect to support EU data residency by the end of 2026" [K7] | **Yes, US and EU even on Free** [N1] | **Yes**, EU (Ireland) datacenter on Business and Enterprise. Separate workspace and API base URL, covers Inbox [C2] | Custom data-center region only on **Enterprise** [S1] | Not stated anywhere we found [M1][M2] | Resend: sending region only, stored data stays in the US [R2]. Postmark not checked |
| Price at our scale | Free up to 10k messages (soft cap). Next tier Starter **$250/mo** for 50k [K1] | Free 10k runs. **Pro from $30/mo** for 30k runs, then $1.20/1k [N1] | Free 10k sends. Business **$0.005/send from the first send** (~24k ≈ $120/mo) [C1] | Free 10k. Essentials $100 (no prefs or digest). Business **$250** [S1] | Free 1k deliveries. Startup **$249/mo** for 50k [M1] | Resend Pro $20/50k [R1] or Postmark $15/10k [P1], plus Twilio SMS to DE **$0.112/segment** [T1] |
| TypeScript SDK | Yes (`@knocklabs/node`, `@knocklabs/client`) | Yes. TS-first, plus a code-first "Framework" | Yes | Yes (`@suprsend/react`, Node SDK) | JS/Node client [M2] | Native vendor SDKs |
| Self-host / OSS | No | **Yes**: MIT community edition (plus a commercial EE licence) [N5][N2] | No | Enterprise-only self-host / BYOC (beta) [S1] | No | n/a (we own it) |

SMS is pass-through for every vendor. You still pay Twilio (or another provider) per segment, roughly $0.11 per SMS to Germany [T1], so SMS cost is about the same whichever orchestrator we pick.

## Notes per candidate

### Novu: best fit on paper
- EU residency on every plan, including Free. Cheapest paid step ($30/mo) [N1].
- Inbox, Bell, and Preferences components, plus headless hooks if we want our own UI [N3].
- Open source (`LICENSE-MIT`, with separate `LICENSE-ENTERPRISE` for EE packages, in `novuhq/novu`). A Docker self-host path exists if we ever leave the cloud [N5][N6]. The self-hosted community edition drops snooze, branding removal, activity tracking, SSO/RBAC, and >2 environments [N2].
- **Watch-out:** the Free tier limits delay and digest to 1 day [N4]. A "7 days inactive" nudge driven by an in-workflow delay therefore needs Pro, unless our own cron triggers it (see the pattern below).
- No hosted preference *page* found. The preference UI lives in the Inbox component, so email-only users would need a page in our app.

### Knock: most polished workflow engine, but no EU residency yet
- Richest workflow toolkit (batch, throttle, wait-for-event) and per-recipient **Schedules** with timezones. These fit re-engagement nudges natively [K3][K6].
- Hosted preference center and a good React feed with proper seen/read semantics [K2][K4].
- Blockers: EU residency is "coming, end of 2026" [K7], and the step from Free (10k) to Starter is $250/mo [K1].

### Courier: solid, EU available, usage pricing
- EU datacenter on paid plans, including Inbox endpoints [C2]. Hosted preference page [C5].
- Pay-per-send from the first message at $0.005 (~$120/mo at ~24k sends) [C1].
- **Conflict to resolve:** the Journeys docs describe a Digest node [C5], but the pricing page lists "Digest and batching" under Enterprise [C1]. Ask Courier before relying on digests.

### SuprSend: capable, but the features we need are expensive
- Workflow nodes cover everything (delay, batch, digest, throttle, time window) [S5], and it has a nice hosted preference page [S4].
- Preferences and digest require Business ($250/mo). EU or custom region is Enterprise-only [S1].

### MagicBell: drop from the shortlist
- Inbox-first product with thin workflows (wait/pause/abort, no digest or throttle) [M4], no stated EU residency, and a 1k free tier then $249/mo [M1].

### DIY baseline (Resend or Postmark + Twilio)
- Cheapest in cash: ~$20/mo email [R1] plus SMS at cost [T1].
- We would build the inbox table and UI, the preference page, unsubscribe handling, and scheduling. On a single server with SQLite, a daily cron query ("last watch > 7 days ago") is simple. The real cost is the inbox and preference UI plus ongoing maintenance.
- Resend stores account data and logs in the US even when sending from eu-west-1 [R2], so EU residency is not solved by default.

## Pattern for re-engagement nudges (affects vendor choice less than it seems)

"Haven't watched in 7 days" depends on *our* data (watch history in SQLite). There are two ways to build it:

1. **Our cron triggers the vendor.** A daily job queries inactive Students and triggers a `reengagement` workflow. The vendor applies throttling and preferences. This works with any vendor and avoids long in-workflow delays, so it also works on Novu Free.
2. **Vendor delay with cancel.** Each watch event triggers a workflow with a 7-day delay, which gets cancelled on the next watch. This needs long delays and workflow cancellation (Knock supports both, Novu needs Pro for delays over 1 day [N4], Courier delay ≤93 days [C5]). Cancellation semantics were not verified per vendor in this pass.

Option 1 is the simpler, vendor-neutral default for a single-server app.

## Shortlist for the grilling ticket

1. **Novu Cloud (EU region), Pro tier.** Meets every criterion, is cheapest, and has an OSS exit. Main risk: UI polish and whether we need a hosted email preference page.
2. **Courier (EU datacenter, Business).** Meets EU residency, has a hosted preference page and usage pricing. Main risk: digest may be Enterprise-gated.
3. **Knock.** Best developer experience and scheduling. Only viable if EU residency ships (re-check in early 2027) or EU residency is not a hard requirement.

Excluded: SuprSend (EU and key features are Enterprise or $250), MagicBell (weak workflows, no EU). DIY stays the fallback benchmark if no vendor passes EU residency plus budget.

**Open questions for the grilling ticket:** Is EU residency a hard requirement? Do we need SMS at launch? What monthly budget ceiling? Do we need digests at launch, or only throttling?

## Sources (accessed 2026-11-29)

- [K1] Knock pricing: https://knock.app/pricing
- [K2] Knock React in-app feed: https://docs.knock.app/in-app-ui/react/feed
- [K3] Knock workflow functions: https://docs.knock.app/designing-workflows/overview
- [K4] Knock preferences / hosted preference center: https://docs.knock.app/preferences/overview
- [K5] Knock integrations: https://docs.knock.app/integrations/overview
- [K6] Knock schedules: https://docs.knock.app/concepts/schedules
- [K7] Knock plans and usage (EU residency "coming soon"): https://docs.knock.app/manage-your-account/knock-plans
- [N1] Novu pricing: https://novu.co/pricing
- [N2] Novu self-hosted vs cloud: https://docs.novu.co/community/self-hosted-and-novu-cloud
- [N3] Novu Inbox overview: https://docs.novu.co/platform/inbox/overview
- [N4] Novu limits (delay/digest/throttle durations per tier): https://docs.novu.co/platform/developer/limits and https://docs.novu.co/platform/workflow/add-and-configure-steps/configure-action-steps/delay
- [N5] Novu repo licences (`LICENSE-MIT`, `LICENSE-ENTERPRISE`): https://github.com/novuhq/novu
- [N6] Novu Docker self-hosting: https://docs.novu.co/community/self-hosting-novu/deploy-with-docker
- [C1] Courier pricing: https://www.courier.com/pricing
- [C2] Courier data residency: https://www.courier.com/docs/security/data-residency
- [C3] Courier Inbox overview: https://www.courier.com/docs/platform/inbox/inbox-overview
- [C5] Courier Journeys (delay, throttle, digest, preferences): https://www.courier.com/docs/journeys/overview
- [S1] SuprSend pricing: https://www.suprsend.com/pricing
- [S3] SuprSend React inbox: https://docs.suprsend.com/docs/inbox-react
- [S4] SuprSend hosted preference page: https://docs.suprsend.com/docs/user-preferences
- [S5] SuprSend workflow nodes: https://docs.suprsend.com/docs/digest, https://docs.suprsend.com/docs/batch, https://docs.suprsend.com/docs/workflows
- [M1] MagicBell pricing: https://www.magicbell.com/pricing
- [M2] MagicBell docs: https://www.magicbell.com/docs
- [M3] MagicBell React: https://www.magicbell.com/docs/libraries/magicbell-react
- [M4] MagicBell workflows: https://www.magicbell.com/workflows
- [R1] Resend pricing: https://resend.com/pricing
- [R2] Resend regions: https://resend.com/docs/dashboard/domains/regions
- [P1] Postmark pricing: https://postmarkapp.com/pricing
- [T1] Twilio SMS pricing, Germany: https://www.twilio.com/en-us/sms/pricing/de
