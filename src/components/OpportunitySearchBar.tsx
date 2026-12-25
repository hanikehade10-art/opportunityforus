import { FormEvent, ReactNode } from 'react';
import { Search } from 'lucide-react';

interface OpportunitySearchBarProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onSubmit: (submittedValue: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  buttonLabel?: string;
  children?: ReactNode;
}

export function OpportunitySearchBar({
  id = 'opportunity-search',
  value,
  onChange,
  onSubmit,
  placeholder = 'Search by keyword, trade, skill, hackathon, grant, or country...',
  ariaLabel = 'Search published opportunities',
  buttonLabel = 'Search',
  children,
}: OpportunitySearchBarProps) {
  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(value);
  };

  return (
    <form
      onSubmit={handleFormSubmit}
      role="search"
      aria-label={ariaLabel}
      className="space-y-3"
    >
      <div className="flex flex-col gap-2.5 rounded-xl bg-white p-2 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.45)] sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <label htmlFor={id} className="sr-only">
            Keyword search
          </label>
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id={id}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="min-h-11 w-full rounded-lg border border-transparent bg-transparent pl-10 pr-4 text-sm font-medium text-[#0B1F44] placeholder:text-slate-500 focus:border-slate-200 focus:bg-slate-50 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          className="ofu-btn-interactive inline-flex min-h-11 items-center justify-center rounded-lg bg-[#FCA311] px-6 py-2 text-sm font-bold text-[#0B1F44] hover:bg-[#E5920A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {buttonLabel}
        </button>
      </div>
      {children}
    </form>
  );
}
