# Triage Tinder Issue Tracker Plan

## Summary

Build a greenfield TypeScript app with React, Vite, TailwindCSS, a small Node API, and
SQLite persistence. The app has one main issue list, a create-issue modal, checkbox
selection for triage, and a triage flow where users compare two selected issues until all
selected issues have unique numeric scores.

## Key Changes

- Scaffold a Vite React TypeScript frontend and a TypeScript Node API server.
- Use SQLite via the Node API, with the frontend calling REST endpoints.
- Use TailwindCSS and apply neobrutalism design style
- Store issues with:
    - id
    - title
    - description
    - score
    - created_at
    - updated_at

## API And Data Flow

- GET /api/issues
    - Returns all issues sorted by score DESC, then created_at ASC.
- POST /api/issues
    - Creates an issue with title, description, and default score = 0.
- PATCH /api/issues/:id/score
    - Updates an issue score after a triage comparison.
- POST /api/triage/commit
    - Accepts final selected issue scores after a completed triage session and persists
    them transactionally.

## UI Behavior

- Issue list:
    - Shows all issues sorted by priority.
    - Each issue has a checkbox for selecting it for triage.
    - Shows a warning banner when there are untriaged or tied-priority issues.
    - Shows Start triage only when at least two issues are selected.
    - Shows a small priority indicator on the right using score-derived color.
- Create issue:
    - Modal with title, description, cancel, and create button.
    - Title is required; description may be empty.
- Triage mode:
    - Displays two issue cards at a time.
    - User clicks the more important issue.
    - Winner score increments by 1.
    - Continue until every selected issue has a unique score.
    - After completion, persist final scores and return to the issue list.

## Triage Algorithm

- Start with the selected issues and their current persisted scores.
- Find any score value shared by more than one selected issue.
- Pick two issues from the tied group, oldest created first for deterministic behavior.
- Show those two issues for comparison.
- On click, increment the winner score by 1.
- Repeat tie detection, because incrementing may create a new tie with another issue.
- Finish only when all selected issues have unique scores.
- Non-selected issues are not changed.

## Test Plan

- Unit-test the triage engine:
    - all selected issues start tied
    - increment creates a higher-score tie
    - already unique scores complete immediately
    - deterministic pair selection
- API tests:
    - create issue
    - list issues sorted by score
    - create modal validation
    - start triage enabled only with two or more selected issues
    - clicking winner advances triage
    - completed triage returns to sorted issue list

## Assumptions

- Runtime is a local Node API with SQLite, not Tauri or browser SQLite.
- v1 issue fields are only title and description plus internal score/timestamps.
- Triage uses “increment wins only” scoring.
- No authentication, projects, labels, status, or multi-user sync in v1.