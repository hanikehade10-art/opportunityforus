export function OpportunityCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col justify-between rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <div className="ofu-skeleton h-5 w-16" />
          <div className="ofu-skeleton h-5 w-20" />
        </div>

        <div className="space-y-2">
          <div className="ofu-skeleton h-3.5 w-36" />
          <div className="ofu-skeleton h-6 w-4/5" />
        </div>

        <div className="space-y-2">
          <div className="ofu-skeleton h-4 w-full" />
          <div className="ofu-skeleton h-4 w-5/6" />
        </div>

        <div className="grid gap-2.5 border-t border-hairline pt-3 sm:grid-cols-2">
          <div className="ofu-skeleton h-3.5 w-28" />
          <div className="ofu-skeleton h-3.5 w-24" />
          <div className="ofu-skeleton h-3.5 w-32" />
          <div className="ofu-skeleton h-3.5 w-28" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <div className="ofu-skeleton h-11 w-36 rounded-[var(--radius-control)]" />
        <div className="ofu-skeleton h-11 w-24 rounded-[var(--radius-control)]" />
      </div>
    </div>
  );
}

export function OpportunityDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading opportunity details" className="space-y-6">
      <span className="sr-only">Loading opportunity details...</span>
      <div
        aria-hidden="true"
        className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 sm:p-8 space-y-5"
      >
        <div className="flex flex-wrap gap-2">
          <div className="ofu-skeleton h-5 w-16" />
          <div className="ofu-skeleton h-5 w-24" />
        </div>
        <div className="space-y-2.5">
          <div className="ofu-skeleton h-4 w-48" />
          <div className="ofu-skeleton h-8 w-5/6" />
          <div className="ofu-skeleton h-4 w-full" />
          <div className="ofu-skeleton h-4 w-3/4" />
        </div>
        <div className="flex flex-wrap gap-3 border-t border-hairline pt-5">
          <div className="ofu-skeleton h-11 w-48 rounded-[var(--radius-control)]" />
          <div className="ofu-skeleton h-11 w-24 rounded-[var(--radius-control)]" />
          <div className="ofu-skeleton h-11 w-24 rounded-[var(--radius-control)]" />
          <div className="ofu-skeleton h-11 w-36 rounded-[var(--radius-control)]" />
        </div>
      </div>

      <div aria-hidden="true" className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
            <div className="ofu-skeleton h-6 w-48" />
            <div className="ofu-skeleton h-4 w-full" />
            <div className="ofu-skeleton h-4 w-full" />
            <div className="ofu-skeleton h-4 w-2/3" />
          </div>
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-3">
            <div className="ofu-skeleton h-6 w-56" />
            <div className="ofu-skeleton h-4 w-full" />
            <div className="ofu-skeleton h-4 w-4/5" />
          </div>
        </div>
        <div className="lg:col-span-4">
          <div className="rounded-[var(--radius-card)] border border-hairline bg-card p-6 space-y-4">
            <div className="ofu-skeleton h-5 w-28" />
            <div className="ofu-skeleton h-4 w-full" />
            <div className="ofu-skeleton h-4 w-5/6" />
            <div className="ofu-skeleton h-4 w-3/4" />
            <div className="ofu-skeleton h-4 w-2/3" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function DashboardListSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading items" className="space-y-4">
      <span className="sr-only">Loading items...</span>
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          aria-hidden="true"
          className="rounded-[var(--radius-card)] border border-hairline bg-card p-5 sm:p-6 space-y-3"
        >
          <div className="flex flex-wrap gap-2">
            <div className="ofu-skeleton h-5 w-16" />
            <div className="ofu-skeleton h-5 w-24" />
          </div>
          <div className="ofu-skeleton h-5 w-3/4" />
          <div className="ofu-skeleton h-4 w-full" />
          <div className="ofu-skeleton h-4 w-1/2" />
          <div className="flex gap-2.5 border-t border-hairline pt-3">
            <div className="ofu-skeleton h-11 w-32 rounded-[var(--radius-control)]" />
            <div className="ofu-skeleton h-11 w-24 rounded-[var(--radius-control)]" />
          </div>
        </div>
      ))}
    </div>
  );
}
