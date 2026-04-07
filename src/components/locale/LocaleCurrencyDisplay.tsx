"use client";

import { useLocaleConfig, formatCurrency } from "@/lib/locale-config";
import { useLocale } from "next-intl";

interface LocaleCurrencyDisplayProps {
  value: number;
  className?: string;
}

export function LocaleCurrencyDisplay({
  value,
  className,
}: LocaleCurrencyDisplayProps) {
  const locale = useLocale();
  return <span className={className}>{formatCurrency(value, locale)}</span>;
}

/**
 * Hook to get a currency formatter for the current locale.
 * Returns a function: (value: number) => string
 */
export function useFormatCurrency() {
  const locale = useLocale();
  return (value: number) => formatCurrency(value, locale);
}
