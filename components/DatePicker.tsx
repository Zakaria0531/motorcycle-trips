"use client";

import { enUS, nl } from "date-fns/locale";
import { useLocale } from "next-intl";
import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { AppLocale } from "@/i18n/request";
import { intlLocaleFor } from "@/lib/locale-format";

interface DatePickerProps {
  /** ISO "YYYY-MM-DD", or "" for no selection — matches the plain
   * string form state every other field in BikeForm uses. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

function parseIsoDate(value: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Themed replacement for a native <input type="date"> — same trigger
 * styling as the app's other text inputs (see FIELD_CLASS in
 * BikeForm.tsx) so it doesn't read as a different kind of control
 * sitting in the same form, opening a calendar popover instead of the
 * browser's native (and, per the prior fix, barely-visible) picker. */
export default function DatePicker({ value, onChange, disabled, placeholder }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseIsoDate(value);
  const locale = useLocale() as AppLocale;
  const intlLocale = intlLocaleFor(locale);
  const dateFnsLocale = locale === "nl" ? nl : enUS;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        disabled={disabled}
        className="w-full rounded-lg border border-border-subtle bg-transparent px-3 py-2 text-left text-sm text-neutral-200 transition focus:border-accent/50 focus:outline-none disabled:opacity-50 aria-expanded:border-accent/50"
      >
        {selected ? (
          new Intl.DateTimeFormat(intlLocale, { dateStyle: "medium" }).format(selected)
        ) : (
          <span className="text-neutral-500">{placeholder}</span>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          locale={dateFnsLocale}
          autoFocus
          onSelect={(date) => {
            if (!date) return;
            onChange(toIsoDate(date));
            setOpen(false);
          }}
          classNames={{
            // The generated Calendar defaults "today" to a muted/gray
            // fill — repointed at the accent orange (text only, not a
            // filled background) so it reads as "today" without
            // competing with the solid-orange selected-day treatment.
            today: "text-accent font-semibold",
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
