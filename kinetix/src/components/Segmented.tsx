export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  id?: string;
}

/** Contrôle segmenté : un groupe de boutons à état pressé exclusif. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: SegmentedProps<T>) {
  return (
    <div
      className={className ? `segmented ${className}` : "segmented"}
      role="group"
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          value={o.value}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
