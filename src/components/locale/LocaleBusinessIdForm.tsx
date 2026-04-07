"use client";

import { useLocaleConfig } from "@/lib/locale-config";

interface LocaleBusinessIdFormProps {
  values: Record<string, string>;
  onChange: (key: string, value: string) => void;
  disabled?: boolean;
}

export function LocaleBusinessIdForm({
  values,
  onChange,
  disabled = false,
}: LocaleBusinessIdFormProps) {
  const config = useLocaleConfig();

  return (
    <div className="space-y-3">
      {config.businessIdentifiers.map((id) => (
        <div
          key={id.key}
          className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3"
        >
          <label
            htmlFor={`biz-${id.key}`}
            className="text-sm text-slate-400"
          >
            {id.label}
            {id.required && <span className="ml-1 text-red-400">*</span>}
          </label>
          <input
            id={`biz-${id.key}`}
            type="text"
            value={values[id.key] ?? ""}
            onChange={(e) => onChange(id.key, e.target.value)}
            disabled={disabled}
            placeholder={id.format ?? ""}
            maxLength={id.length}
            className="w-48 rounded-md border border-white/10 bg-white/[0.03] px-3 py-1.5 text-right text-sm font-medium text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none disabled:opacity-50"
          />
        </div>
      ))}
    </div>
  );
}
