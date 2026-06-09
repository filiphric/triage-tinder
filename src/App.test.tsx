import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import type { Issue } from "./types";

const baseIssues: Issue[] = [
  {
    id: "a",
    title: "Fix checkout",
    description: "Payments fail on retry",
    score: 0,
    triaged_at: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z"
  },
  {
    id: "b",
    title: "Improve search",
    description: "Search misses exact title matches",
    score: 0,
    triaged_at: null,
    created_at: "2026-01-02T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z"
  },
  {
    id: "c",
    title: "Polish empty state",
    description: "",
    score: 0,
    triaged_at: null,
    created_at: "2026-01-03T00:00:00.000Z",
    updated_at: "2026-01-03T00:00:00.000Z"
  }
];

describe("App", () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates the create issue modal title before calling the API", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    render(<App />);
    await screen.findByText("No issues yet");

    fireEvent.click(screen.getByRole("button", { name: /new issue/i }));
    fireEvent.click(await screen.findByRole("button", { name: /^create$/i }));

    expect(await screen.findByText("Title is required")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("shows Start triage only after two or more issues are selected", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(baseIssues.slice(0, 2)));

    render(<App />);
    await screen.findByText("Fix checkout");

    expect(screen.queryByRole("button", { name: /start triage/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Select Fix checkout for triage"));
    expect(screen.queryByRole("button", { name: /start triage/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Select Improve search for triage"));
    expect(screen.getByRole("button", { name: /start triage/i })).toBeInTheDocument();
  });

  it("selects and deselects every listed issue with the bulk selection control", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(baseIssues));

    render(<App />);
    await screen.findByText("Fix checkout");

    expect(screen.getByText("Pick issue")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /select all/i }));

    for (const issue of baseIssues) {
      expect(screen.getByLabelText(`Select ${issue.title} for triage`)).toBeChecked();
    }
    expect(screen.getByText("3 selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start triage/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /deselect/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /deselect/i }));

    for (const issue of baseIssues) {
      expect(screen.getByLabelText(`Select ${issue.title} for triage`)).not.toBeChecked();
    }
    expect(screen.getByText("0 selected")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /start triage/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /select all/i })).toBeInTheDocument();
  });

  it("clicking a winner advances to the next tied comparison", async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse(baseIssues));

    render(<App />);
    await screen.findByText("Fix checkout");

    for (const issue of baseIssues) {
      fireEvent.click(screen.getByLabelText(`Select ${issue.title} for triage`));
    }

    fireEvent.click(screen.getByRole("button", { name: /start triage/i }));
    fireEvent.click(screen.getByRole("button", { name: /Fix checkout/i }));

    expect(screen.getByRole("button", { name: /Improve search/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Polish empty state/i })).toBeInTheDocument();
  });

  it("returns to the sorted issue list after completed triage", async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(baseIssues.slice(0, 2)))
      .mockResolvedValueOnce(
        jsonResponse([
          { ...baseIssues[0], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
          { ...baseIssues[1], score: 0, triaged_at: "2026-01-04T00:00:00.000Z" }
        ])
      );

    render(<App />);
    await screen.findByText("Fix checkout");

    fireEvent.click(screen.getByLabelText("Select Fix checkout for triage"));
    fireEvent.click(screen.getByLabelText("Select Improve search for triage"));
    fireEvent.click(screen.getByRole("button", { name: /start triage/i }));
    fireEvent.click(screen.getByRole("button", { name: /Fix checkout/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenLastCalledWith(
        "/api/triage/commit",
        expect.objectContaining({ method: "POST" })
      );
    });
    expect(await screen.findByText("0 selected")).toBeInTheDocument();
    expect(screen.getByText("Fix checkout")).toBeInTheDocument();
  });

  it("keeps completed triage locked and retryable when saving fails", async () => {
    mockFetch
      .mockResolvedValueOnce(jsonResponse(baseIssues.slice(0, 2)))
      .mockResolvedValueOnce(
        jsonResponse({ error: "Duplicate final scores" }, { ok: false, status: 400 })
      )
      .mockResolvedValueOnce(
        jsonResponse([
          { ...baseIssues[0], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
          { ...baseIssues[1], score: 0, triaged_at: "2026-01-04T00:00:00.000Z" }
        ])
      );

    render(<App />);
    await screen.findByText("Fix checkout");

    fireEvent.click(screen.getByLabelText("Select Fix checkout for triage"));
    fireEvent.click(screen.getByLabelText("Select Improve search for triage"));
    fireEvent.click(screen.getByRole("button", { name: /start triage/i }));
    fireEvent.click(screen.getByRole("button", { name: /Fix checkout/i }));

    expect(await screen.findByText("Duplicate final scores")).toBeInTheDocument();
    expect(screen.getByText("Triage complete")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Fix checkout/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /retry save/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
    expect(await screen.findByText("0 selected")).toBeInTheDocument();
  });

  it("sorts newly created issues with the same timestamp by id", async () => {
    const existingIssue = {
      ...baseIssues[0],
      id: "b",
      title: "Existing issue",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z"
    };
    const createdIssue = {
      ...baseIssues[1],
      id: "a",
      title: "Created issue",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z"
    };
    mockFetch
      .mockResolvedValueOnce(jsonResponse([existingIssue]))
      .mockResolvedValueOnce(jsonResponse(createdIssue));

    render(<App />);
    await screen.findByText("Existing issue");

    fireEvent.click(screen.getByRole("button", { name: /new issue/i }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Created issue" } });
    fireEvent.click(screen.getByRole("button", { name: /^create$/i }));

    await screen.findByText("Created issue");

    const issueTitles = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent);
    expect(issueTitles).toEqual(["Created issue", "Existing issue"]);
  });

  it("does not warn when a completed triage leaves an issue at score zero", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse([
        { ...baseIssues[0], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
        { ...baseIssues[1], score: 0, triaged_at: "2026-01-04T00:00:00.000Z" }
      ])
    );

    render(<App />);

    await screen.findByText("Fix checkout");
    expect(screen.queryByText("Priority needs a pass")).not.toBeInTheDocument();
    expect(screen.queryByText("Untriaged")).not.toBeInTheDocument();
  });

  it("starts a comparison when a selected zero-score issue is still untriaged", async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse([
        { ...baseIssues[0], score: 1, triaged_at: "2026-01-04T00:00:00.000Z" },
        { ...baseIssues[1], score: 0, triaged_at: null }
      ])
    );

    render(<App />);
    await screen.findByText("Fix checkout");

    fireEvent.click(screen.getByLabelText("Select Fix checkout for triage"));
    fireEvent.click(screen.getByLabelText("Select Improve search for triage"));
    fireEvent.click(screen.getByRole("button", { name: /start triage/i }));

    expect(screen.getByText("Pick the issue that matters more")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

function jsonResponse(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return {
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body
  };
}
