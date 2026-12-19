import { FormattedText } from '../FormattedText';

interface FormattedTextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  required?: boolean;
  placeholder?: string;
}

export function FormattedTextField({
  id,
  label,
  value,
  onChange,
  rows = 3,
  required = false,
  placeholder,
}: FormattedTextFieldProps) {
  const hintId = `${id}-hint`;
  const hasContent = value.trim().length > 0;

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-semibold text-primary">
        {label}
      </label>
      <textarea
        id={id}
        required={required}
        rows={rows}
        value={value}
        aria-describedby={hintId}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-[var(--radius-control)] border border-hairline bg-surface-white px-3.5 py-2 text-sm text-ink"
      />
      <p id={hintId} className="text-xs text-ink-muted">
        Start lines with - for bullets (also * for bullets, 1. for numbers, **text** for bold).
      </p>
      {hasContent && (
        <div
          aria-label={`${label.replace(/\s*\*$/, '')} preview`}
          className="rounded-[var(--radius-control)] border border-hairline bg-canvas px-3.5 py-2.5 max-h-52 overflow-y-auto space-y-1.5"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-primary">
            Preview
          </p>
          <FormattedText text={value} className="text-sm" />
        </div>
      )}
    </div>
  );
}
