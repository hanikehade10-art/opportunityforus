import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  AdminCategory,
  AdminOpportunityRow,
  AdminOrganisation,
  AdminTag,
  OPPORTUNITY_STATUS_OPTIONS,
  StaffRole,
} from '../../types/admin';
import { OpportunityFormat, OpportunityStatus } from '../../types/opportunity';
import { adminFetch } from '../../lib/adminClient';
import { FormattedTextField } from './FormattedTextField';

interface AdminListingFormProps {
  role: StaffRole;
  accessToken: string;
  initialItem: AdminOpportunityRow | null;
  categories: AdminCategory[];
  tags: AdminTag[];
  organisations: AdminOrganisation[];
  onOrganisationCreated: (org: AdminOrganisation) => void;
  onSaved: (message: string) => void;
  onCancel: () => void;
  onRequestDelete?: (item: AdminOpportunityRow) => void;
}

const COMMON_TIMEZONES = [
  'UTC',
  'Africa/Lagos',
  'Africa/Nairobi',
  'Africa/Accra',
  'Africa/Johannesburg',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Dubai',
  'Asia/Kolkata',
];

const FUNDING_TYPES = [
  { value: 'unpaid', label: 'Unpaid / Volunteer / Free entry' },
  { value: 'fully_funded', label: 'Fully funded' },
  { value: 'partial', label: 'Partially funded' },
  { value: 'paid', label: 'Paid (salary / wage)' },
  { value: 'stipend', label: 'Stipend' },
  { value: 'grant', label: 'Grant' },
  { value: 'prize', label: 'Prize / Award' },
];

function slugifyDraft(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function splitEvidence(raw: string | null): { checked: string; reference: string } {
  if (!raw) return { checked: '', reference: '' };
  const match = raw.match(/Checked:\s*(.*?)\s*\|\s*Reference:\s*(.*)/i);
  if (match) {
    return { checked: match[1].trim(), reference: match[2].trim() };
  }
  return { checked: raw.trim(), reference: '' };
}

export function AdminListingForm({
  role,
  accessToken,
  initialItem,
  categories,
  tags,
  organisations,
  onOrganisationCreated,
  onSaved,
  onCancel,
  onRequestDelete,
}: AdminListingFormProps) {
  const isEditing = Boolean(initialItem);
  const isAdmin = role === 'admin';
  const parsedEvidence = splitEvidence(initialItem?.verification_evidence ?? null);

  const [title, setTitle] = useState(initialItem?.title ?? '');
  const [slug, setSlug] = useState(initialItem?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [summary, setSummary] = useState(initialItem?.summary ?? '');
  const [description, setDescription] = useState(initialItem?.description ?? '');

  const [categoryId, setCategoryId] = useState(
    initialItem?.category_id ?? categories[0]?.id ?? ''
  );
  const [organisationId, setOrganisationId] = useState(
    initialItem?.organisation_id ?? organisations[0]?.id ?? ''
  );
  const [sourceUrl, setSourceUrl] = useState(initialItem?.source_url ?? '');
  const [applyUrl, setApplyUrl] = useState(initialItem?.apply_url ?? '');

  const [whoCanApply, setWhoCanApply] = useState(initialItem?.who_can_apply ?? '');
  const [eligibilityText, setEligibilityText] = useState(
    initialItem?.eligibility_text ?? ''
  );
  const [benefitsText, setBenefitsText] = useState(initialItem?.benefits_text ?? '');
  const [requiredDocuments, setRequiredDocuments] = useState(
    initialItem?.required_documents ?? ''
  );

  const [eligibleCountries, setEligibleCountries] = useState(
    (initialItem?.eligible_countries ?? []).join(', ')
  );
  const [isWorldwide, setIsWorldwide] = useState(
    initialItem?.is_worldwide ?? false
  );
  const [locationText, setLocationText] = useState(
    initialItem?.location_text ?? ''
  );
  const [format, setFormat] = useState<OpportunityFormat>(
    initialItem?.format ?? 'online'
  );

  const [fundingType, setFundingType] = useState(
    initialItem?.funding_type ?? 'unpaid'
  );
  const [amountMin, setAmountMin] = useState(
    initialItem?.amount_min != null ? String(initialItem.amount_min) : ''
  );
  const [amountMax, setAmountMax] = useState(
    initialItem?.amount_max != null ? String(initialItem.amount_max) : ''
  );
  const [currency, setCurrency] = useState(initialItem?.currency ?? 'USD');

  const [isRolling, setIsRolling] = useState(initialItem?.is_rolling ?? false);
  const [opensAt, setOpensAt] = useState(
    toDatetimeLocalValue(initialItem?.opens_at ?? null)
  );
  const [deadlineAt, setDeadlineAt] = useState(
    toDatetimeLocalValue(initialItem?.deadline_at ?? null)
  );
  const [deadlineTimezone, setDeadlineTimezone] = useState(
    initialItem?.deadline_timezone ?? 'Africa/Lagos'
  );
  const [lastCheckedAt, setLastCheckedAt] = useState(
    toDatetimeLocalValue(initialItem?.last_checked_at ?? null)
  );

  const [status, setStatus] = useState<OpportunityStatus>(
    initialItem?.status ?? 'draft'
  );
  const [isSample, setIsSample] = useState(initialItem?.is_sample ?? false);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(
    initialItem?.tag_ids ?? []
  );

  // Admin-only verification fields
  const [isVerified, setIsVerified] = useState(initialItem?.is_verified ?? false);
  const [verificationChecked, setVerificationChecked] = useState(
    parsedEvidence.checked
  );
  const [verificationReference, setVerificationReference] = useState(
    parsedEvidence.reference
  );

  const [imageUrl, setImageUrl] = useState(initialItem?.image_url ?? '');
  const [imageAlt, setImageAlt] = useState(initialItem?.image_alt ?? '');
  const [imageWidth, setImageWidth] = useState<number | null>(
    initialItem?.image_width ?? null
  );
  const [imageHeight, setImageHeight] = useState<number | null>(
    initialItem?.image_height ?? null
  );
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [imageMetaText, setImageMetaText] = useState<string | null>(
    initialItem?.image_url && initialItem.image_width && initialItem.image_height
      ? `${initialItem.image_width} × ${initialItem.image_height} px WebP`
      : null
  );
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [moderationReason, setModerationReason] = useState('');

  // Quick inline new organisation creation
  const [showNewOrg, setShowNewOrg] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgWebsite, setNewOrgWebsite] = useState('');
  const [newOrgEmail, setNewOrgEmail] = useState('');
  const [newOrgCountry, setNewOrgCountry] = useState('');
  const [creatingOrg, setCreatingOrg] = useState(false);
  const [orgError, setOrgError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageUploadError(null);
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const lowerName = file.name.toLowerCase();
    const inferredMime = allowedMimes.has(file.type)
      ? file.type
      : lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')
        ? 'image/jpeg'
        : lowerName.endsWith('.png')
          ? 'image/png'
          : lowerName.endsWith('.webp')
            ? 'image/webp'
            : null;

    if (!inferredMime) {
      setImageUploadError('Please choose a JPG, PNG, or WebP image file.');
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageUploadError('Please choose an image smaller than 5 MB.');
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }

    setImageUploading(true);
    try {
      const res = await fetch('/api/admin/upload-image', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': inferredMime,
        },
        body: file,
      });
      const json = (await res.json().catch(() => ({}))) as {
        url?: string;
        width?: number;
        height?: number;
        sizeBytes?: number;
        error?: string;
      };
      if (!res.ok || !json.url) {
        setImageUploadError(
          json.error || 'Could not upload and optimise this image.'
        );
        return;
      }

      setImageUrl(json.url);
      setImageWidth(typeof json.width === 'number' ? json.width : null);
      setImageHeight(typeof json.height === 'number' ? json.height : null);
      const kb =
        typeof json.sizeBytes === 'number'
          ? ` · ${Math.max(1, Math.round(json.sizeBytes / 1024))} KB WebP`
          : ' WebP';
      setImageMetaText(
        json.width && json.height
          ? `${json.width} × ${json.height} px${kb}`
          : `Optimised${kb}`
      );
    } catch {
      setImageUploadError('Network error while uploading image. Please try again.');
    } finally {
      setImageUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleRemoveImage = () => {
    setImageUrl('');
    setImageAlt('');
    setImageWidth(null);
    setImageHeight(null);
    setImageMetaText(null);
    setImageUploadError(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const toggleTag = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleAddOrg = async () => {
    setOrgError(null);
    if (!newOrgName.trim()) {
      setOrgError('Enter the organisation name.');
      return;
    }
    setCreatingOrg(true);
    const res = await adminFetch<{ organisation: AdminOrganisation }>(
      '/api/admin/organisations',
      accessToken,
      {
        method: 'POST',
        body: {
          name: newOrgName.trim(),
          website: newOrgWebsite.trim() || null,
          contact_email: newOrgEmail.trim() || null,
          country: newOrgCountry.trim() || null,
          is_sample: isSample,
        },
      }
    );
    setCreatingOrg(false);

    if (!res.ok || !res.data?.organisation) {
      setOrgError(res.error || 'Could not add organisation.');
      return;
    }

    onOrganisationCreated(res.data.organisation);
    setOrganisationId(res.data.organisation.id);
    setNewOrgName('');
    setNewOrgWebsite('');
    setNewOrgEmail('');
    setNewOrgCountry('');
    setShowNewOrg(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (isAdmin && isVerified) {
      if (verificationChecked.trim().length < 5) {
        setErrorMsg(
          'To mark this listing as Verified, please describe what you checked (at least 5 characters).'
        );
        return;
      }
      if (verificationReference.trim().length < 3) {
        setErrorMsg(
          'To mark this listing as Verified, please include an evidence reference (link, email, or document note).'
        );
        return;
      }
    }

    if (
      !isRolling &&
      opensAt &&
      deadlineAt &&
      new Date(opensAt).getTime() >= new Date(deadlineAt).getTime()
    ) {
      setErrorMsg('The applications open date must be before the deadline.');
      return;
    }

    if (imageUploading) {
      setErrorMsg('Please wait for the image upload to finish before saving.');
      return;
    }

    if (imageUrl.trim() && imageAlt.trim().length < 3) {
      setErrorMsg(
        'Please add descriptive alt text for the uploaded image (at least 3 characters).'
      );
      return;
    }

    const payload: Record<string, unknown> = {
      title: title.trim(),
      slug: (slug || slugifyDraft(title)).trim(),
      summary: summary.trim(),
      description: description.trim(),
      category_id: categoryId,
      organisation_id: organisationId,
      source_url: sourceUrl.trim(),
      apply_url: applyUrl.trim(),
      who_can_apply: whoCanApply.trim(),
      eligibility_text: eligibilityText.trim(),
      benefits_text: benefitsText.trim(),
      required_documents: requiredDocuments.trim(),
      eligible_countries: eligibleCountries
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      is_worldwide: isWorldwide,
      location_text: locationText.trim(),
      format,
      funding_type: fundingType,
      amount_min: amountMin.trim() ? Number(amountMin) : null,
      amount_max: amountMax.trim() ? Number(amountMax) : null,
      currency: currency.trim() || null,
      is_rolling: isRolling,
      opens_at: opensAt ? new Date(opensAt).toISOString() : null,
      deadline_at: !isRolling && deadlineAt ? new Date(deadlineAt).toISOString() : null,
      deadline_timezone:
        (!isRolling || Boolean(opensAt)) && deadlineTimezone.trim()
          ? deadlineTimezone.trim()
          : null,
      last_checked_at: lastCheckedAt ? new Date(lastCheckedAt).toISOString() : null,
      image_url: imageUrl.trim() || null,
      image_alt: imageUrl.trim() ? imageAlt.trim() : null,
      image_width: imageUrl.trim() ? imageWidth : null,
      image_height: imageUrl.trim() ? imageHeight : null,
      status,
      is_sample: isSample,
      tag_ids: selectedTagIds,
      moderation_reason: moderationReason.trim(),
    };

    if (isAdmin) {
      payload.is_verified = isVerified;
      if (isVerified) {
        payload.verification_checked = verificationChecked.trim();
        payload.verification_reference = verificationReference.trim();
      }
    }

    setSaving(true);
    const endpoint = isEditing
      ? `/api/admin/opportunities/${initialItem!.id}`
      : '/api/admin/opportunities';
    const res = await adminFetch<{ id: string; slug: string }>(endpoint, accessToken, {
      method: isEditing ? 'PATCH' : 'POST',
      body: payload,
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not save listing. Please review the form.');
      return;
    }

    onSaved(isEditing ? 'Listing updated.' : 'Listing created.');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-7 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
        <div>
          <h2 className="text-xl font-semibold text-primary">
            {isEditing ? 'Edit opportunity' : 'Create new opportunity'}
          </h2>
          <p className="text-sm text-ink-muted">
            Fill in plain, clear language. Education is never required on listings unless the official organiser specifies it.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm font-semibold text-primary hover:border-primary/40 cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
          <span>Cancel</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMsg}
        </div>
      )}

      {/* Core Identity */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="admin-opp-title" className="block text-xs font-semibold text-primary">
            Title *
          </label>
          <input
            id="admin-opp-title"
            required
            value={title}
            onChange={(e) => {
              const next = e.target.value;
              setTitle(next);
              if (!slugTouched) setSlug(slugifyDraft(next));
            }}
            placeholder="e.g. Lagos Youth Craft Apprenticeship Grant"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="admin-opp-slug" className="block text-xs font-semibold text-primary">
            URL slug *
          </label>
          <input
            id="admin-opp-slug"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(e.target.value);
            }}
            placeholder="lagos-youth-craft-apprenticeship-grant"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="admin-opp-summary" className="block text-xs font-semibold text-primary">
            Short summary (shown on cards and link previews) *
          </label>
          <textarea
            id="admin-opp-summary"
            required
            rows={2}
            maxLength={320}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div className="sm:col-span-2">
          <FormattedTextField
            id="admin-opp-desc"
            label="Full description *"
            required
            rows={5}
            value={description}
            onChange={setDescription}
          />
        </div>
      </div>

      {/* Optional Listing Image (Hosted only, optimised to WebP <= 80 KB) */}
      <div className="space-y-4 border-t border-hairline pt-5">
        <div className="space-y-1">
          <h3 className="font-sans text-sm font-bold text-primary">
            Listing image (optional)
          </h3>
          <p className="text-xs font-medium text-ink">
            Only upload an image you have permission to use, such as the organisation&apos;s own logo or flyer.
          </p>
          <p className="text-xs text-ink-muted">
            JPG, PNG, or WebP (max 5 MB). Stored in OpportunityForUs storage, automatically resized to 800 px wide, and optimised to WebP under 80 KB.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label
            htmlFor="admin-opp-image"
            className={`inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2 text-sm font-semibold text-primary hover:border-primary/45 cursor-pointer ${
              imageUploading ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <ImagePlus className="h-4 w-4 text-[#4B6CB7]" aria-hidden="true" />
            <span>
              {imageUploading
                ? 'Optimising & uploading...'
                : imageUrl
                  ? 'Replace image'
                  : 'Upload JPG, PNG, or WebP'}
            </span>
          </label>
          <input
            ref={imageInputRef}
            id="admin-opp-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={imageUploading}
            onChange={(e) => void handleImageFileChange(e)}
            className="sr-only"
          />

          {imageUrl && (
            <button
              type="button"
              disabled={imageUploading}
              onClick={handleRemoveImage}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[var(--radius-control)] border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-900 hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove image</span>
            </button>
          )}
        </div>

        {imageUploadError && (
          <p
            role="alert"
            className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-900"
          >
            {imageUploadError}
          </p>
        )}

        {imageUrl && (
          <div className="flex flex-col gap-4 rounded-[var(--radius-control)] border border-hairline bg-surface-white p-4 sm:flex-row sm:items-start">
            <img
              src={imageUrl}
              alt={imageAlt.trim() || 'Uploaded listing preview'}
              width={120}
              height={90}
              className="h-[90px] w-[120px] shrink-0 rounded-lg border border-hairline object-cover bg-canvas"
            />
            <div className="min-w-0 flex-1 space-y-2">
              {imageMetaText && (
                <p className="text-xs font-semibold text-[#4B6CB7]">
                  {imageMetaText}
                </p>
              )}
              <div className="space-y-1">
                <label
                  htmlFor="admin-opp-image-alt"
                  className="block text-xs font-semibold text-primary"
                >
                  Image alt text *
                </label>
                <input
                  id="admin-opp-image-alt"
                  required={Boolean(imageUrl)}
                  maxLength={220}
                  value={imageAlt}
                  onChange={(e) => setImageAlt(e.target.value)}
                  placeholder="Describe the logo or flyer clearly for screen readers"
                  className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Category & Organisation */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-hairline pt-5">
        <div className="space-y-1.5">
          <label htmlFor="admin-opp-cat" className="block text-xs font-semibold text-primary">
            Category *
          </label>
          <select
            id="admin-opp-cat"
            required
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {!c.is_active ? ' (inactive)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="admin-opp-org" className="block text-xs font-semibold text-primary">
              Organisation *
            </label>
            <button
              type="button"
              onClick={() => setShowNewOrg((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline underline-offset-4 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{showNewOrg ? 'Close' : 'New org'}</span>
            </button>
          </div>
          <select
            id="admin-opp-org"
            required
            value={organisationId}
            onChange={(e) => setOrganisationId(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          >
            {organisations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </div>

        {showNewOrg && (
          <div className="sm:col-span-2 rounded-[var(--radius-control)] border border-primary/25 bg-surface-white p-4 space-y-3">
            <p className="text-xs font-semibold text-primary">Add a new organisation</p>
            {orgError && <p className="text-xs text-red-800">{orgError}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                aria-label="New organisation name"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                placeholder="Organisation name *"
                className="min-h-10 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 text-sm text-ink"
              />
              <input
                aria-label="New organisation country"
                value={newOrgCountry}
                onChange={(e) => setNewOrgCountry(e.target.value)}
                placeholder="Country (e.g. Nigeria)"
                className="min-h-10 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 text-sm text-ink"
              />
              <input
                aria-label="New organisation website"
                value={newOrgWebsite}
                onChange={(e) => setNewOrgWebsite(e.target.value)}
                placeholder="Website (https://...)"
                className="min-h-10 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 text-sm text-ink"
              />
              <input
                aria-label="New organisation contact email"
                value={newOrgEmail}
                onChange={(e) => setNewOrgEmail(e.target.value)}
                placeholder="Contact email (optional)"
                className="min-h-10 rounded-[var(--radius-control)] border border-hairline bg-canvas px-3 text-sm text-ink"
              />
            </div>
            <button
              type="button"
              disabled={creatingOrg}
              onClick={() => void handleAddOrg()}
              className="inline-flex min-h-10 items-center justify-center rounded-[var(--radius-control)] bg-primary px-4 text-xs font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
            >
              {creatingOrg ? 'Adding...' : 'Save & select organisation'}
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-source" className="block text-xs font-semibold text-primary">
            Official source link (https://) *
          </label>
          <input
            id="admin-opp-source"
            type="url"
            required
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.org/programme"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-apply" className="block text-xs font-semibold text-primary">
            Official apply link (https://) *
          </label>
          <input
            id="admin-opp-apply"
            type="url"
            required
            value={applyUrl}
            onChange={(e) => setApplyUrl(e.target.value)}
            placeholder="https://example.org/apply"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>
      </div>

      {/* Eligibility & Requirements */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-hairline pt-5">
        <div className="sm:col-span-2">
          <FormattedTextField
            id="admin-opp-who"
            label="Who can apply *"
            required
            rows={3}
            value={whoCanApply}
            onChange={setWhoCanApply}
            placeholder="e.g. Artisans, apprentices, young founders, and community builders"
          />
        </div>

        <div className="sm:col-span-2">
          <FormattedTextField
            id="admin-opp-elig"
            label="Eligibility details *"
            required
            rows={4}
            value={eligibilityText}
            onChange={setEligibilityText}
          />
        </div>

        <FormattedTextField
          id="admin-opp-benefits"
          label="Benefits"
          rows={4}
          value={benefitsText}
          onChange={setBenefitsText}
        />

        <FormattedTextField
          id="admin-opp-docs"
          label="Required documents"
          rows={4}
          value={requiredDocuments}
          onChange={setRequiredDocuments}
        />
      </div>

      {/* Location, Countries & Format */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-hairline pt-5">
        <div className="space-y-1.5">
          <label htmlFor="admin-opp-location" className="block text-xs font-semibold text-primary">
            Location text *
          </label>
          <input
            id="admin-opp-location"
            required
            value={locationText}
            onChange={(e) => setLocationText(e.target.value)}
            placeholder="e.g. Lagos, Nigeria or Worldwide (Online)"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-format" className="block text-xs font-semibold text-primary">
            Format *
          </label>
          <select
            id="admin-opp-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as OpportunityFormat)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          >
            <option value="online">Online</option>
            <option value="physical">In person</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-countries" className="block text-xs font-semibold text-primary">
            Eligible countries (comma-separated codes, e.g. NG, GH, KE)
          </label>
          <input
            id="admin-opp-countries"
            value={eligibleCountries}
            onChange={(e) => setEligibleCountries(e.target.value)}
            placeholder="NG, GH, KE"
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
          />
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isWorldwide}
              onChange={(e) => setIsWorldwide(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Open worldwide</span>
          </label>
        </div>
      </div>

      {/* Funding & Currency */}
      <div className="grid gap-4 sm:grid-cols-4 border-t border-hairline pt-5">
        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="admin-opp-funding" className="block text-xs font-semibold text-primary">
            Funding type
          </label>
          <select
            id="admin-opp-funding"
            value={fundingType}
            onChange={(e) => setFundingType(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          >
            {FUNDING_TYPES.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-currency" className="block text-xs font-semibold text-primary">
            Currency
          </label>
          <input
            id="admin-opp-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            placeholder="NGN / USD"
            maxLength={10}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          />
        </div>

        <div className="hidden sm:block" />

        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="admin-opp-min" className="block text-xs font-semibold text-primary">
            Minimum amount (optional)
          </label>
          <input
            id="admin-opp-min"
            type="number"
            min="0"
            step="any"
            value={amountMin}
            onChange={(e) => setAmountMin(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          />
        </div>

        <div className="sm:col-span-2 space-y-1.5">
          <label htmlFor="admin-opp-max" className="block text-xs font-semibold text-primary">
            Maximum amount (optional)
          </label>
          <input
            id="admin-opp-max"
            type="number"
            min="0"
            step="any"
            value={amountMax}
            onChange={(e) => setAmountMax(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          />
        </div>
      </div>

      {/* Deadline, Timezone & Last Checked */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-hairline pt-5">
        <div className="sm:col-span-2">
          <label className="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isRolling}
              onChange={(e) => setIsRolling(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Rolling deadline (no fixed closing date)</span>
          </label>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-opens" className="block text-xs font-semibold text-primary">
            Applications open date &amp; time (optional)
          </label>
          <input
            id="admin-opp-opens"
            type="datetime-local"
            value={opensAt}
            onChange={(e) => setOpensAt(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          />
        </div>

        {!isRolling && (
          <div className="space-y-1.5">
            <label htmlFor="admin-opp-deadline" className="block text-xs font-semibold text-primary">
              Deadline date &amp; time
            </label>
            <input
              id="admin-opp-deadline"
              type="datetime-local"
              value={deadlineAt}
              onChange={(e) => setDeadlineAt(e.target.value)}
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
            />
          </div>
        )}

        {(!isRolling || Boolean(opensAt)) && (
          <div className="space-y-1.5">
            <label htmlFor="admin-opp-tz" className="block text-xs font-semibold text-primary">
              Time zone (opening &amp; deadline)
            </label>
            <input
              id="admin-opp-tz"
              list="ofu-timezones"
              value={deadlineTimezone}
              onChange={(e) => setDeadlineTimezone(e.target.value)}
              placeholder="Africa/Lagos"
              className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
            />
            <datalist id="ofu-timezones">
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz} />
              ))}
            </datalist>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="admin-opp-checked" className="block text-xs font-semibold text-primary">
            Last checked date (optional)
          </label>
          <input
            id="admin-opp-checked"
            type="datetime-local"
            value={lastCheckedAt}
            onChange={(e) => setLastCheckedAt(e.target.value)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          />
        </div>
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <div className="space-y-2 border-t border-hairline pt-5">
          <p className="text-xs font-semibold text-primary">Tags (optional)</p>
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => {
              const active = selectedTagIds.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={`min-h-9 rounded-[var(--radius-control)] border px-3 py-1 text-xs font-semibold cursor-pointer ${
                    active
                      ? 'border-primary bg-primary text-surface-white'
                      : 'border-hairline bg-surface-white text-ink hover:border-primary/40'
                  }`}
                >
                  {tag.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Status & Sample flag */}
      <div className="grid gap-4 sm:grid-cols-2 border-t border-hairline pt-5">
        <div className="space-y-1.5">
          <label htmlFor="admin-opp-status" className="block text-xs font-semibold text-primary">
            Status *
          </label>
          <select
            id="admin-opp-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as OpportunityStatus)}
            className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 py-2 text-sm text-ink"
          >
            {OPPORTUNITY_STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end pb-2">
          <label className="inline-flex min-h-10 items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isSample}
              onChange={(e) => setIsSample(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            <span>Mark as SAMPLE (fictional demo data)</span>
          </label>
        </div>
      </div>

      {/* Verification (Admin Only with Required Evidence) */}
      <div className="rounded-[var(--radius-card)] border border-verified/35 bg-verified-surface p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-verified">
          <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <h3 className="font-sans text-sm font-bold text-primary">
            Verification (admins only)
          </h3>
        </div>

        {isAdmin ? (
          <>
            <p className="text-xs leading-relaxed text-ink">
              Verification means a real review and is not a guarantee. Both fields below are required before a listing can be saved as Verified.
            </p>
            <label className="inline-flex min-h-10 items-center gap-2.5 text-sm font-semibold text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Mark this listing as Verified</span>
            </label>

            {isVerified && (
              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <div className="space-y-1">
                  <label
                    htmlFor="admin-verify-checked"
                    className="block text-xs font-semibold text-primary"
                  >
                    What was checked *
                  </label>
                  <input
                    id="admin-verify-checked"
                    required
                    value={verificationChecked}
                    onChange={(e) => setVerificationChecked(e.target.value)}
                    placeholder="e.g. Official site, organiser email, and deadline"
                    className="min-h-11 w-full rounded-[var(--radius-control)] border border-verified/40 bg-surface-white px-3 text-sm text-ink"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="admin-verify-ref"
                    className="block text-xs font-semibold text-primary"
                  >
                    Evidence reference (URL or note) *
                  </label>
                  <input
                    id="admin-verify-ref"
                    required
                    value={verificationReference}
                    onChange={(e) => setVerificationReference(e.target.value)}
                    placeholder="e.g. https://official-site.org/call-2026"
                    className="min-h-11 w-full rounded-[var(--radius-control)] border border-verified/40 bg-surface-white px-3 text-sm text-ink"
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs leading-relaxed text-ink-muted">
            Current status:{' '}
            <strong className="text-primary">
              {initialItem?.is_verified ? 'Verified' : 'Not verified'}
            </strong>
            . Moderators cannot change Verified status—only administrators can verify listings with recorded evidence.
          </p>
        )}
      </div>

      {/* Moderation Reason / Note */}
      <div className="space-y-1.5 border-t border-hairline pt-5">
        <label htmlFor="admin-opp-note" className="block text-xs font-semibold text-primary">
          Moderation log note (optional — recorded for audits)
        </label>
        <input
          id="admin-opp-note"
          value={moderationReason}
          onChange={(e) => setModerationReason(e.target.value)}
          placeholder="e.g. Reviewed source link and confirmed eligibility dates"
          className="min-h-11 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-accent px-5 py-2.5 text-sm font-bold text-ink hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : isEditing ? 'Save changes' : 'Create listing'}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white px-4 py-2.5 text-sm font-semibold text-primary hover:border-primary/40 cursor-pointer"
          >
            Cancel
          </button>
        </div>

        {isAdmin && isEditing && initialItem && onRequestDelete && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onRequestDelete(initialItem)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-900 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete</span>
          </button>
        )}
      </div>
    </form>
  );
}
