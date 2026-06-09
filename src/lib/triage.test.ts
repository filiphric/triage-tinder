import { describe, expect, it } from "vitest";
import { advanceTriage, getNextTriagePair, hasUniqueScores, type TriageIssue } from "./triage";

const issues: TriageIssue[] = [
  {
    id: "a",
    title: "Alpha",
    description: "",
    score: 0,
    triaged_at: null,
    created_at: "2026-01-01T00:00:00.000Z"
  },
  {
    id: "b",
    title: "Beta",
    description: "",
    score: 0,
    triaged_at: null,
    created_at: "2026-01-02T00:00:00.000Z"
  },
  {
    id: "c",
    title: "Gamma",
    description: "",
    score: 0,
    triaged_at: null,
    created_at: "2026-01-03T00:00:00.000Z"
  }
];

describe("triage engine", () => {
  it("selects the two oldest issues when all selected issues start tied", () => {
    expect(getNextTriagePair(issues)?.map((issue) => issue.id)).toEqual(["a", "b"]);
  });

  it("continues when an increment creates a higher-score tie", () => {
    const selected = [
      { ...issues[0], score: 0 },
      { ...issues[1], score: 0 },
      { ...issues[2], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" }
    ];
    const pair = getNextTriagePair(selected);
    expect(pair?.map((issue) => issue.id)).toEqual(["a", "b"]);

    const first = advanceTriage(selected, pair!, "a");

    expect(first.complete).toBe(false);
    expect(first.nextPair?.map((issue) => issue.id)).toEqual(["a", "c"]);
  });

  it("completes immediately when selected issues already have unique scores", () => {
    const uniqueIssues = [
      { ...issues[0], score: 2, triaged_at: "2026-01-04T00:00:00.000Z" },
      { ...issues[1], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
      { ...issues[2], score: 0, triaged_at: "2026-01-04T00:00:00.000Z" }
    ];

    expect(getNextTriagePair(uniqueIssues)).toBeNull();
    expect(hasUniqueScores(uniqueIssues)).toBe(true);
  });

  it("uses deterministic pair selection for the highest tied score and oldest creation time", () => {
    const pair = getNextTriagePair([
      { ...issues[2], score: 2 },
      { ...issues[0], score: 2 },
      { ...issues[1], score: 1 },
      {
        id: "d",
        title: "Delta",
        description: "",
        score: 1,
        triaged_at: null,
        created_at: "2025-12-30T00:00:00.000Z"
      }
    ]);

    expect(pair?.map((issue) => issue.id)).toEqual(["a", "c"]);
  });

  it("does not treat a triaged zero score as unfinished", () => {
    const pair = getNextTriagePair([
      { ...issues[0], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
      { ...issues[1], score: 0, triaged_at: "2026-01-04T00:00:00.000Z" }
    ]);

    expect(pair).toBeNull();
  });

  it("still compares an untriaged zero score even when scores are unique", () => {
    const pair = getNextTriagePair([
      { ...issues[0], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
      { ...issues[1], score: 0, triaged_at: null }
    ]);

    expect(pair?.map((issue) => issue.id)).toEqual(["b", "a"]);
  });
});
