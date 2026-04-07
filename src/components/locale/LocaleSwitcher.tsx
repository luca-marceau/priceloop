"use client";

import { useLocale } from "next-intl";
import { useRouter, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { Globe } from "lucide-react";
import { cn } from "@/lib/utils";

const LOCALE_LABELS: Record<string, { flag: string; short: string }> = {
  fr: { flag: "🇫🇷", short: "FR" },
  "en-US": { flag: "🇺🇸", short: "US" },
};

export function LocaleSwitcher() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  function switchLocale(nextLocale: string) {
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div className="flex items-center gap-1 rounded-lg bg-white/[0.03] p-1">
      {routing.locales.map((loc) => {
        const active = loc === locale;
        const info = LOCALE_LABELS[loc];
        return (
          <button
            key={loc}
            onClick={() => switchLocale(loc)}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
              active
                ? "bg-blue-500/15 text-blue-400"
                : "text-slate-500 hover:bg-white/5 hover:text-slate-300"
            )}
          >
            <span>{info?.flag}</span>
            <span>{info?.short}</span>
          </button>
        );
      })}
    </div>
  );
}
