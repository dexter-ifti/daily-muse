import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast, Toaster } from "sonner";
import { ChevronLeft, ChevronRight, Plus, Trash2, X, Calendar as CalendarIcon, Sparkles, Download, Loader2 } from "lucide-react";
import { generateDailySummary } from "@/lib/summary.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Daybook — your daily log" },
      { name: "description", content: "Log your daily tasks, notes, mood and tags. A personal daybook." },
    ],
  }),
  component: Daybook,
});

type DailyLog = {
  id: string;
  log_date: string;
  notes: string;
  mood: number | null;
  tags: string[];
};

type Task = {
  id: string;
  log_date: string;
  title: string;
  done: boolean;
  position: number;
  created_at: string;
};

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function shiftDate(iso: string, days: number) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function prettyDate(iso: string) {
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

const MOODS = [
  { v: 1, label: "Rough", emoji: "😣" },
  { v: 2, label: "Meh", emoji: "😕" },
  { v: 3, label: "Okay", emoji: "🙂" },
  { v: 4, label: "Good", emoji: "😊" },
  { v: 5, label: "Great", emoji: "🤩" },
];

function Daybook() {
  const [date, setDate] = useState<string>(todayISO());
  const qc = useQueryClient();

  const logQuery = useQuery({
    queryKey: ["log", date],
    queryFn: async (): Promise<DailyLog> => {
      const { data, error } = await supabase
        .from("daily_logs")
        .select("*")
        .eq("log_date", date)
        .maybeSingle();
      if (error) throw error;
      if (data) return data as DailyLog;
      const { data: inserted, error: insErr } = await supabase
        .from("daily_logs")
        .insert({ log_date: date })
        .select("*")
        .single();
      if (insErr) throw insErr;
      return inserted as DailyLog;
    },
  });

  const tasksQuery = useQuery({
    queryKey: ["tasks", date],
    queryFn: async (): Promise<Task[]> => {
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("log_date", date)
        .order("position", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Task[];
    },
  });

  const recentQuery = useQuery({
    queryKey: ["recent-logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("daily_logs")
        .select("log_date, mood, tags")
        .order("log_date", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data ?? [];
    },
  });

  return (
    <div className="min-h-screen">
      <Toaster richColors position="top-center" />
      <div className="mx-auto max-w-5xl px-6 py-10 md:py-14">
        <Header />
        <DateNav date={date} setDate={setDate} />

        <div className="mt-10 grid gap-10 md:grid-cols-[1fr_280px]">
          <main className="space-y-12">
            <MoodSection log={logQuery.data} date={date} />
            <TasksSection
              tasks={tasksQuery.data ?? []}
              date={date}
              loading={tasksQuery.isLoading}
            />
            <NotesSection log={logQuery.data} date={date} />
            <TagsSection log={logQuery.data} date={date} />
            <SummarySection
              date={date}
              log={logQuery.data}
              tasks={tasksQuery.data ?? []}
            />
          </main>

          <aside className="md:sticky md:top-10 md:self-start">
            <RecentEntries
              entries={recentQuery.data ?? []}
              current={date}
              onPick={(d) => setDate(d)}
            />
          </aside>
        </div>

        <footer className="mt-20 border-t border-rule/40 pt-6 text-center text-xs text-muted-foreground">
          Daybook · written by you, for you
        </footer>
      </div>
    </div>
  );

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  function _keepClient() {
    return qc;
  }
}

function Header() {
  return (
    <header className="flex items-end justify-between border-b border-rule/50 pb-6">
      <div>
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">
          A personal log
        </p>
        <h1 className="mt-2 text-5xl font-semibold md:text-6xl">Daybook</h1>
      </div>
      <p className="hidden font-mono text-xs text-muted-foreground md:block">
        vol. {new Date().getFullYear()}
      </p>
    </header>
  );
}

function DateNav({ date, setDate }: { date: string; setDate: (d: string) => void }) {
  const isToday = date === todayISO();
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setDate(shiftDate(date, -1))}
          aria-label="Previous day"
        >
          <ChevronLeft className="h-5 w-5" />
        </Button>
        <div className="font-display text-xl font-semibold md:text-2xl">
          {prettyDate(date)}
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setDate(shiftDate(date, 1))}
          aria-label="Next day"
          disabled={date >= todayISO()}
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <label className="relative">
          <CalendarIcon className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="date"
            value={date}
            max={todayISO()}
            onChange={(e) => setDate(e.target.value)}
            className="h-9 w-[160px] pl-8 font-mono text-sm"
          />
        </label>
        {!isToday && (
          <Button variant="outline" size="sm" onClick={() => setDate(todayISO())}>
            Today
          </Button>
        )}
      </div>
    </div>
  );
}

function SectionHeading({ children, kicker }: { children: React.ReactNode; kicker: string }) {
  return (
    <div className="mb-4">
      <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
        {kicker}
      </p>
      <h2 className="mt-1 text-2xl font-semibold">{children}</h2>
    </div>
  );
}

function MoodSection({ log, date }: { log?: DailyLog; date: string }) {
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: async (mood: number | null) => {
      const { error } = await supabase
        .from("daily_logs")
        .update({ mood })
        .eq("log_date", date);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["log", date] }),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <section>
      <SectionHeading kicker="i. mood">How was today?</SectionHeading>
      <div className="flex flex-wrap gap-2">
        {MOODS.map((m) => {
          const active = log?.mood === m.v;
          return (
            <button
              key={m.v}
              onClick={() => mut.mutate(active ? null : m.v)}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card hover:border-primary/50"
              }`}
            >
              <span className="text-base">{m.emoji}</span>
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function TasksSection({
  tasks,
  date,
  loading,
}: {
  tasks: Task[];
  date: string;
  loading: boolean;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");

  const add = useMutation({
    mutationFn: async (t: string) => {
      const position = tasks.length;
      const { error } = await supabase
        .from("tasks")
        .insert({ log_date: date, title: t, position });
      if (error) throw error;
    },
    onSuccess: () => {
      setTitle("");
      qc.invalidateQueries({ queryKey: ["tasks", date] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = useMutation({
    mutationFn: async (t: Task) => {
      const { error } = await supabase
        .from("tasks")
        .update({ done: !t.done })
        .eq("id", t.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks", date] }),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks", date] }),
  });

  const done = tasks.filter((t) => t.done).length;

  return (
    <section>
      <SectionHeading kicker="ii. tasks">
        Today's list{" "}
        <span className="ml-2 font-mono text-sm font-normal text-muted-foreground">
          {done}/{tasks.length}
        </span>
      </SectionHeading>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (title.trim()) add.mutate(title.trim());
        }}
        className="mb-4 flex gap-2"
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task…"
          className="h-11 bg-card text-base"
        />
        <Button type="submit" size="lg" disabled={!title.trim() || add.isPending}>
          <Plus className="h-4 w-4" />
          Add
        </Button>
      </form>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : tasks.length === 0 ? (
        <p className="rounded-md border border-dashed border-rule/60 bg-card/40 px-4 py-6 text-center text-sm text-muted-foreground">
          Nothing yet. Add your first task above.
        </p>
      ) : (
        <ul className="divide-y divide-rule/40 rounded-lg border border-rule/40 bg-card/60">
          {tasks.map((t) => (
            <li key={t.id} className="group flex items-center gap-3 px-4 py-3">
              <Checkbox
                checked={t.done}
                onCheckedChange={() => toggle.mutate(t)}
                className="h-5 w-5"
              />
              <span
                className={`flex-1 text-base ${
                  t.done ? "text-muted-foreground line-through" : ""
                }`}
              >
                {t.title}
              </span>
              <button
                onClick={() => remove.mutate(t.id)}
                className="text-muted-foreground opacity-0 transition hover:text-destructive group-hover:opacity-100"
                aria-label="Delete task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function NotesSection({ log, date }: { log?: DailyLog; date: string }) {
  const qc = useQueryClient();
  const [value, setValue] = useState(log?.notes ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");

  useEffect(() => {
    setValue(log?.notes ?? "");
  }, [log?.id]);

  const save = useMutation({
    mutationFn: async (notes: string) => {
      const { error } = await supabase
        .from("daily_logs")
        .update({ notes })
        .eq("log_date", date);
      if (error) throw error;
    },
    onSuccess: () => {
      setSaving("saved");
      qc.invalidateQueries({ queryKey: ["log", date] });
      setTimeout(() => setSaving("idle"), 1200);
    },
    onError: (e: Error) => {
      setSaving("idle");
      toast.error(e.message);
    },
  });

  function onChange(v: string) {
    setValue(v);
    setSaving("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save.mutate(v), 600);
  }

  return (
    <section>
      <SectionHeading kicker="iii. notes">Journal</SectionHeading>
      <div className="relative">
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="What happened today? What did you learn? What's on your mind…"
          className="paper-grid min-h-[260px] resize-y rounded-lg border-rule/50 bg-card/60 px-4 py-2 font-serif text-base leading-8"
        />
        <span className="absolute bottom-3 right-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {saving === "saving" ? "saving…" : saving === "saved" ? "saved" : ""}
        </span>
      </div>
    </section>
  );
}

function TagsSection({ log, date }: { log?: DailyLog; date: string }) {
  const qc = useQueryClient();
  const [input, setInput] = useState("");
  const tags = log?.tags ?? [];

  const save = useMutation({
    mutationFn: async (next: string[]) => {
      const { error } = await supabase
        .from("daily_logs")
        .update({ tags: next })
        .eq("log_date", date);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["log", date] }),
    onError: (e: Error) => toast.error(e.message),
  });

  function addTag(raw: string) {
    const t = raw.trim().replace(/^#/, "").toLowerCase();
    if (!t || tags.includes(t)) return;
    save.mutate([...tags, t]);
    setInput("");
  }

  return (
    <section>
      <SectionHeading kicker="iv. tags">Tags</SectionHeading>
      <div className="flex flex-wrap items-center gap-2">
        {tags.map((t) => (
          <Badge
            key={t}
            variant="secondary"
            className="gap-1 rounded-full px-3 py-1 text-sm font-normal"
          >
            #{t}
            <button
              onClick={() => save.mutate(tags.filter((x) => x !== t))}
              aria-label={`Remove ${t}`}
              className="ml-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTag(input);
          }}
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "," || e.key === " ") {
                e.preventDefault();
                addTag(input);
              }
            }}
            placeholder="add tag…"
            className="h-8 w-32 bg-transparent font-mono text-sm"
          />
        </form>
      </div>
    </section>
  );
}

function RecentEntries({
  entries,
  current,
  onPick,
}: {
  entries: { log_date: string; mood: number | null; tags: string[] }[];
  current: string;
  onPick: (d: string) => void;
}) {
  const items = useMemo(() => entries.slice(0, 10), [entries]);
  return (
    <div className="rounded-lg border border-rule/40 bg-card/60 p-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
        recent entries
      </p>
      <ul className="mt-3 space-y-1">
        {items.length === 0 && (
          <li className="text-sm text-muted-foreground">No entries yet.</li>
        )}
        {items.map((e) => {
          const m = MOODS.find((x) => x.v === e.mood);
          const isActive = e.log_date === current;
          return (
            <li key={e.log_date}>
              <button
                onClick={() => onPick(e.log_date)}
                className={`flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm transition ${
                  isActive ? "bg-primary/10 text-foreground" : "hover:bg-muted/60"
                }`}
              >
                <span className="font-mono text-xs text-muted-foreground">
                  {e.log_date}
                </span>
                <span className="flex items-center gap-1">
                  {m && <span>{m.emoji}</span>}
                  {e.tags.slice(0, 2).map((t) => (
                    <span
                      key={t}
                      className="rounded bg-muted px-1.5 text-[10px] font-mono text-muted-foreground"
                    >
                      #{t}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function SummarySection({
  date,
  log,
  tasks,
}: {
  date: string;
  log?: DailyLog;
  tasks: Task[];
}) {
  const generate = useServerFn(generateDailySummary);
  const [summary, setSummary] = useState<string>("");
  const mut = useMutation({
    mutationFn: async () =>
      generate({
        data: {
          date,
          mood: log?.mood ?? null,
          notes: log?.notes ?? "",
          tags: log?.tags ?? [],
          tasks: tasks.map((t) => ({ title: t.title, done: t.done })),
        },
      }),
    onSuccess: (res) => setSummary(res.summary),
    onError: (e: Error) => toast.error(e.message),
  });

  function download() {
    const moodLabels: Record<number, string> = {
      1: "Rough", 2: "Meh", 3: "Okay", 4: "Good", 5: "Great",
    };
    const lines = [
      `Daybook — ${prettyDate(date)}`,
      "=".repeat(40),
      "",
      `Mood: ${log?.mood ? moodLabels[log.mood] : "—"}`,
      `Tags: ${(log?.tags ?? []).map((t) => "#" + t).join(" ") || "—"}`,
      "",
      "Tasks:",
      ...(tasks.length
        ? tasks.map((t) => `  [${t.done ? "x" : " "}] ${t.title}`)
        : ["  (none)"]),
      "",
      "Notes:",
      log?.notes || "  (empty)",
      "",
      "Summary:",
      summary,
      "",
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `daybook-${date}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <section>
      <SectionHeading kicker="v. summary">Daily recap</SectionHeading>
      <div className="rounded-lg border border-rule/50 bg-card/60 p-5">
        {summary ? (
          <>
            <p className="whitespace-pre-wrap font-serif text-base leading-7">
              {summary}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={download} variant="outline" size="sm">
                <Download className="h-4 w-4" />
                Download
              </Button>
              <Button
                onClick={() => mut.mutate()}
                variant="ghost"
                size="sm"
                disabled={mut.isPending}
              >
                {mut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                Regenerate
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm text-muted-foreground">
              Generate an AI recap of your day from your mood, tasks, notes and tags.
            </p>
            <Button onClick={() => mut.mutate()} disabled={mut.isPending}>
              {mut.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate summary
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
