import {
  AlertTriangle,
  Check,
  CircleDot,
  Flame,
  Loader2,
  Plus,
  Scale,
  X
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { commitTriageScores, createIssue, listIssues } from "./api";
import { advanceTriage, getNextTriagePair, type TriageIssue, type TriagePair } from "./lib/triage";
import type { Issue } from "./types";

type Mode = "list" | "triage";

type TriageSession = {
  issues: TriageIssue[];
  pair: TriagePair | null;
};

const priorityStyles = [
  "bg-white",
  "bg-pool",
  "bg-volt",
  "bg-lilac",
  "bg-punch text-white"
];

export default function App() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("list");
  const [triage, setTriage] = useState<TriageSession | null>(null);

  const selectedIssues = useMemo(
    () => issues.filter((issue) => selectedIds.has(issue.id)),
    [issues, selectedIds]
  );

  const hasUntriaged = issues.some((issue) => issue.triaged_at === null);
  const hasTiedScores = useMemo(() => {
    const counts = new Map<number, number>();
    for (const issue of issues.filter((item) => item.triaged_at !== null)) {
      counts.set(issue.score, (counts.get(issue.score) ?? 0) + 1);
    }
    return [...counts.values()].some((count) => count > 1);
  }, [issues]);

  const load = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const nextIssues = await listIssues();
      setIssues(nextIssues);
      setSelectedIds((previous) => {
        const nextIssueIds = new Set(nextIssues.map((issue) => issue.id));
        return new Set([...previous].filter((id) => nextIssueIds.has(id)));
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load issues");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function startTriage() {
    const sessionIssues = selectedIssues.map(toTriageIssue);
    const pair = getNextTriagePair(sessionIssues);

    setTriage({ issues: sessionIssues, pair });
    setMode("triage");

    if (!pair) {
      await persistCompletedTriage(sessionIssues);
      return;
    }
  }

  async function chooseWinner(winnerId: string) {
    if (!triage || triage.pair === null || isSaving) {
      return;
    }

    const next = advanceTriage(triage.issues, triage.pair, winnerId);

    if (next.nextPair === null) {
      setTriage({ issues: next.issues, pair: null });
      await persistCompletedTriage(next.issues);
      return;
    }

    setTriage({ issues: next.issues, pair: next.nextPair });
  }

  async function persistCompletedTriage(sessionIssues: TriageIssue[]) {
    setIsSaving(true);
    setError(null);
    try {
      const nextIssues = await commitTriageScores({
        scores: sessionIssues.map((issue) => ({ id: issue.id, score: issue.score }))
      });
      setIssues(nextIssues);
      setSelectedIds(new Set());
      setTriage(null);
      setMode("list");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save triage results");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper text-ink">
      <div className="fixed inset-0 -z-10 opacity-25 paper-grid" />
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="grid gap-4 border-b-4 border-ink pb-5 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 border-4 border-ink bg-volt px-3 py-1 font-display text-lg uppercase tracking-normal shadow-brutal-sm">
              <Scale className="h-4 w-4" aria-hidden="true" />
              Issue priority by comparison
            </div>
            <h1 className="font-display text-5xl uppercase leading-none sm:text-7xl">
              Triage Tinder
            </h1>
          </div>
          {mode === "list" ? (
            <button className="button-primary" type="button" onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              New issue
            </button>
          ) : (
            <button
              className="button-plain"
              type="button"
              onClick={() => {
                setMode("list");
                setTriage(null);
              }}
            >
              <X className="h-5 w-5" aria-hidden="true" />
              Exit triage
            </button>
          )}
        </header>

        {error ? (
          <div className="mt-5 border-4 border-ink bg-punch p-4 font-bold text-white shadow-brutal">
            {error}
          </div>
        ) : null}

        {mode === "list" ? (
          <IssueList
            hasTiedScores={hasTiedScores}
            hasUntriaged={hasUntriaged}
            isLoading={isLoading}
            issues={issues}
            onStartTriage={startTriage}
            onToggleIssue={(issueId) => {
              setSelectedIds((previous) => {
                const next = new Set(previous);
                if (next.has(issueId)) {
                  next.delete(issueId);
                } else {
                  next.add(issueId);
                }
                return next;
              });
            }}
            selectedIds={selectedIds}
            selectedCount={selectedIds.size}
          />
        ) : triage ? (
          <TriageView
            isSaving={isSaving}
            onChooseWinner={chooseWinner}
            onRetrySave={persistCompletedTriage}
            session={triage}
          />
        ) : null}
      </section>

      {isCreateOpen ? (
        <CreateIssueModal
          onClose={() => setIsCreateOpen(false)}
          onCreated={(issue) => {
            setIssues((current) => [issue, ...current].sort(compareIssues));
            setIsCreateOpen(false);
          }}
        />
      ) : null}
    </main>
  );
}

function IssueList({
  hasTiedScores,
  hasUntriaged,
  isLoading,
  issues,
  onStartTriage,
  onToggleIssue,
  selectedIds,
  selectedCount
}: {
  hasTiedScores: boolean;
  hasUntriaged: boolean;
  isLoading: boolean;
  issues: Issue[];
  onStartTriage: () => void;
  onToggleIssue: (issueId: string) => void;
  selectedIds: Set<string>;
  selectedCount: number;
}) {
  return (
    <div className="grid flex-1 gap-5 py-5 lg:grid-cols-[1fr_280px]">
      <section className="space-y-4">
        {hasUntriaged || hasTiedScores ? (
          <div className="flex items-start gap-3 border-4 border-ink bg-pool p-4 shadow-brutal">
            <AlertTriangle className="mt-1 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-display text-2xl uppercase leading-none">Priority needs a pass</p>
              <p className="mt-1 text-sm font-bold">
                {hasUntriaged && hasTiedScores
                  ? "Some issues are untriaged and some scores are tied."
                  : hasUntriaged
                    ? "Some issues have not been through triage yet."
                    : "Some issues share the same priority score."}
              </p>
            </div>
          </div>
        ) : null}

        <div className="border-4 border-ink bg-white shadow-brutal">
          <div className="grid grid-cols-[auto_1fr_auto] border-b-4 border-ink bg-ink px-4 py-3 text-sm font-black uppercase text-white">
            <span className="w-11">Pick</span>
            <span>Issue</span>
            <span>Score</span>
          </div>

          {isLoading ? (
            <div className="flex items-center gap-3 p-6 font-bold">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              Loading issues
            </div>
          ) : issues.length === 0 ? (
            <div className="p-8">
              <p className="font-display text-4xl uppercase">No issues yet</p>
              <p className="mt-2 max-w-lg font-bold">
                Create the first issue, then select at least two issues to rank them by head-to-head
                comparison.
              </p>
            </div>
          ) : (
            <ul>
              {issues.map((issue) => (
                <IssueRow
                  issue={issue}
                  isSelected={selectedIds.has(issue.id)}
                  key={issue.id}
                  onToggle={() => onToggleIssue(issue.id)}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      <aside className="h-fit border-4 border-ink bg-lilac p-4 shadow-brutal">
        <p className="font-display text-3xl uppercase leading-none">{selectedCount} selected</p>
        <p className="mt-2 text-sm font-bold">
          Select issues that need ordering. Triage compares tied scores until every selected issue
          has a unique number.
        </p>
        {selectedCount >= 2 ? (
          <button className="button-primary mt-5 w-full justify-center" type="button" onClick={onStartTriage}>
            <Flame className="h-5 w-5" aria-hidden="true" />
            Start triage
          </button>
        ) : null}
      </aside>
    </div>
  );
}

function IssueRow({
  issue,
  isSelected,
  onToggle
}: {
  issue: Issue;
  isSelected: boolean;
  onToggle: () => void;
}) {
  const priorityClass = priorityStyles[Math.min(issue.score, priorityStyles.length - 1)];

  return (
    <li className="grid grid-cols-[auto_1fr_auto] gap-3 border-b-4 border-ink p-4 last:border-b-0">
      <label className="flex h-11 w-11 cursor-pointer items-center justify-center border-4 border-ink bg-paper shadow-brutal-sm transition-transform hover:-translate-y-0.5">
        <input
          aria-label={`Select ${issue.title} for triage`}
          checked={isSelected}
          className="peer sr-only"
          onChange={onToggle}
          type="checkbox"
        />
        <span className="flex h-6 w-6 items-center justify-center border-4 border-ink bg-white peer-checked:bg-volt">
          {isSelected ? <Check className="h-4 w-4 stroke-[4]" aria-hidden="true" /> : null}
        </span>
      </label>
      <div className="min-w-0">
        <h2 className="break-words font-display text-2xl uppercase leading-none">{issue.title}</h2>
        {issue.description ? (
          <p className="mt-2 whitespace-pre-wrap break-words text-sm font-bold text-zinc-700">
            {issue.description}
          </p>
        ) : (
          <p className="mt-2 text-sm font-bold uppercase text-zinc-500">No description</p>
        )}
      </div>
      <div
        className={`flex h-12 min-w-14 items-center justify-center border-4 border-ink px-3 font-display text-2xl shadow-brutal-sm ${priorityClass}`}
        title={
          issue.triaged_at === null
            ? `Untriaged issue with current score ${issue.score}`
            : `Priority score ${issue.score}`
        }
      >
        {issue.score}
      </div>
      {issue.triaged_at === null ? (
        <div className="col-start-2 inline-flex w-fit border-4 border-ink bg-volt px-2 py-1 font-display text-lg uppercase leading-none shadow-brutal-sm">
          Untriaged
        </div>
      ) : null}
    </li>
  );
}

function TriageView({
  isSaving,
  onChooseWinner,
  onRetrySave,
  session
}: {
  isSaving: boolean;
  onChooseWinner: (issueId: string) => void;
  onRetrySave: (issues: TriageIssue[]) => void;
  session: TriageSession;
}) {
  const comparedCount = session.issues.filter((issue) => issue.triaged_at !== null).length;

  if (session.pair === null) {
    return (
      <section className="grid flex-1 content-center gap-5 py-5">
        <div className="border-4 border-ink bg-volt p-4 shadow-brutal">
          <p className="font-display text-4xl uppercase leading-none">Triage complete</p>
          <p className="mt-2 font-bold">
            Final priority scores are locked for this selected set.
          </p>
        </div>

        <div className="border-4 border-ink bg-white p-5 shadow-brutal">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-bold">
              <CircleDot className="h-5 w-5" aria-hidden="true" />
              {comparedCount} of {session.issues.length} selected issues have been compared
            </div>
            {isSaving ? (
              <div className="flex items-center gap-2 font-bold">
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                Saving triage
              </div>
            ) : (
              <button
                className="button-primary"
                onClick={() => onRetrySave(session.issues)}
                type="button"
              >
                <Loader2 className="h-5 w-5" aria-hidden="true" />
                Retry save
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const [left, right] = session.pair;

  return (
    <section className="grid flex-1 content-center gap-5 py-5">
      <div className="border-4 border-ink bg-volt p-4 shadow-brutal">
        <p className="font-display text-4xl uppercase leading-none">
          Pick the issue that matters more
        </p>
        <p className="mt-2 font-bold">
          Scores update locally until this selected set has unique priority values.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_auto_1fr] md:items-stretch">
        <TriageCard issue={left} isSaving={isSaving} onChooseWinner={onChooseWinner} />
        <div className="flex items-center justify-center">
          <div className="flex h-16 w-16 items-center justify-center border-4 border-ink bg-punch font-display text-3xl text-white shadow-brutal-sm">
            VS
          </div>
        </div>
        <TriageCard issue={right} isSaving={isSaving} onChooseWinner={onChooseWinner} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-4 border-ink bg-white p-4 shadow-brutal">
        <div className="flex items-center gap-2 font-bold">
          <CircleDot className="h-5 w-5" aria-hidden="true" />
          {comparedCount} of {session.issues.length} selected issues have been compared
        </div>
        {isSaving ? (
          <div className="flex items-center gap-2 font-bold">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Saving triage
          </div>
        ) : null}
      </div>
    </section>
  );
}

function TriageCard({
  issue,
  isSaving,
  onChooseWinner
}: {
  issue: TriageIssue;
  isSaving: boolean;
  onChooseWinner: (issueId: string) => void;
}) {
  return (
    <button
      className="min-h-72 border-4 border-ink bg-white p-5 text-left shadow-brutal-lg transition-transform hover:-translate-y-1 focus:outline-none focus:ring-4 focus:ring-pool disabled:cursor-wait disabled:opacity-70"
      disabled={isSaving}
      onClick={() => onChooseWinner(issue.id)}
      type="button"
    >
      <div className="mb-4 inline-flex border-4 border-ink bg-pool px-3 py-1 font-display text-2xl uppercase shadow-brutal-sm">
        Score {issue.score}
      </div>
      <h2 className="break-words font-display text-5xl uppercase leading-none">{issue.title}</h2>
      <p className="mt-4 whitespace-pre-wrap break-words text-lg font-bold">
        {issue.description || "No description"}
      </p>
    </button>
  );
}

function CreateIssueModal({
  onClose,
  onCreated
}: {
  onClose: () => void;
  onCreated: (issue: Issue) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setValidationError("Title is required");
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);
    try {
      const issue = await createIssue({ title, description });
      onCreated(issue);
    } catch (caught) {
      setValidationError(caught instanceof Error ? caught.message : "Could not create issue");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-4">
      <form
        aria-label="Create issue"
        className="w-full max-w-xl border-4 border-ink bg-paper p-5 shadow-brutal-lg"
        onSubmit={onSubmit}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b-4 border-ink pb-4">
          <div>
            <p className="font-display text-4xl uppercase leading-none">Create issue</p>
            <p className="mt-1 font-bold">Add the smallest useful description for comparison.</p>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <label className="block">
          <span className="mb-2 block font-black uppercase">Title</span>
          <input
            className="field"
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-2 block font-black uppercase">Description</span>
          <textarea
            className="field min-h-32 resize-y"
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        </label>

        {validationError ? (
          <p className="mt-3 border-4 border-ink bg-punch p-3 font-bold text-white">
            {validationError}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button className="button-plain" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
            Create
          </button>
        </div>
      </form>
    </div>
  );
}

function toTriageIssue(issue: Issue): TriageIssue {
  return {
    id: issue.id,
    title: issue.title,
    description: issue.description,
    score: issue.score,
    triaged_at: issue.triaged_at,
    created_at: issue.created_at
  };
}

function compareIssues(a: Issue, b: Issue) {
  const scoreCompare = b.score - a.score;
  const createdCompare = a.created_at.localeCompare(b.created_at);
  if (scoreCompare !== 0) {
    return scoreCompare;
  }
  return createdCompare === 0 ? a.id.localeCompare(b.id) : createdCompare;
}
