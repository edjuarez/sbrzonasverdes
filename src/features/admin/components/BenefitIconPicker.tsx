import { FiCheck } from "react-icons/fi";
import {
  BENEFIT_ICON_MAP,
  BENEFIT_ICON_OPTIONS,
  type BenefitIconId,
} from "../../home/benefitIcons";

interface BenefitIconPickerProps {
  idPrefix: string;
  value: BenefitIconId;
  onChange: (icon: BenefitIconId) => void;
  disabled?: boolean;
}

export function BenefitIconPicker({
  idPrefix,
  value,
  onChange,
  disabled = false,
}: BenefitIconPickerProps) {
  const selectedOption =
    BENEFIT_ICON_OPTIONS.find((option) => option.id === value) ??
    BENEFIT_ICON_OPTIONS[0];

  return (
    <div>
      <p
        id={`${idPrefix}-icon-label`}
        className="mb-1.5 block text-sm font-medium text-text"
      >
        Icono
      </p>

      <div
        role="group"
        aria-labelledby={`${idPrefix}-icon-label`}
        className="grid grid-cols-4 gap-2 sm:grid-cols-8"
      >
        {BENEFIT_ICON_OPTIONS.map((option) => {
          const Icon = BENEFIT_ICON_MAP[option.id];
          const selected = value === option.id;

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onChange(option.id)}
              disabled={disabled}
              aria-pressed={selected}
              aria-label={`Seleccionar icono ${option.label}`}
              title={option.label}
              className={`relative flex aspect-square items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary/40 disabled:cursor-not-allowed disabled:opacity-50 ${
                selected
                  ? "border-primary bg-secondary-light text-primary"
                  : "border-border bg-surface text-muted hover:border-secondary hover:bg-background hover:text-primary"
              }`}
            >
              <Icon size={22} aria-hidden="true" />
              {selected && (
                <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white">
                  <FiCheck size={10} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-xs text-muted">
        Seleccionado: {selectedOption.label}
      </p>
    </div>
  );
}
