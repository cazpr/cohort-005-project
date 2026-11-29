# What consent rules apply to marketing vs transactional email and SMS?

Research for issue #5 (wayfinder map #3). Sources were checked on **2026-11-29**. This is a product-spec input, **not legal advice**. Items marked **[counsel]** need a lawyer before we ship.

Scope: Cadence sends email, SMS and in-app notifications to Students (EU and US) and Instructors. Example messages:

- **E1** "Your question was answered" (to a Student, after an Instructor replies)
- **E2** "New question on your course" (to an Instructor)
- **N1** "You haven't watched in 7 days" (re-engagement nudge)
- **N2** "New course you might like" (recommendation)

## TL;DR: what changes the spec

1. **Two message classes, set per notification type in config:** `service` (E1, E2) and `marketing` (N2, and N1 by default). The class decides consent, footer, unsubscribe scope and SMS rules. Don't infer it per send.
2. **Keep service messages clean.** No "courses you might like" blocks, coupons or upsell calls-to-action in E1/E2. Mixed content turns a service message into marketing under all three regimes ([CAN-SPAM 16 CFR 316.3(a)(2)](#us-email-can-spam); [CTIA Exhibit II](#us-sms-tcpa--ctia); [CJEU Inteligo para 45](#eu-gdpr--eprivacy)).
3. **Treat N1 ("haven't watched in 7 days") as marketing**, at least for SMS and for EU email. CTIA counts any message that "prompts Consumer to ... otherwise take action" as promotional, and the CJEU treated content that entices users towards paid content as direct marketing. A narrower classification is possible for a course the Student has already bought. **[counsel]**
4. **Consent matrix (defaults):**

   | | EU email | EU SMS | US email | US SMS |
   |---|---|---|---|---|
   | Service (E1, E2) | No marketing consent needed. Basis is the contract. Offer an off switch in preferences | Explicit SMS opt-in (product choice plus CTIA) | No consent needed. Offer an off switch | Express consent: an SMS opt-in checkbox when the number is captured |
   | Marketing (N1, N2) | Opt-in **or** soft opt-in (existing customer, similar product, opt-out offered at sign-up and in every message) | Same as EU email: opt-in or soft opt-in | Opt-out model. No prior consent, but unsubscribe + ad label + postal address | **Prior express written consent**: a separate, unticked checkbox, not a condition of purchase |

5. **Unsubscribe scope is per class:** "unsubscribe" in a marketing email turns off **all marketing email**, not just that one nudge type. Per-type toggles are fine on top of that. An SMS STOP reply to a marketing text revokes **all marketing SMS**. STOP on a service text may revoke just that service category ([47 CFR 64.1200(a)(10)](#us-sms-tcpa--ctia)), but the simplest compliant behaviour is to turn SMS off entirely and confirm.
6. **SMS keyword handling:** recognise STOP, QUIT, END, REVOKE, OPT OUT, CANCEL and UNSUBSCRIBE, case- and punctuation-insensitive. Send one confirmation within 5 minutes with no marketing in it. Honour the request within 10 business days, and in practice immediately. Answer **HELP** with the program name and support contact. Every text names "Cadence" and carries a STOP hint.
7. **Consent ledger (append-only):** user, channel, class, granted/revoked, timestamp, source (form/keyword/settings/STOP), exact wording shown, IP/user agent, phone number or email. Keep it for the life of the relationship and **at least 6 months after opt-out** (CTIA). Keep it longer while claims are possible **[counsel: retention period]**.
8. **Quiet hours:** marketing SMS only **08:00–21:00 recipient local time** (federal TCPA floor; some states are stricter, **[counsel]**). That needs a timezone per user. Use the same window as a product default for email nudges. It is not legally required for email.
9. **Email plumbing:** marketing email needs a working unsubscribe link (honoured within 10 business days, live for 30 days after send), a postal address, a clear "this is promotional" signal (US) and RFC 8058 one-click `List-Unsubscribe` headers (Gmail's bulk-sender rule).

---

## EU: GDPR + ePrivacy

### The rules

- **ePrivacy Art 13(1):** email "for the purposes of direct marketing may be allowed only in respect of subscribers or users who have given their prior consent." ([Directive 2002/58/EC, consolidated][eprivacy])
- **"Electronic mail" includes SMS.** Art 2(h) defines it as "any text, voice, sound or image message sent over a public communications network which can be stored ... until it is collected." So Art 13 covers SMS as well as email. ([eprivacy])
- **Soft opt-in, Art 13(2):** where we obtain a customer's email "in the context of the sale of a product or a service", we may use it "for direct marketing of its own similar products or services provided that customers clearly and distinctly are given the opportunity to object, free of charge and in an easy manner ... at the time of their collection and on the occasion of each message". ([eprivacy])
- **Art 13(4):** direct-marketing email must not hide the sender and must have "a valid address to which the recipient may send a request that such communications cease". ([eprivacy])
- **What counts as direct marketing (CJEU, C-654/23 *Inteligo Media*, 13 Nov 2025):** communications "which pursue a commercial purpose and are addressed directly and individually to a consumer" (para 41, citing C-102/20 *StWL*). A newsletter that is "intended to entice the users concerned to access the paid content ... pursues a commercial purpose" (para 45), even though it also had informational content. ([Inteligo judgment][inteligo])
- **Soft opt-in is broader than "paid customer" (same judgment):** creating a **free account** that unlocks paid upgrades counts as "in the context of the sale of a product or a service". When Art 13(2) applies, GDPR Art 6(1) lawful-basis conditions "are not applicable" to that use of the email (operative part 1 and 2). ([inteligo])
- **GDPR Art 7(1):** "the controller shall be able to demonstrate that the data subject has consented". This is the basis for the consent ledger. ([GDPR][gdpr])
- **GDPR Art 7(3):** "It shall be as easy to withdraw as to give consent." ([gdpr])
- **GDPR Art 7(2) and 7(4):** the consent request must be "clearly distinguishable from the other matters". Service can't be made conditional on consent that isn't necessary for it, so the marketing checkbox can't be bundled into the terms of service. ([gdpr])
- **GDPR Art 21(2)–(4):** a right to object to direct marketing "at any time", "which includes profiling to the extent that it is related to such direct marketing". After an objection, the data "shall no longer be processed for such purposes". The right must be flagged "explicitly ... clearly and separately" at the latest at first communication. This matters for N2, which is recommendation profiling. ([gdpr]; recital 70)

### Classification of our examples (EU)

| Msg | Class | Why |
|---|---|---|
| E1 answered | Service | Responds to the Student's own action within the service they use. No commercial purpose if kept clean. |
| E2 new question | Service | Operational message to an Instructor about their course. Instructors may be businesses, but Art 13 applies to natural persons (Art 13(5)). Either way it is not marketing. |
| N1 7-day nudge | **Marketing (treat as)** | Its aim is to drive usage, and usually retention or renewal. Under the *Inteligo* "entice ... commercial purpose" test it is likely direct marketing. It could be argued to be a service message for an already-purchased course with no upsell. **[counsel]** |
| N2 new course | Marketing | Promotes a product for sale. Soft opt-in can cover it: courses are "similar products" to courses. |

**Soft opt-in conditions for N1/N2 (spec):** (a) the email or phone was collected at sign-up or purchase; (b) the sign-up screen shows an unticked-by-default "no marketing" option or an equivalent visible opt-out (the *opportunity to object at collection*); (c) every marketing message has a one-click opt-out; (d) only Cadence's own courses are promoted, never third parties. Member-state implementations differ (for example Germany's UWG §7(3) adds its own conditions), and some DPAs read "similar" narrowly. **[counsel: confirm per main markets]**

**In-app inbox:** our own inbox is probably not "electronic mail sent over a public communications network", so Art 13 consent likely doesn't apply. GDPR Art 21 objection to marketing still does. So the marketing off-switch should also suppress marketing in the in-app inbox. **[counsel, low priority]**

**Quiet hours (EU):** no EU-level rule for email or SMS. Some member states regulate telemarketing call hours nationally. Not researched per country. **[counsel if SMS marketing goes to the EU]**

## US email: CAN-SPAM

- **Primary-purpose test ([16 CFR 316.3][canspam]):** all-commercial content means commercial. Mixed commercial + transactional content is commercial if the subject line suggests promotion **or** the transactional content doesn't appear "in whole or in substantial part, at the beginning of the body" (316.3(a)(2)).
- **Transactional or relationship content (316.3(c)):** includes content "to deliver goods or services ... that the recipient is entitled to receive under the terms of a transaction" (c)(5), and notices of "a change in the recipient's standing or status" in an ongoing subscription or account (c)(3). E1 and E2 fit here, or at worst are non-commercial "other content". Either way the opt-out and labelling rules don't apply. The FTC says these categories are read "narrowly". ([FTC compliance guide][ftc])
- **Commercial email requirements (FTC guide; 15 U.S.C. 7704):** no false headers or deceptive subject lines; identify the message as an ad; include a valid physical postal address; give a clear opt-out; honour it within **10 business days**; the mechanism must work for **at least 30 days** after sending; charge no fee. ([ftc])
- **[16 CFR 316.5][canspam]:** to opt out we may not ask for more than the email address and opt-out preferences, or any step beyond a reply email or "visiting a single Internet Web page". **No login wall on the unsubscribe page.**
- **No prior consent** is needed for commercial email in the US. The opt-out model applies. EU users still need the EU rules, so simplest is one global rule: marketing email needs opt-in or soft opt-in everywhere.
- **Penalty:** up to $53,088 per violating email (FTC guide, as of fetch date). ([ftc])
- **Deliverability, not law:** Gmail requires bulk senders (5,000+/day) to support one-click unsubscribe (`List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click`, RFC 8058) on marketing and subscribed mail, plus a visible unsubscribe link, and to keep spam rates under 0.30%. ([Google sender guidelines][google]) We're well below 5,000/day, but the notification services support this cheaply. Spec it.

## US SMS: TCPA + CTIA

### TCPA (FCC rules, 47 CFR 64.1200, current text incl. amendments effective 2026-11-25)

- **Informational texts (E1, E2)** sent with an autodialer need "prior express consent" ([64.1200(a)(1)][tcpa]). **Marketing texts** ("includes or introduces an advertisement or constitutes telemarketing") need **"prior express written consent"** ([64.1200(a)(2)][tcpa]).
- **Prior express written consent ([64.1200(f)(9)][tcpa]):** a signed agreement (an e-signature or checkbox counts if valid under E-SIGN/state law) naming the phone number. It must clearly disclose that the person authorises marketing texts, and that they are "not required to sign the agreement ... as a condition of purchasing". So the **SMS-marketing checkbox must be separate, optional and not tied to buying a course**.
- **Telemarketing ([64.1200(f)(13)][tcpa])** means encouraging "the purchase or rental of ... goods, or services". N2 clearly qualifies. N1 is arguable (see CTIA below, which is stricter).
- **Is our sender an "autodialer"?** *Facebook v. Duguid* (2021) narrowed the federal ATDS definition, so some platform texts may fall outside (a)(1)/(a)(2). Don't design around this: CTIA/carrier rules and state laws require consent anyway. **[counsel]**
- **Revocation ([64.1200(a)(10)–(12)][tcpa], amended by [FCC 26-67, 91 FR 67214][fr], effective 2026-11-25):**
  - Callers may designate an **exclusive** revocation method, including replying with "stop," "quit," "end," "revoke," "opt out," "cancel," or "unsubscribe". Including one of those words in each text is enough disclosure, provided all seven are recognised.
  - A revocation in reply to an **informational** text may be treated as applying "only to the specific category of informational ... text messages to which the revocation was directed". A revocation in reply to a **marketing** text revokes **all** marketing texts.
  - Honour it "within a reasonable time not to exceed ten business days".
  - A single confirmation text is allowed if it "merely confirms" and has no marketing. Within **5 minutes** it is presumed fine.
  - If we **don't** designate an exclusive method, we must honour revocation "by any reasonable means" (a)(11): support emails, a reply like "please stop texting me", and so on. **Spec: designate reply-keyword + the settings page as the exclusive methods, and say so in texts.**
- **Quiet hours ([64.1200(c)(1)][tcpa]):** no telephone solicitation "before the hour of 8 a.m. or after 9 p.m. (local time at the called party's location)". This applies to texts to wireless numbers ([64.1200(e)][tcpa]). Strictly, the definition of "telephone solicitation" ([(f)(15)][tcpa]) excludes people who gave "prior express invitation or permission", so consented marketing may be outside it. We still apply the window to all marketing SMS: it's cheap, and **state "mini-TCPAs"** (e.g. Florida's FTSA, whose "telephonic sales call" explicitly includes text messages, [Fla. Stat. 501.059(1)(j)][fl]) add their own rules, which we didn't fully check. **[counsel: state time windows and frequency caps]**

### CTIA Messaging Principles and Best Practices (May 2023)

Not law, but carriers enforce it through 10DLC/short-code vetting, and non-compliant traffic gets filtered or blocked. ([CTIA MPBP][ctia])

- **Three classes (Exhibit II):**
  - *Conversational*: consent is implied.
  - *Informational*: "appointment reminders, welcome texts, and alerts". Needs express consent, given for "a specific informational purpose".
  - *Promotional*: contains a sales or marketing promotion, or "prompts Consumer to buy something, go somewhere, or otherwise take action". Needs express written consent. "Adding a call-to-action (e.g., a coupon code to an informational text) may place the message in the promotional category."
  - **Result: E1/E2 are informational. N1 and N2 are promotional.**
- **Call-to-action at opt-in (5.1.1):** program description; the sending number; the sender's identity; opt-in language and any fees ("Msg & data rates may apply"); terms, opt-out instructions, support contact and privacy policy link.
- **Opt-in confirmation for recurring messages (5.1.2.1):** program name, customer-care contact or HELP, how to opt out, that messages recur and how often, and fees.
- **Consent records (5.1.2):** retain the timestamp, medium, "capture of experience (e.g., language and action) used to secure consent", the campaign, the IP address, the phone number, and the identity of the consenter.
- **One opt-in per campaign (5.1.2.2):** consent "should not be transferable" and applies "only to the campaign(s) ... for which it was intended". So **service SMS consent does not cover marketing SMS**.
- **Opt-out (5.1.3):** support multiple mechanisms; send one final confirmation per campaign, then nothing. Act on natural-language opt-outs ("stop, end, unsubscribe, cancel, quit, 'please opt me out'"). Ignore case and punctuation differences.
- **Deactivated numbers (5.1.5):** process carrier deactivation files regularly and remove the numbers. Recycled numbers are a real TCPA risk.
- **Record retention and HELP ([CTIA Short Code Monitoring Handbook v1.9][ctia-sc]):**
  - Keep opt-in and opt-out records "until a minimum of six months after the Consumer has opted out" (3.8.1).
  - "Message Senders must respond to messages containing the HELP keyword with the Program name and further information about how to contact the Message Sender."

### SMS product requirements (summary)

1. **Phone capture:** E.164 number with country, plus an **OTP verification** before any SMS. This stops texts to numbers that belong to someone else.
2. **Two separate, unticked checkboxes:** "Text me about activity (answers to my questions)" and "Text me course recommendations and reminders". Show the CTIA disclosures beside them.
3. Send an opt-in confirmation text for each class.
4. Prefix every text with "Cadence:" and end it with "Reply STOP to opt out" (HELP also works).
5. Handle the inbound keywords STOP/HELP/START. Most providers (Twilio and others) do this automatically, but **our preference store must sync with the provider's opt-out list**.
6. If a number is cleared or changed, delete its SMS consent. Consent belongs to the number.

## Consent record: minimum schema (all channels)

`consent_event(id, user_id, channel[email|sms|in_app], class[service|marketing], action[grant|revoke], source[signup_form|settings|sms_keyword|email_unsubscribe|support], wording_version, wording_text_hash, destination[email|E.164], ip, user_agent, created_at)`

Append-only. Current state is derived from the latest event per (user, channel, class), with optional per-type overrides. Sources: GDPR Art 7(1); CTIA 5.1.2; Handbook 3.8.1.

## Open questions for counsel

1. Is N1 ("you haven't watched in 7 days", about a course already bought, with no upsell) a service message or direct marketing under ePrivacy Art 13, in our main EU markets?
2. Does soft opt-in cover SMS marketing to EU Students who bought a course, per member state? Is a free Cadence account enough (*Inteligo*)?
3. Which state mini-TCPA rules (time windows, frequency caps, consent form) apply to US marketing SMS, and do they force tighter quiet hours than 08:00–21:00?
4. How long to retain consent records after revocation (limitation periods vs GDPR storage limitation)?
5. Are Instructors "consumers" or businesses for these rules? This only matters if we ever market to them.

## Sources

- [eprivacy]: Directive 2002/58/EC, consolidated 2009-12-19 (Art 2(h), Art 13). <https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219> (text retrieved via the EU Publications Office, `publications.europa.eu/resource/celex/02002L0058-20091219`)
- [gdpr]: Regulation (EU) 2016/679 (Arts 7, 21; recitals 47, 70). <https://eur-lex.europa.eu/eli/reg/2016/679/oj>
- [inteligo]: CJEU C-654/23 *Inteligo Media*, judgment 13 Nov 2025 (paras 41–45, operative part). <https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62023CJ0654>
- EDPB Guidelines 05/2020 on consent (further reading on granularity, demonstrating consent, withdrawal; not quoted here). <https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-052020-consent-under-regulation-2016679_en>
- [canspam]: 16 CFR Part 316 (316.3 primary purpose, 316.5 no fee/extra steps), eCFR as of 2026-11-25. <https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-316>
- [ftc]: FTC, *CAN-SPAM Act: A Compliance Guide for Business*. <https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business>
- [tcpa]: 47 CFR 64.1200, eCFR version of 2026-11-25. <https://www.ecfr.gov/current/title-47/chapter-I/subchapter-B/part-64/subpart-L/section-64.1200>
- [fr]: FCC 26-67, "Enhancing the Ability of Consumers To Control the Robocalls", 91 FR 67214 (published 2026-10-26, effective 2026-11-25). <https://www.federalregister.gov/documents/2026/10/26/2026-21821/enhancing-the-ability-of-consumers-to-control-the-robocalls>
- *Facebook, Inc. v. Duguid*, 592 U.S. 395 (2021). Cited from knowledge, not re-fetched.
- [fl]: Florida Statutes 501.059 (Telephone Solicitation). <http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0500-0599/0501/Sections/0501.059.html>
- [ctia]: CTIA Messaging Principles and Best Practices, May 2023 (Exhibit II, 5.1.1–5.1.5). <https://api.ctia.org/wp-content/uploads/2023/05/230523-CTIA-Messaging-Principles-and-Best-Practices-FINAL.pdf>
- [ctia-sc]: CTIA Short Code Monitoring Handbook v1.9 (3.8.1 records, HELP). <https://api.ctia.org/wp-content/uploads/2024/01/CTIA-Short-Code-Monitoring-Handbook-v1.9-FINAL.pdf>
- [google]: Google, Email sender guidelines. <https://support.google.com/a/answer/81126>

[eprivacy]: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:02002L0058-20091219
[gdpr]: https://eur-lex.europa.eu/eli/reg/2016/679/oj
[inteligo]: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:62023CJ0654
[canspam]: https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-316
[ftc]: https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business
[tcpa]: https://www.ecfr.gov/current/title-47/chapter-I/subchapter-B/part-64/subpart-L/section-64.1200
[fr]: https://www.federalregister.gov/documents/2026/10/26/2026-21821/enhancing-the-ability-of-consumers-to-control-the-robocalls
[fl]: http://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0500-0599/0501/Sections/0501.059.html
[ctia]: https://api.ctia.org/wp-content/uploads/2023/05/230523-CTIA-Messaging-Principles-and-Best-Practices-FINAL.pdf
[ctia-sc]: https://api.ctia.org/wp-content/uploads/2024/01/CTIA-Short-Code-Monitoring-Handbook-v1.9-FINAL.pdf
[google]: https://support.google.com/a/answer/81126
