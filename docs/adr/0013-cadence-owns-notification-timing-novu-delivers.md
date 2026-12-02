# Cadence owns notification timing; Novu delivers

Notifications run on Novu Cloud in the EU region, starting on the Free tier and moving to Pro when we pass 10k workflow runs a month. Cadence decides *when* a message goes out and *what goes in it*. That covers the daily inactivity-nudge job, the hold on new lessons with **Don't notify**, the Instructor's daily digest at their chosen hour, and skipping email or SMS while the recipient is active in the app. Cadence then triggers one Novu workflow for each finished message. Novu delivers the message, keeps the Student inbox, stores preferences and applies throttling. These timing rules depend on our own data, and the new-lessons hold needs a preview for the Instructor, so keeping them in Cadence lets them work on any Novu tier and on any vendor.

## Considered Options

- **Use the vendor's delay, digest and cancel steps.** Rejected. Novu Free caps delays and digests at 1 day. Courier's pricing page lists digest under Enterprise. The rules would also be split between our code and the vendor's dashboard.
- **Courier (EU datacenter, Business).** This was the fallback. It costs about 4× more at our volume and has no self-host exit. Its hosted preference page doesn't help us, because the preferences page lives in Cadence anyway.
- **Knock.** Rejected. It has no EU data residency yet, and its first paid tier is $250 a month.

## Consequences

- We don't use Novu's digest or long-delay steps, even though they exist.
- The preferences page lives in Cadence and reads and writes Novu's preference API. Unsubscribe links land on this page.
- The email provider behind Novu must also keep its data in the EU.
