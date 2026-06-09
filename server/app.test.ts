import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { commitTriageScores, getIssues, patchIssueScore, postIssue } from "./api.js";
import { createTestDatabase, type AppDatabase } from "./db.js";

describe("API", () => {
  let db: AppDatabase;

  beforeEach(() => {
    db = createTestDatabase();
  });

  afterEach(() => {
    db.close();
  });

  it("creates an issue with a default score", async () => {
    const response = postIssue(db, {
      title: "Fix login",
      description: "OAuth callback fails"
    });

    expect(response.status).toBe(201);
    const created = response.body as {
      id: string;
      title: string;
      description: string;
      score: number;
      triaged_at: string | null;
    };
    expect(created).toMatchObject({
      title: "Fix login",
      description: "OAuth callback fails",
      score: 0,
      triaged_at: null
    });

    const listResponse = getIssues(db);
    const listed = listResponse.body as Array<{ id: string }>;
    expect(listResponse.status).toBe(200);
    expect(listed).toHaveLength(1);
    expect(listed[0].id).toBe(created.id);
  });

  it("lists issues sorted by score descending and creation ascending", async () => {
    insertIssue(db, {
      id: "late-high",
      title: "Late high",
      score: 3,
      created_at: "2026-01-03T00:00:00.000Z"
    });
    insertIssue(db, {
      id: "early-high",
      title: "Early high",
      score: 3,
      created_at: "2026-01-01T00:00:00.000Z"
    });
    insertIssue(db, {
      id: "low",
      title: "Low",
      score: 1,
      created_at: "2026-01-02T00:00:00.000Z"
    });

    const response = getIssues(db);
    const body = response.body as Array<{ id: string }>;

    expect(body.map((issue) => issue.id)).toEqual([
      "early-high",
      "late-high",
      "low"
    ]);
  });

  it("updates a single issue score", async () => {
    insertIssue(db, {
      id: "a",
      title: "Alpha",
      score: 0,
      created_at: "2026-01-01T00:00:00.000Z"
    });

    const response = patchIssueScore(db, "a", { score: 4 });
    const body = response.body as { score: number; triaged_at: string | null };

    expect(response.status).toBe(200);
    expect(body.score).toBe(4);
    expect(body.triaged_at).toEqual(expect.any(String));
  });

  it("commits selected triage scores transactionally and marks score-zero losers triaged", async () => {
    insertIssue(db, {
      id: "a",
      title: "Alpha",
      score: 0,
      created_at: "2026-01-01T00:00:00.000Z"
    });
    insertIssue(db, {
      id: "b",
      title: "Beta",
      score: 0,
      created_at: "2026-01-02T00:00:00.000Z"
    });
    insertIssue(db, {
      id: "c",
      title: "Gamma",
      score: 9,
      created_at: "2026-01-03T00:00:00.000Z"
    });

    const response = commitTriageScores(db, {
      scores: [
        { id: "a", score: 1 },
        { id: "b", score: 0 }
      ]
    });
    const body = response.body as Array<{ id: string; score: number; triaged_at: string | null }>;

    expect(response.status).toBe(200);
    expect(body.map((issue) => [issue.id, issue.score])).toEqual([
      ["c", 9],
      ["a", 1],
      ["b", 0]
    ]);
    expect(body.find((issue) => issue.id === "b")?.triaged_at).toEqual(expect.any(String));
  });

  it("rejects duplicate final triage scores", () => {
    insertIssue(db, {
      id: "a",
      title: "Alpha",
      score: 0,
      created_at: "2026-01-01T00:00:00.000Z"
    });
    insertIssue(db, {
      id: "b",
      title: "Beta",
      score: 0,
      created_at: "2026-01-02T00:00:00.000Z"
    });

    const response = commitTriageScores(db, {
      scores: [
        { id: "a", score: 1 },
        { id: "b", score: 1 }
      ]
    });

    expect(response).toEqual({
      status: 400,
      body: { error: "Final triage scores must be unique" }
    });
  });
});

function insertIssue(
  db: AppDatabase,
  issue: {
    id: string;
    title: string;
    score: number;
    triaged_at?: string | null;
    created_at: string;
  }
) {
  db.prepare(
    `
    INSERT INTO issues (id, title, description, score, triaged_at, created_at, updated_at)
    VALUES (@id, @title, '', @score, @triaged_at, @created_at, @created_at)
    `
  ).run({ triaged_at: null, ...issue });
}
