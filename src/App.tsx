import { Plus, Scale, X } from "lucide-react";
import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { commitTriageScores, listIssues } from "./api";
import { IssueList } from "./components/IssueList";
import { TriageView, type TriageSession } from "./components/TriageView";
import { advanceTriage, getNextTriagePair, type TriageIssue } from "./lib/triage";
import type { Issue } from "./types";

const CreateIssueModal = lazy(() =>
  import("./components/CreateIssueModal").then((module) => ({
    default: module.CreateIssueModal
  }))
);

type View = { kind: "list" } | { kind: "triage"; session: TriageSession };

export default function App() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>({ kind: "list" });

  const selectedIssues = useMemo(
    () => issues.filter((issue) => selectedIds.has(issue.id)),
    [issues, selectedIds]
  );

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

    setView({ kind: "triage", session: { issues: sessionIssues, pair } });

    if (!pair) {
      await persistCompletedTriage(sessionIssues);
    }
  }

  function toggleAllIssues() {
    setSelectedIds((previous) =>
      previous.size === issues.length ? new Set() : new Set(issues.map((issue) => issue.id))
    );
  }

  function toggleIssue(issueId: string) {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(issueId)) {
        next.delete(issueId);
      } else {
        next.add(issueId);
      }
      return next;
    });
  }

  async function chooseWinner(winnerId: string) {
    if (view.kind !== "triage" || view.session.pair === null || isSaving) {
      return;
    }

    const next = advanceTriage(view.session.issues, view.session.pair, winnerId);

    if (next.nextPair === null) {
      setView({ kind: "triage", session: { issues: next.issues, pair: null } });
      await persistCompletedTriage(next.issues);
      return;
    }

    setView({ kind: "triage", session: { issues: next.issues, pair: next.nextPair } });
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
      setView({ kind: "list" });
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
          {view.kind === "list" ? (
            <button className="button-primary" type="button" onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-5 w-5" aria-hidden="true" />
              New issue
            </button>
          ) : (
            <button
              className="button-plain"
              type="button"
              onClick={() => setView({ kind: "list" })}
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

        {view.kind === "list" ? (
          <IssueList
            isLoading={isLoading}
            issues={issues}
            onStartTriage={startTriage}
            onToggleAllIssues={toggleAllIssues}
            onToggleIssue={toggleIssue}
            selectedIds={selectedIds}
          />
        ) : (
          <TriageView
            isSaving={isSaving}
            onChooseWinner={chooseWinner}
            onRetrySave={persistCompletedTriage}
            session={view.session}
          />
        )}
      </section>

      {isCreateOpen ? (
        <Suspense fallback={null}>
          <CreateIssueModal
            onClose={() => setIsCreateOpen(false)}
            onCreated={(issue) => {
              setIssues((current) => [issue, ...current].sort(compareIssues));
              setIsCreateOpen(false);
            }}
          />
        </Suspense>
      ) : null}
    </main>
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
