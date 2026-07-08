"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { createGtmPlan, listGtmPlans, ApiError } from "@/lib/api";
import type { BusinessModel, GTMPlan } from "@/lib/types";
import ErrorBanner from "@/components/ErrorBanner";
import Spinner from "@/components/Spinner";
import PlaybookCard from "@/components/PlaybookCard";

const BUSINESS_MODELS: { value: BusinessModel; label: string }[] = [
  { value: "b2b_saas", label: "B2B SaaS" },
  { value: "b2c", label: "B2C" },
  { value: "marketplace", label: "Marketplace" },
  { value: "service", label: "Service" },
];

const STAGES = ["pre-launch", "early traction", "growth", "scale"];
const BUDGET_BANDS = ["bootstrapped (<$1k/mo)", "lean ($1k-5k/mo)", "funded ($5k-25k/mo)", "well-funded ($25k+/mo)"];

export default function GtmPage() {
  const [plans, setPlans] = useState<GTMPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<GTMPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [businessName, setBusinessName] = useState("");
  const [businessModel, setBusinessModel] = useState<BusinessModel>("b2b_saas");
  const [industry, setIndustry] = useState("");
  const [targetMarket, setTargetMarket] = useState("");
  const [stage, setStage] = useState(STAGES[0]);
  const [budgetBand, setBudgetBand] = useState(BUDGET_BANDS[0]);
  const [extraContext, setExtraContext] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await listGtmPlans();
      setPlans(data);
      if (data.length > 0) setSelectedPlan(data[0]);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load plans");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const plan = await createGtmPlan({
        business_name: businessName,
        business_model: businessModel,
        industry,
        target_market: targetMarket,
        stage,
        budget_band: budgetBand,
        extra_context: extraContext || undefined,
      });
      setPlans((prev) => [plan, ...prev]);
      setSelectedPlan(plan);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to generate plan");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-white">GTM strategy</h1>
        <p className="mt-1 text-sm text-slate-400">
          Tell us about your business and get a plan built from proven playbooks,
          plus a few experimental bets worth testing.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 lg:col-span-1">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Business intake
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="business_name">
                Business name
              </label>
              <input
                id="business_name"
                required
                className="input"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="business_model">
                Business model
              </label>
              <select
                id="business_model"
                className="input"
                value={businessModel}
                onChange={(e) => setBusinessModel(e.target.value as BusinessModel)}
              >
                {BUSINESS_MODELS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="industry">
                Industry
              </label>
              <input
                id="industry"
                required
                className="input"
                placeholder="e.g. DevOps tooling"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="target_market">
                Target market
              </label>
              <input
                id="target_market"
                required
                className="input"
                placeholder="e.g. Series A-C engineering teams"
                value={targetMarket}
                onChange={(e) => setTargetMarket(e.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="stage">
                Stage
              </label>
              <select id="stage" className="input" value={stage} onChange={(e) => setStage(e.target.value)}>
                {STAGES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="budget_band">
                Budget band
              </label>
              <select
                id="budget_band"
                className="input"
                value={budgetBand}
                onChange={(e) => setBudgetBand(e.target.value)}
              >
                {BUDGET_BANDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="extra_context">
                Extra context (optional)
              </label>
              <textarea
                id="extra_context"
                rows={3}
                className="input resize-none"
                placeholder="Anything else worth knowing — competitors, constraints, past experiments..."
                value={extraContext}
                onChange={(e) => setExtraContext(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting && <Spinner className="h-4 w-4" />}
              Generate plan
            </button>
          </form>

          {plans.length > 0 && (
            <div className="mt-8 border-t border-base-700 pt-4">
              <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                Plan history
              </h3>
              <div className="space-y-2">
                {plans.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlan(p)}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                      selectedPlan?.id === p.id
                        ? "border-accent-500 bg-accent-500/10 text-accent-400"
                        : "border-base-700 text-slate-400 hover:border-base-600"
                    }`}
                  >
                    <p className="truncate font-medium">{p.business_name}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(p.created_at).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          {loading ? (
            <div className="flex justify-center py-20">
              <Spinner className="h-6 w-6 text-accent-500" />
            </div>
          ) : !selectedPlan ? (
            <div className="card flex flex-col items-center justify-center gap-2 p-16 text-center">
              <p className="text-slate-300">No plan yet.</p>
              <p className="max-w-sm text-sm text-slate-500">
                Fill out the intake form to generate your first GTM strategy.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="card p-6">
                <h2 className="mb-1 text-lg font-semibold text-white">
                  {selectedPlan.business_name}
                </h2>
                <p className="mb-4 text-xs text-slate-500">
                  {selectedPlan.business_model.replace("_", " ")} &middot; {selectedPlan.industry} &middot;{" "}
                  {selectedPlan.stage}
                </p>
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Positioning
                </h3>
                <p className="mb-4 text-sm leading-relaxed text-slate-300">
                  {selectedPlan.plan.positioning}
                </p>
                <h3 className="mb-1 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  ICP
                </h3>
                <p className="text-sm leading-relaxed text-slate-300">{selectedPlan.plan.icp}</p>
              </div>

              <div className="card p-6">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Messaging pillars
                </h3>
                <ul className="space-y-2">
                  {selectedPlan.plan.messaging_pillars.map((pillar, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-300">
                      <span className="text-accent-400">&bull;</span>
                      {pillar}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Proven strategies
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {selectedPlan.plan.proven_strategies.map((pb, i) => (
                    <PlaybookCard key={i} playbook={pb} />
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Experimental strategies
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {selectedPlan.plan.experimental_strategies.map((pb, i) => (
                    <PlaybookCard key={i} playbook={pb} />
                  ))}
                </div>
              </div>

              <div className="card p-6">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Week 1 actions
                </h3>
                <ol className="space-y-2">
                  {selectedPlan.plan.week_1_actions.map((action, i) => (
                    <li key={i} className="flex gap-2 text-sm text-slate-300">
                      <span className="font-mono text-xs text-slate-600">{i + 1}</span>
                      {action}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="card p-6">
                <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
                  KPIs to track
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selectedPlan.plan.kpis.map((k) => (
                    <span key={k} className="rounded-full bg-base-800 px-3 py-1 text-sm text-slate-300">
                      {k}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
