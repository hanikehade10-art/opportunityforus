import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  hasPreviousPage: boolean;
  onBack: () => void;
}

export function BackButton({ hasPreviousPage, onBack }: BackButtonProps) {
  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="group ofu-btn-interactive inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border border-hairline bg-card px-3.5 py-2 text-sm font-semibold text-primary hover:border-primary/40 hover:bg-surface-white cursor-pointer"
      >
        <ArrowLeft
          className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
          aria-hidden="true"
        />
        <span>{hasPreviousPage ? 'Back' : 'Back to Homepage'}</span>
      </button>
    </div>
  );
}
