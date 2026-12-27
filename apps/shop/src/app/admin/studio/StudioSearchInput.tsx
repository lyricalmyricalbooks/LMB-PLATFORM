import { useRef } from "react";
import { Search, X } from "lucide-react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder: string;
  clearLabel?: string;
  className?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
};

/** Shared pill search input with leading icon, Escape-to-clear, and accessible clear button. */
export function StudioSearchInput({
  value,
  onChange,
  ariaLabel,
  placeholder,
  clearLabel = "Clear search",
  className,
  onKeyDown,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className={className ? `studio-words-search ${className}` : "studio-words-search"}>
      <Search size={14} aria-hidden="true" />
      <input
        ref={inputRef}
        type="search"
        className="studio-search"
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if (e.key === "Escape" && value) {
            e.preventDefault();
            e.stopPropagation();
            onChange("");
            return;
          }
          onKeyDown?.(e);
        }}
      />
      {value && (
        <button
          type="button"
          className="studio-search-clear"
          aria-label={clearLabel}
          onClick={() => {
            onChange("");
            inputRef.current?.focus();
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
