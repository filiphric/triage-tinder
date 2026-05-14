import express from "express";
import { commitTriageScores, getIssues, patchIssueScore, postIssue } from "./api.js";
import type { AppDatabase } from "./db.js";

export function createApp(db: AppDatabase) {
  const app = express();

  app.use(express.json());

  app.get("/api/health", (_request, response) => {
    response.json({ ok: true });
  });

  app.get("/api/issues", (_request, response) => {
    send(response, getIssues(db));
  });

  app.post("/api/issues", (request, response) => {
    send(response, postIssue(db, request.body));
  });

  app.patch("/api/issues/:id/score", (request, response) => {
    send(response, patchIssueScore(db, request.params.id, request.body));
  });

  app.post("/api/triage/commit", (request, response) => {
    send(response, commitTriageScores(db, request.body));
  });

  app.use((_request, response) => {
    response.status(404).json({ error: "Not found" });
  });

  return app;
}

function send(response: express.Response, result: { status: number; body: unknown }) {
  response.status(result.status).json(result.body);
}
