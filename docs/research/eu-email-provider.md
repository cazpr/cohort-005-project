# Which EU-resident email provider does Novu send through?

Research for issue #12 (wayfinder map #3). Sources were checked on **2026-12-02**. Prices and data-residency statements change, so check them again before signing anything.

## What we need

Cadence triggers Novu Cloud (EU region) workflows, and Novu sends email through a provider we connect (see `docs/adr/0013-cadence-owns-notification-timing-novu-delivers.md`). EU data residency is a hard requirement. It covers what the provider **stores** (recipient addresses, message logs, content, suppression lists), not just where it sends from. Earlier research found that Resend fails this: it can send from eu-west-1, but stores account data and logs in the US.

Volume: about **24k emails a month** (see `docs/research/notification-services.md` on `research/notification-services`).

## Comparison at a glance

| | Mailgun (EU region) | Brevo | Amazon SES (eu-central-1) | Scaleway TEM | Mailjet |
|---|---|---|---|---|---|
| Stored data in the EU? | **Yes for message data.** Messages, event logs, suppression lists, stats and IPs live in the domain's region. Account data, API keys and domain names are global [MG1] | **Yes.** Hosting on OVH (France) and GCP (Belgium). Cloudflare CDN (US/EU) and Zendesk support (EU/US) are sub-processors [B1] | **Mostly.** The suppression list is per region [S2], but SES also copies hard bounces to its *global* suppression list [S2]. AWS is a US company | **Yes, strongest.** TEM runs only in `fr-par` [SC1]. "No personal data is transferred outside the EU", and no non-EU sub-processors for TEM [SC2] | Data in GCP Frankfurt and Saint-Ghislain (BE). Transfers outside the EU are not addressed [MJ1] |
| Novu integration | Native. Set base URL `https://api.eu.mailgun.net/` [N2] | Native (API key) [N3] | Native. Set region, otherwise it defaults to `us-east-1` [N4] | **None.** Use Novu **Custom SMTP** [N1][N6] | Native [N1] |
| Bounces/complaints in Novu (Email Activity Tracking) | Yes. Complaint → `complaint`, permanent fail → `rejected` [N5] | Yes, but Novu maps Brevo `complaint` → `delivered`, which looks like a bug [N5] | Yes, through an SES configuration set. Complaint → `complaint`, bounce → `bounced` [N4][N5] | No. Custom SMTP isn't on the tracking list [N5]. Events only reach Scaleway webhooks (1 per domain on Essential) [SC3] | No [N5] |
| Provider-side suppression | Automatic suppression lists (bounces, complaints) per region [MG1] | Automatic blocklisting (not verified on primary docs in this pass) | Account suppression list for bounces and complaints, on by default for accounts since 2019. Gmail sends no complaint data [S2] | Automatic blocklist for hard bounces. Soft bounces are retried for up to 72 h. You can unblock but not add addresses on Essential [SC3] | Not checked |
| Price at ~24k/month | **Foundation $35/mo** (50k included). Basic would cost $15 + 14k × $1.80/1k ≈ $40 [MG2] | Starter **from €7/mo** (base tier). The price for the ~25k tier isn't in the static pricing page; check it live. Free (300/day) is too small [B2] | **≈ $2.40/mo** (à la carte $0.10/1k) or ≈ $3.84 (Essentials $0.16/1k) [S1] | **≈ €5.93/mo** on Essential: 300 free, then €0.25/1k, no fixed fee [SC3] | Essential $17.10 for 15k. The picker jumps to 50k, so 24k needs a higher tier [MJ2] |
| Domain setup | SPF TXT, DKIM TXT, MX, tracking CNAME [MG3]. DMARC is yours to add | API key plus authenticated sender or domain [N3]. DKIM/DMARC records in Brevo (not verified in detail) | Easy DKIM CNAMEs (automatic on Route 53) [S3], custom MAIL FROM for SPF alignment, DMARC yours. **Also: leave the SES sandbox through a production-access request, IAM user, config set + event destination** | SPF, DKIM, DMARC and MX set by hand (automatic if DNS is on Scaleway). Recursive SPF `include` is not supported [SC1][SC4] | Not checked |
| Other gotchas | Log retention 5 days on Foundation, 1 day on Basic [MG2] | It's a marketing suite. Transactional is one feature of it | The most ops work: AWS account, IAM, sandbox exit, event plumbing | Default quota of **10k emails/month**, so we need a support request to raise it [SC1]. Novu Cloud has no fixed IP, so the SMTP server must accept public connections [N6] (fine for Scaleway) | No Novu activity tracking |

## Notes per candidate

### Mailgun (EU region): recommended
- Region is chosen per domain. An EU domain keeps "Sending domains, Messages, event logs, suppression lists, tags, statistics, routes and IP addresses" in the EU, and "Message data including delivery events, analytics and backups are processed and stored in your region." Only account-level data (users, billing, API keys, domain names) is global [MG1]. No recipient data is global.
- Self-serve sign-up offers EU [MG1]. No plan restriction on EU was found [MG2].
- Novu supports it natively with the EU base URL [N2], and Email Activity Tracking gives us bounces and complaints in Novu [N5].
- Trade-off: a US-headquartered vendor (Sinch group). If the requirement grows from "stored in the EU" to "no US-parent provider", Mailgun fails and Scaleway or Brevo win.

### Brevo: EU-native runner-up
- French company with all core hosting in France and Belgium [B1]. Its US sub-processors (Cloudflare CDN, Zendesk support, optional AI and SMS features) sit at the edges [B1].
- Native Novu integration, but Novu maps Brevo complaints to `delivered` [N5]. Complaints would stay invisible in Novu, although Brevo would still act on them. We didn't confirm the price at our volume.

### Scaleway TEM: the purest residency, but Novu can't see it
- Only option with an explicit "no data leaves the EU, no non-EU sub-processors" statement for this service [SC2]. Cheapest at about €6/mo [SC3].
- No native Novu integration. Through Custom SMTP, Novu sees only "accepted by SMTP", never bounces or complaints [N5][N6]. If we needed bounce data in Cadence, we'd have to wire Scaleway's webhook ourselves.
- Default 10k/month quota needs a support ticket. Recursive SPF include isn't supported [SC1].

### Amazon SES (eu-central-1): cheapest, most ops work
- Costs only a few dollars a month at our volume [S1]. Suppression list is per region [S2].
- Caveat for a strict reading: SES adds hard-bounced addresses to its global suppression list [S2], so some recipient addresses leave the regional boundary.
- Setup is the heaviest: sandbox exit, IAM keys, configuration set and event destination for Novu tracking, custom MAIL FROM for SPF alignment.

### Mailjet: not shortlisted
- EU-hosted [MJ1], with a native Novu integration but no activity tracking [N5], and an awkward pricing step at our volume [MJ2].

## Shortlist and recommendation

1. **Mailgun EU, Foundation ($35/mo).** All message data, logs and suppressions are stored in the EU. Native Novu integration with bounce and complaint tracking, automatic suppression, and a simple DNS setup. Main risk: US parent company.
2. **Brevo.** Fully EU-hosted, EU company, native in Novu. Risks: Novu's complaint mapping bug and an unverified price at 24k.
3. **Scaleway TEM.** Pick this if "EU company, no US sub-processors" becomes a requirement. Costs about €6/mo, but there's no bounce feedback in Novu and the quota needs raising.

Not recommended: SES, which needs the most ops work and has the global suppression-list caveat; Mailjet, which has no tracking in Novu; and Resend, which stores data in the US.

**Open questions:** Does "EU residency" also exclude US-parent vendors (CLOUD Act)? If yes, use Scaleway or Brevo. Confirm Brevo's price for the 25k tier and whether its auto-blocklist covers complaints.

## Sources (accessed 2026-12-02)

- [N1] Novu email integrations list: https://docs.novu.co/platform/integrations/email
- [N2] Novu Mailgun integration (EU base URL): https://docs.novu.co/platform/integrations/email/mailgun
- [N3] Novu Brevo integration: https://docs.novu.co/platform/integrations/email/brevo
- [N4] Novu Amazon SES integration (region, configuration set): https://docs.novu.co/platform/integrations/email/amazon-ses
- [N5] Novu Email Activity Tracking (supported providers, event mapping): https://docs.novu.co/platform/integrations/email/activity-tracking
- [N6] Novu Custom SMTP integration: https://docs.novu.co/platform/integrations/email/custom-smtp
- [MG1] Mailgun regions (regional vs global data): https://www.mailgun.com/regions
- [MG2] Mailgun pricing: https://www.mailgun.com/pricing/
- [MG3] Mailgun domain verification DNS records: https://documentation.mailgun.com/docs/mailgun/user-manual/domains/domains-verify
- [B1] Brevo Terms of Service, DPA sub-processor table (hosting OVH France, GCP Belgium): https://www.brevo.com/legal/termsofuse/
- [B2] Brevo pricing (Starter offer metadata €7/mo): https://www.brevo.com/pricing/
- [S1] Amazon SES pricing: https://aws.amazon.com/ses/pricing/
- [S2] Amazon SES account-level suppression list: https://docs.aws.amazon.com/ses/latest/dg/sending-email-suppression-list.html
- [S3] Amazon SES Easy DKIM: https://docs.aws.amazon.com/ses/latest/dg/send-email-authentication-dkim-easy.html
- [SC1] Scaleway TEM capabilities and limits (fr-par only, quotas, SPF include): https://www.scaleway.com/en/docs/transactional-email/reference-content/tem-capabilities-and-limits/ (read via the docs source at https://github.com/scaleway/docs-content, because scaleway.com returned 403 to automated fetches)
- [SC2] Scaleway TEM FAQ (no transfers outside the EU, no non-EU sub-processors): https://www.scaleway.com/en/docs/transactional-email/faq/
- [SC3] Scaleway TEM concepts and plans (Essential €0.25/1k after 300 free, blocklist, webhooks): https://www.scaleway.com/en/docs/transactional-email/concepts/ and https://www.scaleway.com/en/docs/transactional-email/how-to/manage-tem-plans/
- [SC4] Scaleway TEM domain configuration: https://www.scaleway.com/en/docs/transactional-email/how-to/configure-domain-with-transactional-email/
- [MJ1] Mailjet security and privacy: https://www.mailjet.com/security-privacy/
- [MJ2] Mailjet pricing: https://www.mailjet.com/pricing/
