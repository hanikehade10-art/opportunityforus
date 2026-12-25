import { FormEvent, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CATEGORIES } from '../data/homepageContent';

const MAX_SELECTED_CATEGORIES = 5;

interface CategoryOnboardingCardProps {
  title?: string;
  description?: string;
  onSaved?: () => void;
}

export function CategoryOnboardingCard({
  title = 'Select up to 5 opportunity categories',
  description = 'To keep your workspace calm and relevant, OpportunityForUs only shows published opportunities matching the categories you select here. You can change them anytime in Profile.',
  onSaved,
}: CategoryOnboardingCardProps) {
  const { profile, updateProfile } = useAuth();
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(
    profile?.selected_categories ?? []
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const toggleCategory = (slug: string) => {
    setErrorMsg(null);
    setSavedMsg(null);
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((item) => item !== slug);
      }
      if (prev.length >= MAX_SELECTED_CATEGORIES) {
        setErrorMsg(`You can select up to ${MAX_SELECTED_CATEGORIES} categories only.`);
        return prev;
      }
      return [...prev, slug];
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedMsg(null);

    if (selectedSlugs.length === 0) {
      setErrorMsg('Please select at least 1 category (up to 5) to view opportunities.');
      return;
    }

    const selectedNames = CATEGORIES.filter((c) =>
      selectedSlugs.includes(c.id)
    ).map((c) => c.name);

    setSaving(true);
    const res = await updateProfile({
      display_name: profile?.display_name?.trim() || 'Member',
      country: profile?.country ?? null,
      selected_categories: selectedSlugs,
      interests: selectedNames,
      skills: profile?.skills ?? [],
      professions: profile?.professions ?? [],
      preferred_locations: profile?.preferred_locations ?? [],
      education_level: profile?.education_level ?? null,
      field_of_study: profile?.field_of_study ?? null,
      institution: profile?.institution ?? null,
    });
    setSaving(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'Could not save your categories right now.');
      return;
    }

    setSavedMsg('Your categories are saved. Updating your opportunities...');
    if (onSaved) {
      onSaved();
    }
  };

  const atLimit = selectedSlugs.length >= MAX_SELECTED_CATEGORIES;

  return (
    <form
      onSubmit={handleSave}
      className="rounded-[var(--radius-card)] border-2 border-[#FCA311]/70 bg-white p-6 sm:p-8 space-y-5 shadow-[0_12px_30px_-22px_rgba(11,31,68,0.22)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-hairline pb-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-[#0B1F44]">
            <SlidersHorizontal className="h-5 w-5 text-[#FCA311]" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold sm:text-2xl">{title}</h2>
          </div>
          <p className="text-base leading-relaxed text-ink-muted">{description}</p>
        </div>
        <span className="inline-flex min-h-10 items-center rounded-[var(--radius-control)] border border-hairline bg-canvas px-3.5 py-1.5 text-sm font-bold text-[#0B1F44]">
          {selectedSlugs.length} of {MAX_SELECTED_CATEGORIES} selected
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {CATEGORIES.map((category) => {
          const checked = selectedSlugs.includes(category.id);
          const disabled = !checked && atLimit;
          return (
            <label
              key={category.id}
              className={`flex min-h-12 items-start gap-3 rounded-[var(--radius-control)] border px-3.5 py-3 text-base transition-colors ${
                checked
                  ? 'border-[#0B1F44] bg-[#0B1F44]/5 font-semibold text-[#0B1F44] cursor-pointer'
                  : disabled
                    ? 'border-hairline bg-canvas/60 text-ink-muted opacity-55 cursor-not-allowed'
                    : 'border-hairline bg-canvas text-ink hover:border-[#4B6CB7] cursor-pointer'
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={() => toggleCategory(category.id)}
                className="mt-1 h-5 w-5 shrink-0 accent-[#0B1F44]"
              />
              <span className="min-w-0 leading-snug">{category.name}</span>
            </label>
          );
        })}
      </div>

      {errorMsg && (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-900"
        >
          {errorMsg}
        </p>
      )}
      {savedMsg && (
        <p
          role="status"
          className="rounded-[var(--radius-control)] border border-verified/35 bg-verified-surface p-3.5 text-sm font-medium text-[#0B1F44]"
        >
          {savedMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <button
          type="submit"
          disabled={saving || selectedSlugs.length === 0}
          className="inline-flex min-h-12 items-center gap-2 rounded-[var(--radius-control)] bg-[#FCA311] px-6 py-3 text-base font-bold text-[#0B1F44] hover:bg-[#E5920A] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <Check className="h-5 w-5" aria-hidden="true" />
          <span>{saving ? 'Saving categories...' : 'Save my categories'}</span>
        </button>
      </div>
    </form>
  );
}
