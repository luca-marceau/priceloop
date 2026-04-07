"use client";

import { useLocaleConfig } from "@/lib/locale-config";

interface LocaleAddressFormProps {
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
}

const FIELD_LABELS: Record<string, Record<string, string>> = {
  fr: {
    street: "Adresse",
    complement: "Complément",
    postalCode: "Code postal",
    city: "Ville",
  },
  "en-US": {
    street: "Street address",
    apt: "Apt / Suite",
    city: "City",
    state: "State",
    zipCode: "ZIP Code",
  },
};

export function LocaleAddressForm({
  values,
  onChange,
  disabled = false,
}: LocaleAddressFormProps) {
  const config = useLocaleConfig();
  const labels = FIELD_LABELS[config.locale] ?? FIELD_LABELS.fr;

  return (
    <div className="space-y-3">
      {config.addressFormat.fields.map((field) => (
        <div
          key={field}
          className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3"
        >
          <label
            htmlFor={`addr-${field}`}
            className="text-sm text-slate-400"
          >
            {labels[field] ?? field}
          </label>
          {field === "state" && config.addressFormat.states ? (
            <select
              id={`addr-${field}`}
              value={values[field] ?? ""}
              onChange={(e) => onChange(field, e.target.value)}
              disabled={disabled}
              className="w-48 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-right text-sm font-medium text-white focus:border-blue-500 focus:outline-none disabled:opacity-50"
            >
              <option value="">—</option>
              {config.addressFormat.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`addr-${field}`}
              type="text"
              value={values[field] ?? ""}
              onChange={(e) => onChange(field, e.target.value)}
              disabled={disabled}
              className="w-48 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-right text-sm font-medium text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none disabled:opacity-50"
            />
          )}
        </div>
      ))}
    </div>
  );
}
