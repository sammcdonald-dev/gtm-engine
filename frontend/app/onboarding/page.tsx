"use client";

// First-run onboarding wizard (STAGE3_SPEC #4), reached only via the
// register flow (see lib/auth-context.tsx register() -> router.push
// ("/onboarding")). login() still goes straight to /dashboard — this page is
// register-only by convention, not by hard route guarding.
//
// Ambiguity resolution (register-template-picker flow, bug #11 in the build
// brief): backend RegisterIn only accepts {email, password, name} — POST
// /auth/register silently ignores any `template` field, and template
// application only happens via POST /workspaces {template} per the pinned
// spec's "Template keys accepted by POST /workspaces" section. So register
// stays a plain 3-field form (see app/register/page.tsx), and this page is
// where the template picker actually lives: picking a template here creates
// an ADDITIONAL workspace beyond the free auto-created "My First Product"
// workspace, then switches the active workspace to it. Skipping step 1
// leaves the user on their default workspace and skips step 2 entirely.
//
// Step 2 ("auto-generate first content") wiring: POST /content already
// kicks off generation via BackgroundTasks server-side (see
// backend/app/routers/content.py create_content), so there is no separate
// "regenerate" trigger needed here — we just create one starter content item
// from the template's seeded prompt and show a brief generating beat before
// advancing to step 3.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useWorkspace } from "@/lib/workspace-context";
import { createContent, createWorkspace, ApiError } from "@/lib/api";
import type { WorkspaceKind, WorkspaceTemplate } from "@/lib/types";
import { WORKSPACE_TEMPLATE_LABELS } from "@/lib/format";
import Spinner from "@/components/Spinner";
import ErrorBanner from "@/components/ErrorBanner";
import TemplatePickerCard from "@/components/TemplatePickerCard";

const TEMPLATES: WorkspaceTemplate[] = ["saas_product", "client_smb", "newsletter"];

const TEMPLATE_KIND: Record<WorkspaceTemplate, WorkspaceKind> = {
  saas_product: "product",
  client_smb: "client",
  newsletter: "product",
};

// Mirrors each template's first starter_prompts[0] entry (backend
// app/gtm/templates.py) so the auto-generated first content item matches
// what the template's seeded drafts already look like.
const TEMPLATE_FIRST_PROMPT: Record<WorkspaceTemplate, { title: string; prompt: string }> = {
  saas_product: { title: "Why we built this", prompt: "Origin story and the problem we solve" },
  client_smb: { title: "Meet the team", prompt: "Introduce the business and who's behind it" },
  newsletter: {
    title: "This week's roundup",
    prompt: "Summarize the top 3 stories in the niche this week",
  },
};

type Step = "template" | "generating" | "done";

export default function OnboardingPage() {
  const { user, loading: authLoading } = useAuth();
  const { setActiveWorkspaceId, refresh } = useWorkspace();
  const router = useRouter();

  const [step, setStep] = useState<Step>("template");
  const [selected, setSelected] = useState<WorkspaceTemplate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  async function handlePickTemplate(template: WorkspaceTemplate) {
    setSelected(template);
    setError(null);
    setBusy(true);
    try {
      const ws = await createWorkspace({
        name: `My ${WORKSPACE_TEMPLATE_LABELS[template]}`,
        kind: TEMPLATE_KIND[template],
        template,
      });
      await refresh();
      setActiveWorkspaceId(ws.id);

      setStep("generating");
      const seed = TEMPLATE_FIRST_PROMPT[template];
      await createContent({
        title: seed.title,
        prompt: seed.prompt,
        kind: "short_video",
        platform: "youtube",
      });
      // Brief beat so the "generating" state is visible — generation itself
      // runs server-side in the background (BackgroundTasks), we don't poll
      // here since the review queue (/content) already polls on its own.
      await new Promise((resolve) => setTimeout(resolve, 1200));
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to set up your workspace");
      setStep("template");
    } finally {
      setBusy(false);
    }
  }

  function handleSkip() {
    router.push("/content");
  }

  if (authLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-base-950">
        <Spinner className="h-6 w-6 text-accent-500" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-base-950 bg-grid-fade text-slate-200">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-white font-bold">
            M
          </div>
          <span className="text-lg font-semibold text-white">Momentum</span>
        </div>
        {step === "template" && (
          <button onClick={handleSkip} className="text-sm text-slate-400 hover:text-slate-200">
            Skip for now &rarr;
          </button>
        )}
      </header>

      <main className="mx-auto max-w-4xl px-6 pb-24">
        {step === "template" && (
          <div>
            <div className="mb-8 text-center">
              <h1 className="text-2xl font-semibold text-white sm:text-3xl">
                What are you setting up?
              </h1>
              <p className="mt-2 text-slate-400">
                Pick a starting point — we&apos;ll seed a posting cadence, a few
                starter content prompts, and a campaign skeleton for you.
              </p>
            </div>

            <ErrorBanner message={error} />

            {busy ? (
              <div className="flex justify-center py-16">
                <Spinner className="h-6 w-6 text-accent-500" />
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-3">
                {TEMPLATES.map((t) => (
                  <TemplatePickerCard
                    key={t}
                    template={t}
                    selected={selected === t}
                    onSelect={() => handlePickTemplate(t)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {step === "generating" && (
          <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <Spinner className="h-8 w-8 text-accent-500" />
            <p className="text-slate-300">Generating your first piece of content...</p>
          </div>
        )}

        {step === "done" && (
          <div className="flex flex-col items-center justify-center gap-4 py-24 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-signal-green/15 text-signal-green">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-7 w-7">
                <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-white">You&apos;re all set</h2>
            <p className="max-w-sm text-sm text-slate-400">
              Your workspace is seeded and your first content item is generating now.
            </p>
            <Link href="/content" className="btn-primary px-6 py-3 text-base">
              Go to review queue
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
