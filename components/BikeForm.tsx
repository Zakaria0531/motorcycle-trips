"use client";

import { useState, type SubmitEvent } from "react";
import DatePicker from "@/components/DatePicker";
import type { BikeInput } from "@/lib/bike-cloud";

export interface BikeFormValues {
  licensePlate: string;
  brand: string;
  model: string;
  vehicleType: string;
  color: string;
  weightKg: string;
  firstRegistered: string;
  nickname: string;
}

export const EMPTY_BIKE_FORM_VALUES: BikeFormValues = {
  licensePlate: "",
  brand: "",
  model: "",
  vehicleType: "",
  color: "",
  weightKg: "",
  firstRegistered: "",
  nickname: "",
};

function toBikeInput(values: BikeFormValues): BikeInput {
  const text = (v: string) => (v.trim() ? v.trim() : null);
  const weight = values.weightKg.trim() ? Number(values.weightKg) : null;
  return {
    licensePlate: text(values.licensePlate),
    brand: text(values.brand),
    model: text(values.model),
    vehicleType: text(values.vehicleType),
    color: text(values.color),
    weightKg: weight != null && Number.isFinite(weight) ? weight : null,
    firstRegistered: values.firstRegistered || null,
    nickname: text(values.nickname),
  };
}

const FIELD_CLASS =
  "mt-1.5 w-full rounded-lg border border-border-subtle bg-transparent px-3 py-2 text-sm text-neutral-200 transition focus:border-accent/50 focus:outline-none disabled:opacity-50";
const LABEL_CLASS = "block text-xs font-medium text-neutral-400";

function Field({
  label,
  value,
  onChange,
  disabled,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <label className={LABEL_CLASS}>{label}</label>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={FIELD_CLASS}
      />
    </div>
  );
}

interface BikeFormProps {
  initialValues: BikeFormValues;
  /** An inline note shown above the fields — used for the "couldn't find
   * this plate" fallback message on first-time setup. */
  notice?: string;
  submitLabel?: string;
  onCancel?: () => void;
  onSubmit: (input: BikeInput) => Promise<void>;
}

/** The shared field set for both first-time bike setup (after an RDW
 * lookup, found or not) and later edits of an existing bike — same
 * fields either way, just different surrounding chrome (a notice, a
 * Cancel button) supplied by the caller. */
export default function BikeForm({
  initialValues,
  notice,
  submitLabel = "Save",
  onCancel,
  onSubmit,
}: BikeFormProps) {
  const [values, setValues] = useState(initialValues);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof BikeFormValues) => (v: string) =>
    setValues((prev) => ({ ...prev, [key]: v }));

  const handleSubmit = async (e: SubmitEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit(toBikeInput(values));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save bike details");
      setSaving(false);
    }
    // On success the caller (BikeSetupFlow/BikeProfile) swaps this form
    // out for the display view, so there's no "saving" state left to
    // reset here — only the failure path needs to re-enable the form.
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      {notice && (
        <p className="mb-4 rounded-lg border border-border-subtle bg-surface p-3 text-sm text-neutral-400">
          {notice}
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field
          label="License plate"
          value={values.licensePlate}
          onChange={set("licensePlate")}
          disabled={saving}
          placeholder="e.g. AB12CD"
        />
        <Field
          label="Nickname"
          value={values.nickname}
          onChange={set("nickname")}
          disabled={saving}
          placeholder="What do you call it?"
        />
        <Field label="Brand" value={values.brand} onChange={set("brand")} disabled={saving} />
        <Field label="Model" value={values.model} onChange={set("model")} disabled={saving} />
        <Field
          label="Vehicle type"
          value={values.vehicleType}
          onChange={set("vehicleType")}
          disabled={saving}
        />
        <Field label="Color" value={values.color} onChange={set("color")} disabled={saving} />
        <Field
          label="Weight (kg)"
          value={values.weightKg}
          onChange={set("weightKg")}
          disabled={saving}
          type="number"
        />
        <div>
          <label className={LABEL_CLASS}>First registered</label>
          <div className="mt-1.5">
            <DatePicker
              value={values.firstRegistered}
              onChange={set("firstRegistered")}
              disabled={saving}
            />
          </div>
        </div>
      </div>

      {error && <p className="mt-3 text-sm text-redline">{error}</p>}

      <div className="mt-5 flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg border border-border-subtle bg-surface-raised px-4 py-2 text-sm font-medium text-neutral-200 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-neutral-300 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
