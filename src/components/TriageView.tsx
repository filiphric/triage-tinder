import { CircleDot, Loader2 } from "lucide-react";
import type { TriageIssue, TriagePair } from "../lib/triage";

export type TriageSession = {
  issues: TriageIssue[];
  pair: TriagePair | null;
};

export function TriageView({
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
            <ComparedCount comparedCount={comparedCount} total={session.issues.length} />
            {isSaving ? (
              <SavingIndicator />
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
        <ComparedCount comparedCount={comparedCount} total={session.issues.length} />
        {isSaving ? <SavingIndicator /> : null}
      </div>
    </section>
  );
}

function ComparedCount({ comparedCount, total }: { comparedCount: number; total: number }) {
  return (
    <div className="flex items-center gap-2 font-bold">
      <CircleDot className="h-5 w-5" aria-hidden="true" />
      {comparedCount} of {total} selected issues have been compared
    </div>
  );
}

function SavingIndicator() {
  return (
    <div className="flex items-center gap-2 font-bold">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      Saving triage
    </div>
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
