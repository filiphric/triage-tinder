import type { Issue } from "./types";

type CreateIssueInput = {
  title: string;
  description: string;
};

type CommitScoresInput = {
  scores: Array<{
    id: string;
    score: number;
  }>;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers
    }
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => undefined);
    const message = payload?.error ?? `Request failed with ${response.status}`;
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function listIssues() {
  return request<Issue[]>("/api/issues");
}

export function createIssue(input: CreateIssueInput) {
  return request<Issue>("/api/issues", {
    method: "POST",
    body: JSON.stringify(input)
  });
}

export function commitTriageScores(input: CommitScoresInput) {
  return request<Issue[]>("/api/triage/commit", {
    method: "POST",
    body: JSON.stringify(input)
  });
}
