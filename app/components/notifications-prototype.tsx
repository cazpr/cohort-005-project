// PROTOTYPE — throwaway. Answers "What do the in-app notification list and
// preferences page look like?" (wayfinder map #3, ticket #11).
//
// Built WITHOUT a Novu account: everything is in-memory stub data shaped like
// Novu's Inbox notification model (isSeen / isRead / isArchived, primaryAction).
// Variants A and B are the layouts Novu's ready-made <Inbox/> can produce
// (popover with bell, or <InboxContent/> embedded in a panel); variant C is
// only reachable with Novu's headless hooks. Whether the real <Inbox/> can be
// styled to look like these is NOT tested here.
import { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Popover } from "radix-ui";
import {
  Archive,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Mail,
  MessageSquare,
  Megaphone,
  X,
} from "lucide-react";
import { cn, formatRelativeTime } from "~/lib/utils";
import { UserRole } from "~/db/schema";
import { PrototypeSwitcher } from "~/components/prototype-switcher";

// ─── Stub model (mirrors Novu's Notification shape) ──────────────────────────

type Kind = "question-answered" | "new-lessons" | "course-update" | "account";

export interface StubNotification {
  id: string;
  kind: Kind;
  subject: string;
  body: string;
  createdAt: string;
  isSeen: boolean; // Novu: popover opened while it was listed
  isRead: boolean; // Novu: user clicked / marked read
  isArchived: boolean;
  course: { title: string; slug: string } | null;
  primaryAction: { label: string; url: string } | null;
}

export interface PrototypeCourse {
  title: string;
  slug: string;
}

const KIND_META: Record<Kind, { label: string; icon: React.ReactNode }> = {
  "question-answered": {
    label: "Answers",
    icon: <MessageSquare className="size-4" />,
  },
  "new-lessons": { label: "Course news", icon: <BookOpen className="size-4" /> },
  "course-update": {
    label: "Course news",
    icon: <Megaphone className="size-4" />,
  },
  account: { label: "Account", icon: <Mail className="size-4" /> },
};

const minutesAgo = (m: number) =>
  new Date(Date.now() - m * 60_000).toISOString();

let counter = 0;
function make(
  kind: Kind,
  course: PrototypeCourse | null,
  ageMinutes: number,
  overrides: Partial<StubNotification> = {}
): StubNotification {
  counter += 1;
  const c = course ?? { title: "Your course", slug: "" };
  const byKind: Record<Kind, Pick<StubNotification, "subject" | "body" | "primaryAction">> = {
    "question-answered": {
      subject: "Your question was answered",
      body: `Sarah answered your question on “Setting up the project” in ${c.title}.`,
      primaryAction: { label: "Read the answer", url: `/courses/${c.slug}` },
    },
    "new-lessons": {
      subject: `3 new lessons in ${c.title}`,
      body: "“Testing loaders”, “Testing actions” and “Mocking the database” were added after where you left off.",
      primaryAction: { label: "Continue the course", url: `/courses/${c.slug}` },
    },
    "course-update": {
      subject: `Update from your Instructor: ${c.title}`,
      body: "Live Q&A this Thursday at 18:00 CET — bring questions about module 4.",
      primaryAction: { label: "Open course", url: `/courses/${c.slug}` },
    },
    account: {
      subject: "We can't reach your email",
      body: "Emails to your address bounced, so notifications only show here. Check your address in Settings.",
      primaryAction: { label: "Open Settings", url: "/settings" },
    },
  };
  return {
    id: `n${counter}`,
    kind,
    createdAt: minutesAgo(ageMinutes),
    isSeen: false,
    isRead: false,
    isArchived: false,
    course: kind === "account" ? null : course,
    ...byKind[kind],
    ...overrides,
  };
}

function seed(courses: PrototypeCourse[]): StubNotification[] {
  const [c1, c2, c3] = [
    courses[0] ?? { title: "Intro to React Router", slug: "" },
    courses[1] ?? courses[0] ?? { title: "TypeScript Basics", slug: "" },
    courses[2] ?? courses[0] ?? { title: "Testing in Practice", slug: "" },
  ];
  return [
    make("question-answered", c1, 12),
    make("new-lessons", c2, 60 * 5),
    make("course-update", c1, 60 * 26, { isSeen: true }),
    make("new-lessons", c3, 60 * 50, { isSeen: true, isRead: true }),
    make("account", null, 60 * 24 * 4, { isSeen: true, isRead: true }),
    make("question-answered", c2, 60 * 24 * 6, { isSeen: true, isRead: true }),
  ];
}

// ─── Shared in-memory state ──────────────────────────────────────────────────

interface Ctx {
  role: UserRole | null;
  notifications: StubNotification[];
  markAllSeen: () => void;
  markRead: (id: string, read?: boolean) => void;
  markAllRead: () => void;
  archive: (id: string) => void;
  open: (n: StubNotification) => void;
  unansweredCount: number;
  questionHighlight: boolean;
}

const NotificationsCtx = createContext<Ctx | null>(null);

export function useStubInbox() {
  const ctx = useContext(NotificationsCtx);
  if (!ctx) throw new Error("NotificationsPrototypeProvider missing");
  return ctx;
}

export const INBOX_VARIANTS = [
  { key: "A", name: "Bell popover · Novu <Inbox/>" },
  { key: "B", name: "Sidebar panel · Novu <InboxContent/>" },
  { key: "C", name: "Grouped by course · headless hooks" },
];

export function NotificationsPrototypeProvider({
  role,
  courses,
  children,
}: {
  role: UserRole | null;
  courses: PrototypeCourse[];
  children: React.ReactNode;
}) {
  const [notifications, setNotifications] = useState(() => seed(courses));
  const [unansweredCount, setUnansweredCount] = useState(3);
  const [questionHighlight, setQuestionHighlight] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // Visiting the queue clears the "new Question" highlight; the count stays.
  useEffect(() => {
    if (location.pathname === "/instructor/questions")
      setQuestionHighlight(false);
  }, [location.pathname]);

  const update = (fn: (n: StubNotification) => StubNotification) =>
    setNotifications((all) => all.map(fn));

  const ctx: Ctx = {
    role,
    notifications,
    markAllSeen: () => update((n) => ({ ...n, isSeen: true })),
    markRead: (id, read = true) =>
      update((n) => (n.id === id ? { ...n, isRead: read, isSeen: true } : n)),
    markAllRead: () => update((n) => ({ ...n, isRead: true, isSeen: true })),
    archive: (id) =>
      update((n) =>
        n.id === id ? { ...n, isArchived: true, isRead: true, isSeen: true } : n
      ),
    open: (n) => {
      update((x) => (x.id === n.id ? { ...x, isRead: true, isSeen: true } : x));
      if (n.primaryAction) navigate(n.primaryAction.url);
    },
    unansweredCount,
    questionHighlight,
  };

  function push(kind: Kind) {
    const course = courses[Math.floor(Math.random() * courses.length)] ?? null;
    setNotifications((all) => [make(kind, course, 0), ...all]);
  }

  const live = notifications.filter((n) => !n.isArchived);
  const state = `unseen ${live.filter((n) => !n.isSeen).length} · unread ${
    live.filter((n) => !n.isRead).length
  } · archived ${notifications.length - live.length}`;

  const simButton = (label: string, onClick: () => void) => (
    <button
      key={label}
      onClick={onClick}
      className="rounded-full bg-white/10 px-2 py-0.5 text-xs hover:bg-white/25"
    >
      {label}
    </button>
  );

  const extra =
    role === UserRole.Student ? (
      <div className="flex items-center gap-1 border-l border-white/20 pl-2">
        <span className="mr-1 font-mono text-xs text-white/60">{state}</span>
        {simButton("+ answer", () => push("question-answered"))}
        {simButton("+ lessons", () => push("new-lessons"))}
        {simButton("+ update", () => push("course-update"))}
        {simButton("reset", () => setNotifications(seed(courses)))}
      </div>
    ) : role === UserRole.Instructor ? (
      <div className="flex items-center gap-1 border-l border-white/20 pl-2">
        <span className="mr-1 font-mono text-xs text-white/60">
          unanswered {unansweredCount}
          {questionHighlight ? " · NEW" : ""}
        </span>
        {simButton("+ question", () => {
          setUnansweredCount((c) => c + 1);
          setQuestionHighlight(true);
        })}
        {simButton("− answer one", () =>
          setUnansweredCount((c) => Math.max(0, c - 1))
        )}
      </div>
    ) : null;

  return (
    <NotificationsCtx.Provider value={ctx}>
      {children}
      <PrototypeSwitcher variants={INBOX_VARIANTS} extra={extra} />
    </NotificationsCtx.Provider>
  );
}

// ─── Instructor: Unanswered Questions badge (same in every variant) ──────────

export function UnansweredQuestionsBadge() {
  const { unansweredCount, questionHighlight } = useStubInbox();
  if (unansweredCount === 0) return null;
  return (
    <span
      className={cn(
        "ml-auto rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums transition-colors",
        questionHighlight
          ? "animate-pulse bg-primary text-primary-foreground"
          : "bg-sidebar-accent text-sidebar-foreground/80"
      )}
      title={`${unansweredCount} Unanswered Questions across your courses`}
    >
      {unansweredCount}
    </span>
  );
}

// ─── Shared row (each variant still owns its own layout) ─────────────────────

function Row({
  n,
  compact = false,
}: {
  n: StubNotification;
  compact?: boolean;
}) {
  const { open, archive, markRead } = useStubInbox();
  return (
    <div
      className={cn(
        "group relative flex gap-3 px-4 py-3 transition-colors hover:bg-muted/60",
        !n.isRead && "bg-primary/5"
      )}
    >
      <div
        className={cn(
          "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full",
          n.isRead ? "bg-muted text-muted-foreground" : "bg-primary/15 text-primary"
        )}
      >
        {KIND_META[n.kind].icon}
      </div>
      <button className="min-w-0 flex-1 text-left" onClick={() => open(n)}>
        <div className={cn("text-sm", !n.isRead && "font-semibold")}>
          {n.subject}
        </div>
        {!compact && (
          <div className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
            {n.body}
          </div>
        )}
        <div className="mt-1 text-xs text-muted-foreground">
          {formatRelativeTime(n.createdAt)}
          {n.course && !compact && <> · {n.course.title}</>}
        </div>
        {n.primaryAction && !compact && (
          <span className="mt-2 inline-block rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
            {n.primaryAction.label}
          </span>
        )}
      </button>
      {!n.isRead && (
        <span className="absolute right-4 top-4 size-2 rounded-full bg-primary group-hover:hidden" />
      )}
      <div className="absolute right-3 top-2 hidden gap-1 group-hover:flex">
        <button
          title={n.isRead ? "Mark as unread" : "Mark as read"}
          onClick={() => markRead(n.id, !n.isRead)}
          className="rounded p-1 text-muted-foreground hover:bg-background"
        >
          <Check className="size-3.5" />
        </button>
        <button
          title="Archive"
          onClick={() => archive(n.id)}
          className="rounded p-1 text-muted-foreground hover:bg-background"
        >
          <Archive className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="px-4 py-10 text-center text-sm text-muted-foreground">
      {text}
    </div>
  );
}

// ─── Variant A: bell + popover (Novu <Inbox/> default shape) ─────────────────

export function InboxVariantA() {
  const { notifications, markAllSeen, markAllRead } = useStubInbox();
  const [tab, setTab] = useState<"all" | "unread" | "archived">("all");
  const unseen = notifications.filter((n) => !n.isArchived && !n.isSeen).length;
  const list = notifications.filter((n) =>
    tab === "archived"
      ? n.isArchived
      : !n.isArchived && (tab === "all" || !n.isRead)
  );

  return (
    <Popover.Root onOpenChange={(o) => o && markAllSeen()}>
      <Popover.Trigger asChild>
        <button
          title="Notifications"
          className="relative ml-auto rounded-md p-1.5 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
        >
          <Bell className="size-4" />
          {unseen > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {unseen}
            </span>
          )}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="right"
          align="start"
          sideOffset={12}
          className="z-50 w-96 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-xl"
        >
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h3 className="font-semibold">Notifications</h3>
            <button
              onClick={markAllRead}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Mark all as read
            </button>
          </div>
          <div className="flex gap-4 border-b px-4 text-sm">
            {(["all", "unread", "archived"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={cn(
                  "-mb-px border-b-2 py-2 capitalize",
                  tab === t
                    ? "border-primary font-medium"
                    : "border-transparent text-muted-foreground"
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="max-h-[28rem] divide-y overflow-y-auto">
            {list.length === 0 ? (
              <Empty text="You're all caught up." />
            ) : (
              list.map((n) => <Row key={n.id} n={n} />)
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

// ─── Variant B: nav item opening a docked panel (<InboxContent/>) ────────────

export function InboxVariantBNavItem({
  open,
  onToggle,
}: {
  open: boolean;
  onToggle: () => void;
}) {
  const { notifications } = useStubInbox();
  const unread = notifications.filter((n) => !n.isArchived && !n.isRead).length;
  return (
    <button
      onClick={onToggle}
      className={cn(
        "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        open
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
      )}
    >
      <Bell className="size-4" />
      Notifications
      {unread > 0 && (
        <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
          {unread}
        </span>
      )}
    </button>
  );
}

const B_FILTERS = [
  { key: "all", label: "All" },
  { key: "answers", label: "Answers" },
  { key: "news", label: "Course news" },
  { key: "archived", label: "Archived" },
] as const;

function bucket(iso: string) {
  const h = (Date.now() - new Date(iso).getTime()) / 3_600_000;
  if (h < 24) return "Today";
  if (h < 24 * 7) return "This week";
  return "Earlier";
}

export function InboxVariantBPanel({ onClose }: { onClose: () => void }) {
  const { notifications, markAllSeen, markAllRead } = useStubInbox();
  const [filter, setFilter] =
    useState<(typeof B_FILTERS)[number]["key"]>("all");

  useEffect(() => {
    markAllSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const list = notifications.filter((n) => {
    if (filter === "archived") return n.isArchived;
    if (n.isArchived) return false;
    if (filter === "answers") return n.kind === "question-answered";
    if (filter === "news")
      return n.kind === "new-lessons" || n.kind === "course-update";
    return true;
  });
  const groups = ["Today", "This week", "Earlier"]
    .map((label) => ({
      label,
      items: list.filter((n) => bucket(n.createdAt) === label),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <section className="flex h-screen w-[26rem] shrink-0 flex-col border-r bg-background">
      <div className="flex h-14 items-center justify-between border-b px-5">
        <h2 className="text-lg font-semibold">Notifications</h2>
        <div className="flex items-center gap-2">
          <button
            onClick={markAllRead}
            className="text-xs text-muted-foreground hover:text-foreground"
          >
            Mark all as read
          </button>
          <button
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex gap-2 border-b px-5 py-3">
        {B_FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              filter === f.key
                ? "border-primary bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-muted"
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-y-auto">
        {groups.length === 0 && <Empty text="Nothing here." />}
        {groups.map((g) => (
          <div key={g.label}>
            <div className="sticky top-0 bg-background/95 px-5 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {g.label}
            </div>
            <div className="divide-y">
              {g.items.map((n) => (
                <Row key={n.id} n={n} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── Variant C: grouped by course, inline in the sidebar (headless) ──────────

export function InboxVariantC() {
  const { notifications, open, markRead } = useStubInbox();
  const [expanded, setExpanded] = useState<string | null>(null);
  const live = notifications.filter((n) => !n.isArchived);

  const groups = new Map<string, StubNotification[]>();
  for (const n of live) {
    const key = n.course?.title ?? "Your account";
    groups.set(key, [...(groups.get(key) ?? []), n]);
  }
  const rows = [...groups.entries()].sort(
    (a, b) =>
      b[1].filter((n) => !n.isRead).length - a[1].filter((n) => !n.isRead).length
  );

  function summary(items: StubNotification[]) {
    const unread = items.filter((n) => !n.isRead);
    if (unread.length === 0) return "Nothing new";
    const parts: string[] = [];
    const count = (k: Kind) => unread.filter((n) => n.kind === k).length;
    if (count("question-answered"))
      parts.push(
        `${count("question-answered")} answer${count("question-answered") > 1 ? "s" : ""}`
      );
    if (count("new-lessons")) parts.push("new lessons");
    if (count("course-update")) parts.push("Instructor update");
    if (count("account")) parts.push("action needed");
    return parts.join(" · ");
  }

  return (
    <div className="border-t border-sidebar-border p-3">
      <div className="mb-2 flex items-center px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
        What's new
      </div>
      <div className="space-y-0.5">
        {rows.length === 0 && (
          <div className="px-3 py-2 text-xs text-sidebar-foreground/50">
            You're all caught up.
          </div>
        )}
        {rows.map(([title, items]) => {
          const unread = items.filter((n) => !n.isRead).length;
          const isOpen = expanded === title;
          return (
            <div key={title}>
              <button
                onClick={() => setExpanded(isOpen ? null : title)}
                className="flex w-full items-start gap-2 rounded-md px-3 py-2 text-left hover:bg-sidebar-accent"
              >
                {isOpen ? (
                  <ChevronDown className="mt-0.5 size-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="mt-0.5 size-3.5 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      "truncate text-sm",
                      unread ? "font-semibold" : "text-sidebar-foreground/70"
                    )}
                  >
                    {title}
                  </div>
                  <div className="truncate text-xs text-sidebar-foreground/50">
                    {summary(items)}
                  </div>
                </div>
                {unread > 0 && (
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                )}
              </button>
              {isOpen && (
                <div className="mb-1 ml-5 space-y-0.5 border-l border-sidebar-border pl-2">
                  {items.map((n) => (
                    <button
                      key={n.id}
                      onClick={() => open(n)}
                      className="block w-full rounded px-2 py-1.5 text-left text-xs hover:bg-sidebar-accent"
                    >
                      <span className={cn(!n.isRead && "font-semibold")}>
                        {n.subject}
                      </span>
                      <span className="block text-sidebar-foreground/50">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </button>
                  ))}
                  {unread > 0 && (
                    <button
                      onClick={() =>
                        items.forEach((n) => markRead(n.id, true))
                      }
                      className="px-2 py-1 text-xs text-sidebar-foreground/50 hover:text-sidebar-foreground"
                    >
                      Mark course as read
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

