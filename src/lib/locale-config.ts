import { useLocale } from "next-intl";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CurrencyConfig {
  code: string;
  symbol: string;
  position: "before" | "after";
}

export interface NumberFormatConfig {
  decimal: string;
  thousands: string;
  decimalPlaces: number;
}

export interface TaxRate {
  label: string;
  value: number;
}

export interface TaxSystem {
  name: string;
  rates: TaxRate[];
  displayInclusive: boolean;
  stateRequired?: boolean;
}

export interface BusinessIdentifier {
  key: string;
  label: string;
  format?: string;
  length?: number;
  required: boolean;
}

export interface AddressFormat {
  fields: string[];
  postalCodePattern: RegExp;
  postalCodeLabel: string;
  stateRequired?: boolean;
  states?: string[];
}

export interface PhoneFormat {
  prefix: string;
  pattern: RegExp;
  placeholder: string;
}

export interface PriceDisplay {
  showCentsAlways: boolean;
  roundingRule: number;
}

export interface LocaleConfig {
  locale: string;
  currency: CurrencyConfig;
  numberFormat: NumberFormatConfig;
  dateFormat: string;
  taxSystem: TaxSystem;
  businessIdentifiers: BusinessIdentifier[];
  addressFormat: AddressFormat;
  phoneFormat: PhoneFormat;
  priceDisplay: PriceDisplay;
}

// ─── Configs ──────────────────────────────────────────────────────────────────

const FR_CONFIG: LocaleConfig = {
  locale: "fr",
  currency: { code: "EUR", symbol: "€", position: "after" },
  numberFormat: { decimal: ",", thousands: ".", decimalPlaces: 2 },
  dateFormat: "DD/MM/YYYY",
  taxSystem: {
    name: "TVA",
    rates: [
      { label: "Taux normal", value: 0.2 },
      { label: "Taux intermédiaire", value: 0.055 },
      { label: "Taux réduit", value: 0.021 },
    ],
    displayInclusive: true, // prix TTC par défaut
  },
  businessIdentifiers: [
    {
      key: "siret",
      label: "SIRET",
      format: "### ### ### #####",
      length: 14,
      required: true,
    },
    {
      key: "siren",
      label: "SIREN",
      format: "### ### ###",
      length: 9,
      required: false,
    },
    {
      key: "tva_intracom",
      label: "N° TVA Intracommunautaire",
      format: "FR## #########",
      required: false,
    },
    { key: "rcs", label: "RCS", required: false },
  ],
  addressFormat: {
    fields: ["street", "complement", "postalCode", "city"],
    postalCodePattern: /^\d{5}$/,
    postalCodeLabel: "Code postal",
  },
  phoneFormat: {
    prefix: "+33",
    pattern: /^(\+33|0)[1-9](\d{8})$/,
    placeholder: "06 12 34 56 78",
  },
  priceDisplay: { showCentsAlways: true, roundingRule: 0.05 },
};

const US_CONFIG: LocaleConfig = {
  locale: "en-US",
  currency: { code: "USD", symbol: "$", position: "before" },
  numberFormat: { decimal: ".", thousands: ",", decimalPlaces: 2 },
  dateFormat: "MM/DD/YYYY",
  taxSystem: {
    name: "Sales Tax",
    rates: [], // varies by state — handled dynamically
    displayInclusive: false, // price before tax by default
    stateRequired: true,
  },
  businessIdentifiers: [
    {
      key: "ein",
      label: "EIN (Employer Identification Number)",
      format: "##-#######",
      length: 9,
      required: true,
    },
    {
      key: "duns",
      label: "D-U-N-S Number",
      format: "##-###-####",
      required: false,
    },
    {
      key: "state_tax_id",
      label: "State Tax ID",
      required: false,
    },
  ],
  addressFormat: {
    fields: ["street", "apt", "city", "state", "zipCode"],
    postalCodePattern: /^\d{5}(-\d{4})?$/,
    postalCodeLabel: "ZIP Code",
    stateRequired: true,
    states: [
      "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA",
      "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD",
      "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
      "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC",
      "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
    ],
  },
  phoneFormat: {
    prefix: "+1",
    pattern: /^\+1[2-9]\d{9}$/,
    placeholder: "(555) 123-4567",
  },
  priceDisplay: { showCentsAlways: true, roundingRule: 0.01 },
};

const CONFIGS: Record<string, LocaleConfig> = {
  fr: FR_CONFIG,
  "en-US": US_CONFIG,
};

// ─── Accessors ────────────────────────────────────────────────────────────────

export function getLocaleConfig(locale: string): LocaleConfig {
  return CONFIGS[locale] ?? FR_CONFIG;
}

export function useLocaleConfig(): LocaleConfig {
  const locale = useLocale();
  return getLocaleConfig(locale);
}

// ─── Formatting helpers ───────────────────────────────────────────────────────

export function formatCurrency(value: number, locale: string): string {
  const config = getLocaleConfig(locale);
  return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: config.currency.code,
    minimumFractionDigits: config.numberFormat.decimalPlaces,
  }).format(value);
}

export function formatLocalDate(dateString: string, locale: string): string {
  const intlLocale = locale === "fr" ? "fr-FR" : "en-US";
  return new Intl.DateTimeFormat(intlLocale, {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(dateString));
}

export function formatLocalShortDate(
  dateString: string,
  locale: string
): string {
  const intlLocale = locale === "fr" ? "fr-FR" : "en-US";
  return new Intl.DateTimeFormat(intlLocale).format(new Date(dateString));
}

export function formatLocalPct(
  value: number,
  locale: string,
  showSign = true
): string {
  const intlLocale = locale === "fr" ? "fr-FR" : "en-US";
  return new Intl.NumberFormat(intlLocale, {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    signDisplay: showSign ? "exceptZero" : "never",
  }).format(value / 100);
}
