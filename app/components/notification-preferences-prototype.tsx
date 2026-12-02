// PROTOTYPE — throwaway. Notification preferences page variants (wayfinder
// ticket #11). In-memory state only; in the real build this is a Cadence page
// backed by Novu's preference API. Variant follows the same `?variant=` param
// as the inbox prototype.
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Card, CardContent, CardHeader } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import { UserRole } from "~/db/schema";
import { cn } from "~/lib/utils";
import { AlertTriangle, Lock, MailCheck } from "lucide-react";

interface Course {
  id: number;
  title: string;
}

type Delivery = "immediate" | "digest" | "off";

interface Prefs {
  answeredInApp: boolean;
  answeredEmail: boolean;
  newsInApp: boolean; // new lessons + Course Updates
  newsEmail: boolean; // marketing email: new lessons, Course Updates, Nudges
  nudgeEmail: boolean;
  perCourse: Record<number, { news: boolean; nudges: boolean }>;
  questionDelivery: Delivery;
  digestHour: number;
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const fmtHour = (h: number) => `${String(h).padStart(2, "0")}:00`;

function Toggle({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40",
        checked ? "bg-primary" : "bg-muted-foreground/30"
      )}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-4" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

function HourSelect({
  value,
  onChange,
}: {
  value: number;
  onChange: (h: number) => void;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="rounded-md border bg-background px-2 py-1 text-sm"
    >
      {HOURS.map((h) => (
        <option key={h} value={h}>
          {fmtHour(h)}
        </option>
      ))}
    </select>
  );
}

// Shared across variants: Verified Email status (ticket "Do we verify email
// addresses…") and the unsubscribe landing notice (unsubscribe links land here).
function EmailStatus({ email }: { email: string }) {
  const [verified, setVerified] = useState(false);
  const [sent, setSent] = useState(false);
  if (verified)
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <MailCheck className="size-4 text-green-600" />
        Notification emails go to <strong>{email}</strong>.
        <button
          onClick={() => setVerified(false)}
          className="ml-auto text-xs underline"
        >
          (stub: unverify)
        </button>
      </div>
    );
  return (
    <div className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
      <div className="flex-1">
        <div className="font-medium">Verify {email} to get emails</div>
        <div className="text-muted-foreground">
          Until then, notifications only show in Cadence.
        </div>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="outline" disabled={sent} onClick={() => setSent(true)}>
            {sent ? "Sent — check your inbox" : "Resend link"}
          </Button>
          <button onClick={() => setVerified(true)} className="text-xs underline">
            (stub: verify)
          </button>
        </div>
      </div>
    </div>
  );
}

function UnsubscribedNotice({ onUndo }: { onUndo: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-md bg-muted p-3 text-sm">
      You won't get course news emails any more. Notifications still show in
      Cadence.
      <button onClick={onUndo} className="ml-auto font-medium underline">
        Undo
      </button>
    </div>
  );
}

// ─── Variant A: matrix (notification × channel) ──────────────────────────────

function VariantA({ role, p, set }: VariantProps) {
  const studentRows: {
    name: string;
    hint: string;
    inApp: [boolean, ((v: boolean) => void) | null];
    email: [boolean, ((v: boolean) => void) | null];
  }[] = [
    {
      name: "Question answered",
      hint: "Someone answers a Question you asked",
      inApp: [p.answeredInApp, (v) => set({ answeredInApp: v })],
      email: [p.answeredEmail, (v) => set({ answeredEmail: v })],
    },
    {
      name: "New lessons",
      hint: "Lessons added to a course you're taking",
      inApp: [p.newsInApp, (v) => set({ newsInApp: v })],
      email: [p.newsEmail, (v) => set({ newsEmail: v })],
    },
    {
      name: "Course Updates",
      hint: "Messages from your Instructor",
      inApp: [p.newsInApp, (v) => set({ newsInApp: v })],
      email: [p.newsEmail, (v) => set({ newsEmail: v })],
    },
    {
      name: "Reminders",
      hint: "When you haven't been back to a course for a while",
      inApp: [false, null],
      email: [p.nudgeEmail, (v) => set({ nudgeEmail: v })],
    },
  ];

  if (role === UserRole.Instructor)
    return (
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
            <th className="py-2 font-medium">Notification</th>
            <th className="py-2 font-medium">In Cadence</th>
            <th className="py-2 font-medium">Email</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          <tr>
            <td className="py-3">
              <div className="font-medium">New Question</div>
              <div className="text-xs text-muted-foreground">
                Covers all your courses
              </div>
            </td>
            <td className="py-3 text-muted-foreground">
              <Lock className="mr-1 inline size-3" />
              Count on Questions
            </td>
            <td className="py-3">
              <div className="flex items-center gap-2">
                <select
                  value={p.questionDelivery}
                  onChange={(e) =>
                    set({ questionDelivery: e.target.value as Delivery })
                  }
                  className="rounded-md border bg-background px-2 py-1 text-sm"
                >
                  <option value="immediate">Immediately</option>
                  <option value="digest">Daily digest</option>
                  <option value="off">Off</option>
                </select>
                {p.questionDelivery === "digest" && (
                  <HourSelect
                    value={p.digestHour}
                    onChange={(h) => set({ digestHour: h })}
                  />
                )}
              </div>
            </td>
          </tr>
          <tr>
            <td className="py-3">
              <div className="font-medium">Unanswered for 3 days</div>
              <div className="text-xs text-muted-foreground">
                Follows New Question
              </div>
            </td>
            <td className="py-3 text-muted-foreground">—</td>
            <td className="py-3 text-muted-foreground">
              {p.questionDelivery === "immediate"
                ? "Separate email"
                : p.questionDelivery === "digest"
                  ? "Top of digest"
                  : "Off"}
            </td>
          </tr>
        </tbody>
      </table>
    );

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
          <th className="py-2 font-medium">Notification</th>
          <th className="py-2 font-medium">In Cadence</th>
          <th className="py-2 font-medium">Email</th>
        </tr>
      </thead>
      <tbody className="divide-y">
        {studentRows.map((r) => (
          <tr key={r.name}>
            <td className="py-3">
              <div className="font-medium">{r.name}</div>
              <div className="text-xs text-muted-foreground">{r.hint}</div>
            </td>
            <td className="py-3">
              {r.inApp[1] ? (
                <Toggle checked={r.inApp[0]} onChange={r.inApp[1]} label={`${r.name} in Cadence`} />
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </td>
            <td className="py-3">
              <Toggle checked={r.email[0]} onChange={r.email[1]!} label={`${r.name} email`} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// ─── Variant B: plain-language sections with big radio cards ─────────────────

function RadioCard({
  checked,
  onSelect,
  title,
  hint,
  children,
}: {
  checked: boolean;
  onSelect: () => void;
  title: string;
  hint: string;
  children?: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors",
        checked ? "border-primary bg-primary/5" : "hover:bg-muted/50"
      )}
    >
      <input
        type="radio"
        checked={checked}
        onChange={onSelect}
        className="mt-1 accent-[var(--primary)]"
      />
      <div className="flex-1">
        <div className="font-medium">{title}</div>
        <div className="text-sm text-muted-foreground">{hint}</div>
        {children}
      </div>
    </label>
  );
}

function VariantB({ role, p, set }: VariantProps) {
  if (role === UserRole.Instructor)
    return (
      <div className="space-y-3">
        <h3 className="font-semibold">When a Student asks a Question</h3>
        <p className="text-sm text-muted-foreground">
          The number of Unanswered Questions always shows next to Questions in
          the sidebar.
        </p>
        <RadioCard
          checked={p.questionDelivery === "immediate"}
          onSelect={() => set({ questionDelivery: "immediate" })}
          title="Email me right away"
          hint="One email per Question, and a reminder if it's still unanswered after 3 days."
        />
        <RadioCard
          checked={p.questionDelivery === "digest"}
          onSelect={() => set({ questionDelivery: "digest" })}
          title="Email me once a day"
          hint="One email with every new Question from all your courses. Questions unanswered for 3 days go at the top."
        >
          {p.questionDelivery === "digest" && (
            <div className="mt-2 flex items-center gap-2 text-sm">
              Send it at
              <HourSelect
                value={p.digestHour}
                onChange={(h) => set({ digestHour: h })}
              />
              <span className="text-muted-foreground">your time</span>
            </div>
          )}
        </RadioCard>
        <RadioCard
          checked={p.questionDelivery === "off"}
          onSelect={() => set({ questionDelivery: "off" })}
          title="Don't email me"
          hint="I'll check the Questions page myself."
        />
      </div>
    );

  return (
    <div className="space-y-8">
      <section>
        <h3 className="font-semibold">Answers to your Questions</h3>
        <p className="mb-3 text-sm text-muted-foreground">
          When an Instructor or Team member answers a Question you asked.
        </p>
        <div className="space-y-2">
          <Line label="Show in Cadence" checked={p.answeredInApp} onChange={(v) => set({ answeredInApp: v })} />
          <Line label="Email me" checked={p.answeredEmail} onChange={(v) => set({ answeredEmail: v })} />
        </div>
      </section>
      <section>
        <h3 className="font-semibold">Course news</h3>
        <p className="mb-3 text-sm text-muted-foreground">
          New lessons and messages from your Instructors.
        </p>
        <div className="space-y-2">
          <Line label="Show in Cadence" checked={p.newsInApp} onChange={(v) => set({ newsInApp: v })} />
          <Line label="Email me" checked={p.newsEmail} onChange={(v) => set({ newsEmail: v })} />
        </div>
      </section>
      <section>
        <h3 className="font-semibold">Reminders to keep going</h3>
        <p className="mb-3 text-sm text-muted-foreground">
          At most one email a week, and only for courses you haven't opened in
          a while. We stop after three.
        </p>
        <Line label="Email me" checked={p.nudgeEmail} onChange={(v) => set({ nudgeEmail: v })} />
      </section>
    </div>
  );
}

function Line({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
      {label}
      <Toggle checked={checked} onChange={onChange} label={label} />
    </div>
  );
}

// ─── Variant C: sentence controls + per-course overrides ─────────────────────

function VariantC({ role, p, set, courses }: VariantProps) {
  if (role === UserRole.Instructor)
    return (
      <div className="rounded-lg border p-5 text-base leading-loose">
        Email me{" "}
        <select
          value={p.questionDelivery}
          onChange={(e) => set({ questionDelivery: e.target.value as Delivery })}
          className="rounded-md border bg-background px-2 py-0.5 font-medium"
        >
          <option value="immediate">about each new Question</option>
          <option value="digest">one daily digest of new Questions</option>
          <option value="off">nothing about Questions</option>
        </select>
        {p.questionDelivery === "digest" && (
          <>
            {" "}at{" "}
            <HourSelect value={p.digestHour} onChange={(h) => set({ digestHour: h })} />
          </>
        )}
        {p.questionDelivery !== "off" && (
          <span className="text-muted-foreground">
            , and remind me about Questions still unanswered after 3 days.
          </span>
        )}
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="space-y-2 rounded-lg border p-5 text-base leading-loose">
        <div>
          Email me when my Question is answered{" "}
          <Toggle checked={p.answeredEmail} onChange={(v) => set({ answeredEmail: v })} label="Answer emails" />
        </div>
        <div>
          Email me course news and reminders{" "}
          <Toggle
            checked={p.newsEmail}
            onChange={(v) => set({ newsEmail: v, nudgeEmail: v })}
            label="Course news emails"
          />
        </div>
        <div className="text-sm text-muted-foreground">
          Everything always shows in Cadence.
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-semibold">Per course</h3>
        <div className="divide-y rounded-lg border">
          <div className="grid grid-cols-[1fr_7rem_7rem] px-4 py-2 text-xs uppercase tracking-wider text-muted-foreground">
            <span>Course</span>
            <span>News email</span>
            <span>Reminders</span>
          </div>
          {courses.length === 0 && (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              You're not enrolled in any courses.
            </div>
          )}
          {courses.map((c) => {
            const v = p.perCourse[c.id] ?? { news: true, nudges: true };
            const setC = (patch: Partial<typeof v>) =>
              set({ perCourse: { ...p.perCourse, [c.id]: { ...v, ...patch } } });
            return (
              <div
                key={c.id}
                className={cn(
                  "grid grid-cols-[1fr_7rem_7rem] items-center px-4 py-3 text-sm",
                  !p.newsEmail && "opacity-50"
                )}
              >
                <span className="truncate pr-2">{c.title}</span>
                <Toggle checked={p.newsEmail && v.news} disabled={!p.newsEmail} onChange={(x) => setC({ news: x })} label={`${c.title} news`} />
                <Toggle checked={p.newsEmail && v.nudges} disabled={!p.newsEmail} onChange={(x) => setC({ nudges: x })} label={`${c.title} reminders`} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Wrapper ─────────────────────────────────────────────────────────────────

interface VariantProps {
  role: UserRole;
  p: Prefs;
  set: (patch: Partial<Prefs>) => void;
  courses: Course[];
}

export function NotificationPreferencesPrototype({
  role,
  email,
  courses,
}: {
  role: UserRole;
  email: string;
  courses: Course[];
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const variant = searchParams.get("variant") ?? "A";
  const unsubscribed = searchParams.get("unsubscribed") === "course-news";
  const [p, setP] = useState<Prefs>({
    answeredInApp: true,
    answeredEmail: true,
    newsInApp: true,
    newsEmail: !unsubscribed,
    nudgeEmail: !unsubscribed,
    perCourse: {},
    questionDelivery: "immediate",
    digestHour: 8,
  });
  const set = (patch: Partial<Prefs>) => setP((prev) => ({ ...prev, ...patch }));

  if (role === UserRole.Admin)
    return (
      <Card className="mt-8 max-w-2xl">
        <CardHeader>
          <h2 className="text-lg font-semibold">Notifications</h2>
          <p className="text-sm text-muted-foreground">
            Platform Admins don't get notifications.
          </p>
        </CardHeader>
      </Card>
    );

  const Variant = { A: VariantA, B: VariantB, C: VariantC }[variant] ?? VariantA;

  return (
    <Card id="notifications" className="mt-8 max-w-2xl">
      <CardHeader>
        <h2 className="text-lg font-semibold">Notifications</h2>
      </CardHeader>
      <CardContent className="space-y-6">
        {unsubscribed && (
          <UnsubscribedNotice
            onUndo={() => {
              set({ newsEmail: true, nudgeEmail: true });
              setSearchParams(
                (prev) => {
                  prev.delete("unsubscribed");
                  return prev;
                },
                { replace: true }
              );
            }}
          />
        )}
        <EmailStatus email={email} />
        <Variant role={role} p={p} set={set} courses={courses} />
        <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs text-muted-foreground">
          {/* PROTOTYPE: surface the state */}
          {JSON.stringify(p, null, 0)}
        </pre>
      </CardContent>
    </Card>
  );
}
