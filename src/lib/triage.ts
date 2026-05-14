import type { Issue } from "../types";

export type TriageIssue = Pick<
  Issue,
  "id" | "title" | "description" | "score" | "triaged_at" | "created_at"
>;

export type TriagePair = readonly [TriageIssue, TriageIssue];

export function getNextTriagePair(issues: TriageIssue[]): TriagePair | null {
  const byScore = new Map<number, TriageIssue[]>();

  for (const issue of issues) {
    const group = byScore.get(issue.score);
    if (group) {
      group.push(issue);
    } else {
      byScore.set(issue.score, [issue]);
    }
  }

  const tiedGroups = [...byScore.entries()]
    .filter(([, group]) => group.length > 1)
    .sort(([scoreA], [scoreB]) => scoreB - scoreA);

  const group = tiedGroups[0]?.[1];
  if (!group) {
    return getNextUntriagedPair(issues);
  }

  const [first, second] = [...group].sort(compareByCreatedAtThenId);
  return [first, second];
}

export function advanceTriage(
  issues: TriageIssue[],
  pair: TriagePair,
  winnerId: string
): { issues: TriageIssue[]; nextPair: TriagePair | null; complete: boolean } {
  const comparedIds = new Set(pair.map((issue) => issue.id));
  const triagedAt = new Date().toISOString();
  const updated = issues.map((issue) =>
    comparedIds.has(issue.id)
      ? {
          ...issue,
          score: issue.id === winnerId ? issue.score + 1 : issue.score,
          triaged_at: issue.triaged_at ?? triagedAt
        }
      : issue
  );
  const nextPair = getNextTriagePair(updated);

  return {
    issues: updated,
    nextPair,
    complete: nextPair === null
  };
}

export function hasUniqueScores(issues: TriageIssue[]) {
  return new Set(issues.map((issue) => issue.score)).size === issues.length;
}

function getNextUntriagedPair(issues: TriageIssue[]): TriagePair | null {
  const [untriaged] = issues
    .filter((issue) => issue.triaged_at === null)
    .sort(compareByCreatedAtThenId);

  if (!untriaged) {
    return null;
  }

  const comparison = issues
    .filter((issue) => issue.id !== untriaged.id)
    .sort((a, b) => {
      const scoreDistance =
        Math.abs(a.score - untriaged.score) - Math.abs(b.score - untriaged.score);
      return scoreDistance === 0 ? compareByCreatedAtThenId(a, b) : scoreDistance;
    })[0];

  return comparison ? [untriaged, comparison] : null;
}

function compareByCreatedAtThenId(a: TriageIssue, b: TriageIssue) {
  const createdCompare = a.created_at.localeCompare(b.created_at);
  return createdCompare === 0 ? a.id.localeCompare(b.id) : createdCompare;
}
