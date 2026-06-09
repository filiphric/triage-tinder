import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { AppDatabase } from "./db.js";
import { findIssue, listIssues } from "./db.js";

export type ApiResult = {
  status: number;
  body: unknown;
};

const createIssueSchema = z.object({
  title: z.string().trim().min(1, "Title is required"),
  description: z.string().optional().default("")
});

const scoreSchema = z.object({
  score: z.number().int().min(0)
});

const commitSchema = z.object({
  scores: z
    .array(
      z.object({
        id: z.string().min(1),
        score: z.number().int().min(0)
      })
    )
    .min(1)
});

export function getIssues(db: AppDatabase): ApiResult {
  return {
    status: 200,
    body: listIssues(db)
  };
}

export function postIssue(db: AppDatabase, body: unknown): ApiResult {
  const parsed = createIssueSchema.safeParse(body);
  if (!parsed.success) {
    return invalidRequest(parsed.error.issues[0]?.message ?? "Invalid issue");
  }

  const now = new Date().toISOString();
  const issue = {
    id: randomUUID(),
    title: parsed.data.title,
    description: parsed.data.description.trim(),
    score: 0,
    triaged_at: null,
    created_at: now,
    updated_at: now
  };

  db.prepare(
    `
    INSERT INTO issues (id, title, description, score, triaged_at, created_at, updated_at)
    VALUES (@id, @title, @description, @score, @triaged_at, @created_at, @updated_at)
    `
  ).run(issue);

  return {
    status: 201,
    body: issue
  };
}

export function patchIssueScore(db: AppDatabase, id: string, body: unknown): ApiResult {
  const parsed = scoreSchema.safeParse(body);
  if (!parsed.success) {
    return invalidRequest(parsed.error.issues[0]?.message ?? "Invalid score");
  }

  const now = new Date().toISOString();
  const result = db
    .prepare(
      `
      UPDATE issues
      SET score = ?, triaged_at = COALESCE(triaged_at, ?), updated_at = ?
      WHERE id = ?
      `
    )
    .run(parsed.data.score, now, now, id);

  if (result.changes === 0) {
    return {
      status: 404,
      body: { error: "Issue not found" }
    };
  }

  return {
    status: 200,
    body: findIssue(db, id)
  };
}

export function commitTriageScores(db: AppDatabase, body: unknown): ApiResult {
  const parsed = commitSchema.safeParse(body);
  if (!parsed.success) {
    return invalidRequest(parsed.error.issues[0]?.message ?? "Invalid scores");
  }

  const issueIds = parsed.data.scores.map((score) => score.id);
  const uniqueIds = new Set(issueIds);
  if (uniqueIds.size !== issueIds.length) {
    return invalidRequest("Duplicate issue ids are not allowed");
  }

  const uniqueScores = new Set(parsed.data.scores.map((score) => score.score));
  if (uniqueScores.size !== parsed.data.scores.length) {
    return invalidRequest("Final triage scores must be unique");
  }

  const existingCount = db
    .prepare(
      `
      SELECT COUNT(*) as count
      FROM issues
      WHERE id IN (${issueIds.map(() => "?").join(",")})
      `
    )
    .get(...issueIds) as { count: number };

  if (existingCount.count !== issueIds.length) {
    return {
      status: 404,
      body: { error: "One or more issues were not found" }
    };
  }

  const update = db.prepare(
    `
    UPDATE issues
    SET score = @score, triaged_at = @triaged_at, updated_at = @updated_at
    WHERE id = @id
    `
  );

  const commit = db.transaction((scores: Array<{ id: string; score: number }>) => {
    const updatedAt = new Date().toISOString();
    for (const score of scores) {
      update.run({ ...score, triaged_at: updatedAt, updated_at: updatedAt });
    }
  });

  commit(parsed.data.scores);

  return {
    status: 200,
    body: listIssues(db)
  };
}

function invalidRequest(message: string): ApiResult {
  return {
    status: 400,
    body: { error: message }
  };
}
