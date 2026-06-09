import { AlertTriangle, Check, Flame, ListChecks, Loader2, X } from "lucide-react";
import { useMemo } from "react";
import type { Issue } from "../types";

const priorityStyles = [
  "bg-white",
  "bg-pool",
  "bg-volt",
  "bg-lilac",
  "bg-punch text-white"
];

export function IssueList({
  isLoading,
  issues,
  onStartTriage,
  onToggleAllIssues,
  onToggleIssue,
  selectedIds
}: {
  isLoading: boolean;
  issues: Issue[];
  onStartTriage: () => void;
  onToggleAllIssues: () => void;
  onToggleIssue: (issueId: string) => void;
  selectedIds: Set<string>;
}) {
  const selectedCount = selectedIds.size;
  const allIssuesSelected = issues.length > 0 && selectedCount === issues.length;
  const canBulkSelectIssues = !isLoading && issues.length > 0;
  const hasUntriaged = issues.some((issue) => issue.triaged_at === null);
  const hasTiedScores = useMemo(() => {
    const counts = new Map<number, number>();
    for (const issue of issues.filter((item) => item.triaged_at !== null)) {
      counts.set(issue.score, (counts.get(issue.score) ?? 0) + 1);
    }
    return [...counts.values()].some((count) => count > 1);
  }, [issues]);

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
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b-4 border-ink bg-ink px-4 py-3 text-sm font-black uppercase text-white">
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
              {canBulkSelectIssues ? (
                <button
                  className="inline-flex items-center gap-2 border-4 border-white bg-white px-3 py-2 font-display text-lg uppercase leading-none text-ink shadow-brutal-sm transition-transform hover:-translate-y-0.5"
                  onClick={onToggleAllIssues}
                  type="button"
                >
                  {allIssuesSelected ? (
                    <X className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ListChecks className="h-4 w-4" aria-hidden="true" />
                  )}
                  {allIssuesSelected ? "Deselect" : "Select all"}
                </button>
              ) : null}
              <span>Pick issue</span>
            </div>
            <span className="flex min-w-14 justify-center">Score</span>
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
