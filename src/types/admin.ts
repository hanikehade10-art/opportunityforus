import { OpportunityFormat, OpportunityStatus } from './opportunity';

export type StaffRole = 'moderator' | 'admin';

export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export const OPPORTUNITY_STATUS_OPTIONS: {
  value: OpportunityStatus;
  label: string;
}[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'published', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'expired', label: 'Expired' },
  { value: 'archived', label: 'Archived' },
];

export const REPORT_STATUS_OPTIONS: {
  value: ReportStatus;
  label: string;
}[] = [
  { value: 'open', label: 'Open' },
  { value: 'reviewing', label: 'Reviewed' },
  { value: 'resolved', label: 'Acted on' },
  { value: 'dismissed', label: 'Dismissed' },
];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  open: 'Open',
  reviewing: 'Reviewed',
  resolved: 'Acted on',
  dismissed: 'Dismissed',
};

export interface AdminOrganisation {
  id: string;
  name: string;
  description: string;
  website: string | null;
  contact_email: string | null;
  country: string | null;
  is_sample: boolean;
  created_at: string;
  listing_count?: number;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface AdminTag {
  id: string;
  name: string;
  slug: string;
  tag_type: 'audience' | 'subcategory' | 'topic';
  created_at: string;
}

export interface AdminOpportunityRow {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  category_id: string;
  organisation_id: string;
  source_url: string;
  apply_url: string;
  eligibility_text: string;
  benefits_text: string;
  required_documents: string;
  who_can_apply: string;
  eligible_countries: string[];
  is_worldwide: boolean;
  location_text: string;
  format: OpportunityFormat;
  funding_type: string;
  amount_min: number | null;
  amount_max: number | null;
  currency: string | null;
  opens_at: string | null;
  deadline_at: string | null;
  deadline_timezone: string | null;
  is_rolling: boolean;
  last_checked_at: string | null;
  published_at: string | null;
  image_url: string | null;
  image_alt: string | null;
  image_width: number | null;
  image_height: number | null;
  created_at: string;
  updated_at: string;
  status: OpportunityStatus;
  is_verified: boolean;
  verified_by: string | null;
  verified_at: string | null;
  verification_evidence: string | null;
  is_sample: boolean;
  tag_ids: string[];
  category_name: string | null;
  organisation_name: string | null;
}

export interface AdminReportRow {
  id: string;
  opportunity_id: string | null;
  reporter_id: string | null;
  reason: string;
  details: string;
  status: ReportStatus;
  outcome: string | null;
  created_at: string;
  opportunity_title: string | null;
  opportunity_slug: string | null;
  opportunity_status: OpportunityStatus | null;
  listing_deleted?: boolean;
  deleted_opportunity_title?: string | null;
  deleted_opportunity_slug?: string | null;
  listing_deleted_at?: string | null;
}

export interface AdminModerationLogRow {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string | null;
  action: string;
  target_type: string;
  target_id: string;
  reason: string | null;
  evidence_reference: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export interface AdminOverviewResponse {
  role: StaffRole;
  counts: {
    totalListings: number;
    publishedListings: number;
    pendingReviewListings: number;
    verifiedListings: number;
    openReports: number;
    sampleListingsTotal: number;
    sampleListingsPublished: number;
    activeCategories: number;
    totalCategories: number;
  };
}

export interface SampleDataStatus {
  totalSample: number;
  publishedSample: number;
  archivedSample: number;
  otherSample: number;
}
