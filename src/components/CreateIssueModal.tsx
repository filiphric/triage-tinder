import { Loader2, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { createIssue } from "../api";
import type { Issue } from "../types";

export function CreateIssueModal({
  onClose,
  onCreated
}: {
  onClose: () => void;
  onCreated: (issue: Issue) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim()) {
      setValidationError("Title is required");
      return;
    }

    setIsSubmitting(true);
    setValidationError(null);
    try {
      const issue = await createIssue({ title, description });
      onCreated(issue);
    } catch (caught) {
      setValidationError(caught instanceof Error ? caught.message : "Could not create issue");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-4">
      <form
        aria-label="Create issue"
        className="w-full max-w-xl border-4 border-ink bg-paper p-5 shadow-brutal-lg"
        onSubmit={onSubmit}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b-4 border-ink pb-4">
          <div>
            <p className="font-display text-4xl uppercase leading-none">Create issue</p>
            <p className="mt-1 font-bold">Add the smallest useful description for comparison.</p>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <label className="block">
          <span className="mb-2 block font-black uppercase">Title</span>
          <input
            className="field"
            onChange={(event) => setTitle(event.target.value)}
            value={title}
          />
        </label>

        <label className="mt-4 block">
          <span className="mb-2 block font-black uppercase">Description</span>
          <textarea
            className="field min-h-32 resize-y"
            onChange={(event) => setDescription(event.target.value)}
            value={description}
          />
        </label>

        {validationError ? (
          <p className="mt-3 border-4 border-ink bg-punch p-3 font-bold text-white">
            {validationError}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button className="button-plain" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
            Create
          </button>
        </div>
      </form>
    </div>
  );
}
