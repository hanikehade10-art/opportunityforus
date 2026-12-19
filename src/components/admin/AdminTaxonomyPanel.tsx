import { FormEvent, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { AdminCategory, AdminTag, StaffRole } from '../../types/admin';
import { adminFetch } from '../../lib/adminClient';

interface AdminTaxonomyPanelProps {
  role: StaffRole;
  accessToken: string;
  categories: AdminCategory[];
  tags: AdminTag[];
  loading: boolean;
  onUpdated: (message: string) => void;
}

export function AdminTaxonomyPanel({
  role,
  accessToken,
  categories,
  tags,
  loading,
  onUpdated,
}: AdminTaxonomyPanelProps) {
  const isAdmin = role === 'admin';
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add category form
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Inline edit category
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');

  // Add tag form
  const [tagName, setTagName] = useState('');
  const [tagType, setTagType] = useState<'audience' | 'subcategory' | 'topic'>('topic');

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!catName.trim()) return;
    setBusy(true);
    const res = await adminFetch('/api/admin/categories', accessToken, {
      method: 'POST',
      body: {
        name: catName.trim(),
        slug: catSlug.trim() || undefined,
        description: catDesc.trim(),
        sort_order: categories.length + 1,
      },
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not add category.');
      return;
    }
    setCatName('');
    setCatSlug('');
    setCatDesc('');
    onUpdated('Category added.');
  };

  const handleSaveCategoryEdit = async (id: string) => {
    setErrorMsg(null);
    setBusy(true);
    const res = await adminFetch(`/api/admin/categories/${id}`, accessToken, {
      method: 'PATCH',
      body: { name: editCatName.trim(), description: editCatDesc.trim() },
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not update category.');
      return;
    }
    setEditingCatId(null);
    onUpdated('Category updated.');
  };

  const handleToggleActive = async (cat: AdminCategory) => {
    setErrorMsg(null);
    setBusy(true);
    const res = await adminFetch(`/api/admin/categories/${cat.id}`, accessToken, {
      method: 'PATCH',
      body: { is_active: !cat.is_active },
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not update category status.');
      return;
    }
    onUpdated(cat.is_active ? 'Category deactivated.' : 'Category reactivated.');
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= categories.length) return;
    const reordered = [...categories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIndex, 0, moved);
    setErrorMsg(null);
    setBusy(true);
    const res = await adminFetch('/api/admin/categories/reorder', accessToken, {
      method: 'POST',
      body: { orderedIds: reordered.map((c) => c.id) },
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not reorder categories.');
      return;
    }
    onUpdated('Category order saved.');
  };

  const handleAddTag = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!tagName.trim()) return;
    setBusy(true);
    const res = await adminFetch('/api/admin/tags', accessToken, {
      method: 'POST',
      body: { name: tagName.trim(), tag_type: tagType },
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not add tag.');
      return;
    }
    setTagName('');
    onUpdated('Tag added.');
  };

  const handleDeleteTag = async (id: string) => {
    setErrorMsg(null);
    setBusy(true);
    const res = await adminFetch(`/api/admin/tags/${id}`, accessToken, {
      method: 'DELETE',
    });
    setBusy(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Could not delete tag.');
      return;
    }
    onUpdated('Tag removed.');
  };

  if (loading) {
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading categories and tags...</span>
        <div className="ofu-skeleton h-24 w-full rounded-[var(--radius-card)]" />
        <div className="ofu-skeleton h-24 w-full rounded-[var(--radius-card)]" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div role="alert" className="rounded-[var(--radius-control)] border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {/* Categories */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-primary">Categories</h2>
          <p className="text-sm text-ink-muted">
            {isAdmin
              ? 'Add, rename, reorder, or deactivate categories without code changes. Every change is logged.'
              : 'Moderators can view categories. Only administrators can add, rename, reorder, or deactivate categories.'}
          </p>
        </div>

        {isAdmin && (
          <form
            onSubmit={handleAddCategory}
            className="rounded-[var(--radius-card)] border border-hairline bg-card p-4 sm:p-5 space-y-3"
          >
            <p className="text-xs font-semibold text-primary">Add a new category</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                aria-label="Category name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name *"
                className="min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
              />
              <input
                aria-label="Category slug (optional)"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="Slug (optional, auto-generated)"
                className="min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
              />
              <input
                aria-label="Category short description"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short description"
                className="sm:col-span-2 min-h-11 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="ofu-btn-interactive inline-flex min-h-10 items-center gap-1.5 rounded-[var(--radius-control)] bg-accent px-4 text-sm font-semibold text-primary hover:bg-accent-hover disabled:opacity-60 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add category</span>
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {categories.map((cat, idx) => (
            <div
              key={cat.id}
              className={`rounded-[var(--radius-card)] border p-4 space-y-3 ${
                cat.is_active
                  ? 'border-hairline bg-card'
                  : 'border-hairline bg-canvas opacity-75'
              }`}
            >
              {editingCatId === cat.id ? (
                <div className="space-y-3">
                  <input
                    value={editCatName}
                    onChange={(e) => setEditCatName(e.target.value)}
                    className="min-h-10 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
                  />
                  <input
                    value={editCatDesc}
                    onChange={(e) => setEditCatDesc(e.target.value)}
                    className="min-h-10 w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveCategoryEdit(cat.id)}
                      className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] bg-primary px-3.5 text-xs font-semibold text-surface-white cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 text-xs font-semibold text-primary cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-ink-muted tabular-nums">
                        #{idx + 1}
                      </span>
                      <h3 className="font-sans text-base font-semibold text-primary">
                        {cat.name}
                      </h3>
                      <span className="text-xs text-ink-muted">/{cat.slug}</span>
                      {!cat.is_active && (
                        <span className="rounded-[var(--radius-control)] border border-hairline bg-surface-white px-2 py-0.5 text-xs font-semibold text-ink-muted">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-ink-muted leading-relaxed">
                      {cat.description}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={busy || idx === 0}
                        onClick={() => void handleMove(idx, -1)}
                        aria-label={`Move ${cat.name} up`}
                        className="ofu-btn-interactive inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white text-primary disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={busy || idx === categories.length - 1}
                        onClick={() => void handleMove(idx, 1)}
                        aria-label={`Move ${cat.name} down`}
                        className="ofu-btn-interactive inline-flex min-h-9 min-w-9 items-center justify-center rounded-[var(--radius-control)] border border-hairline bg-surface-white text-primary disabled:opacity-35 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatName(cat.name);
                          setEditCatDesc(cat.description);
                        }}
                        className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-primary cursor-pointer"
                      >
                        Rename / edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleActive(cat)}
                        className="ofu-btn-interactive min-h-9 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-xs font-semibold text-ink hover:text-primary cursor-pointer"
                      >
                        {cat.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Tags */}
      <section className="space-y-4 border-t border-hairline pt-6">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold text-primary">Tags</h2>
          <p className="text-sm text-ink-muted">
            Audience, topic, and subcategory tags used across Explore filters.
          </p>
        </div>

        <form
          onSubmit={handleAddTag}
          className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-hairline bg-card p-4 sm:flex-row sm:items-center"
        >
          <input
            required
            value={tagName}
            onChange={(e) => setTagName(e.target.value)}
            placeholder="New tag name"
            className="min-h-10 flex-1 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
          />
          <select
            value={tagType}
            onChange={(e) =>
              setTagType(e.target.value as 'audience' | 'subcategory' | 'topic')
            }
            className="min-h-10 rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3 text-sm text-ink"
          >
            <option value="topic">Topic</option>
            <option value="audience">Audience</option>
            <option value="subcategory">Subcategory</option>
          </select>
          <button
            type="submit"
            disabled={busy}
            className="ofu-btn-interactive inline-flex min-h-10 items-center justify-center gap-1.5 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-semibold text-surface-white hover:bg-primary-hover disabled:opacity-60 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add tag</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <div
              key={tag.id}
              className="inline-flex min-h-9 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-card px-3 py-1 text-xs font-medium text-ink"
            >
              <span className="font-semibold text-primary">{tag.name}</span>
              <span className="text-ink-muted">({tag.tag_type})</span>
              {isAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDeleteTag(tag.id)}
                  aria-label={`Delete tag ${tag.name}`}
                  className="text-ink-muted hover:text-red-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
