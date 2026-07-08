import type { CampaignStatus, ContactStatus, ContentStatus, MessageClassification } from "@/lib/types";

const CONTENT_STYLES: Record<ContentStatus, string> = {
  draft: "bg-slate-500/15 text-slate-400",
  generating: "bg-signal-blue/15 text-signal-blue animate-pulse",
  ready_for_review: "bg-signal-amber/15 text-signal-amber",
  approved: "bg-signal-green/15 text-signal-green",
  scheduled: "bg-accent-500/15 text-accent-400",
  publishing: "bg-signal-blue/15 text-signal-blue animate-pulse",
  published: "bg-signal-green/15 text-signal-green",
  failed: "bg-signal-red/15 text-signal-red",
  rejected: "bg-signal-red/15 text-signal-red",
};

const LABELS: Record<ContentStatus, string> = {
  draft: "Draft",
  generating: "Generating",
  ready_for_review: "Ready for review",
  approved: "Approved",
  scheduled: "Scheduled",
  publishing: "Publishing",
  published: "Published",
  failed: "Failed",
  rejected: "Rejected",
};

export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  return <span className={`badge ${CONTENT_STYLES[status]}`}>{LABELS[status]}</span>;
}

const CAMPAIGN_STYLES: Record<CampaignStatus, string> = {
  draft: "bg-slate-500/15 text-slate-400",
  active: "bg-signal-green/15 text-signal-green",
  paused: "bg-signal-amber/15 text-signal-amber",
  done: "bg-accent-500/15 text-accent-400",
};

export function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return <span className={`badge ${CAMPAIGN_STYLES[status]} capitalize`}>{status}</span>;
}

const CONTACT_STYLES: Record<ContactStatus, string> = {
  pending: "bg-slate-500/15 text-slate-400",
  sent: "bg-accent-500/15 text-accent-400",
  bounced: "bg-signal-red/15 text-signal-red",
  replied: "bg-signal-blue/15 text-signal-blue",
  interested: "bg-signal-green/15 text-signal-green",
  not_interested: "bg-slate-500/15 text-slate-400",
  unsubscribed: "bg-signal-red/15 text-signal-red",
};

export function ContactStatusBadge({ status }: { status: ContactStatus }) {
  return (
    <span className={`badge ${CONTACT_STYLES[status]} capitalize`}>
      {status.replace("_", " ")}
    </span>
  );
}

const CLASSIFICATION_STYLES: Record<string, string> = {
  interested: "bg-signal-green/15 text-signal-green",
  not_interested: "bg-slate-500/15 text-slate-400",
  auto_reply: "bg-signal-amber/15 text-signal-amber",
  other: "bg-accent-500/15 text-accent-400",
};

export function ClassificationBadge({
  classification,
}: {
  classification: MessageClassification;
}) {
  if (!classification) return <span className="badge bg-slate-500/15 text-slate-500">Unclassified</span>;
  return (
    <span className={`badge ${CLASSIFICATION_STYLES[classification]} capitalize`}>
      {classification.replace("_", " ")}
    </span>
  );
}
