"use client";

import { useTranslations } from "next-intl";
import { useId, useState, type SubmitEvent } from "react";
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

const LABEL_CLASS = "mb-1.5 block text-sm font-medium text-neutral-300";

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
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL_CLASS}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="field"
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
  submitLabel,
  onCancel,
  onSubmit,
}: BikeFormProps) {
  const t = useTranslations("bikeForm");
  const dateId = useId();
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
      setError(err instanceof Error ? err.message : t("errorFallback"));
      setSaving(false);
    }
    // On success the caller (BikeSetupFlow/BikeProfile) swaps this form
    // out for the display view, so there's no "saving" state left to
    // reset here — only the failure path needs to re-enable the form.
  };

  return (
    <form onSubmit={handleSubmit} className="mt-10 max-w-3xl">
      {notice && (
        <p role="status" className="mb-6 text-lg text-neutral-200">
          {notice}
        </p>
      )}
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <Field
          label={t("licensePlate")}
          value={values.licensePlate}
          onChange={set("licensePlate")}
          disabled={saving}
          placeholder={t("licensePlatePlaceholder")}
        />
        <Field
          label={t("nickname")}
          value={values.nickname}
          onChange={set("nickname")}
          disabled={saving}
          placeholder={t("nicknamePlaceholder")}
        />
        <Field label={t("brand")} value={values.brand} onChange={set("brand")} disabled={saving} />
        <Field label={t("model")} value={values.model} onChange={set("model")} disabled={saving} />
        <Field
          label={t("vehicleType")}
          value={values.vehicleType}
          onChange={set("vehicleType")}
          disabled={saving}
        />
        <Field label={t("color")} value={values.color} onChange={set("color")} disabled={saving} />
        <Field
          label={t("weight")}
          value={values.weightKg}
          onChange={set("weightKg")}
          disabled={saving}
          type="number"
        />
        <div>
          <label htmlFor={dateId} className={LABEL_CLASS}>
            {t("firstRegistered")}
          </label>
          <DatePicker
            id={dateId}
            value={values.firstRegistered}
            onChange={set("firstRegistered")}
            disabled={saving}
            placeholder={t("datePickerPlaceholder")}
          />
        </div>
      </div>

      {error && <p role="alert" className="mt-4 text-redline">{error}</p>}

      <div className="mt-7 flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary"
        >
          {saving ? t("saving") : (submitLabel ?? t("save"))}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="btn btn-quiet"
          >
            {t("cancel")}
          </button>
        )}
      </div>
    </form>
  );
}
