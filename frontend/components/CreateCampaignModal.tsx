"use client";

import { FormEvent, useState } from "react";
import { createCampaign, ApiError } from "@/lib/api";
import ErrorBanner from "./ErrorBanner";
import Spinner from "./Spinner";

export default function CreateCampaignModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState(
    "Hi {{name}},\n\nI noticed {{company}} has been growing fast — wanted to reach out about...\n\nWorth a quick chat?\n\nBest,\n"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await createCampaign({
        name,
        goal,
        email_subject_template: subject,
        email_body_template: body,
      });
      onCreated();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create campaign");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto card p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">New campaign</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <ErrorBanner message={error} />

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="name">
              Campaign name
            </label>
            <input
              id="name"
              required
              className="input"
              placeholder="Q3 outbound — Series A SaaS"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="goal">
              Goal
            </label>
            <input
              id="goal"
              required
              className="input"
              placeholder="Book 10 discovery calls"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="subject">
              Email subject template
            </label>
            <input
              id="subject"
              required
              className="input"
              placeholder="Quick question about {{company}}"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="body">
              Email body template
            </label>
            <textarea
              id="body"
              required
              rows={6}
              className="input resize-none"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <p className="mt-1 text-xs text-slate-500">
              Use {"{{name}}"}, {"{{company}}"}, {"{{website}}"} — AI personalizes further per contact.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="btn-primary">
              {loading && <Spinner className="h-4 w-4" />}
              Create campaign
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
