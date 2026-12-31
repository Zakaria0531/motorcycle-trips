"use client";

import { LoaderCircle, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";

interface UploadButtonProps {
  loading: boolean;
  onFile: (file: File) => void;
}

export default function UploadButton({ loading, onFile }: UploadButtonProps) {
  const t = useTranslations("upload");
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".zip"
        className="hidden"
        aria-label={t("button")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={loading}
        onClick={() => inputRef.current?.click()}
        className="btn btn-primary !min-h-12 !px-5 !text-base"
      >
        {loading ? <LoaderCircle size={18} className="animate-spin" /> : <Upload size={18} />}
        {loading ? t("loadingTitle") : t("button")}
      </button>
    </>
  );
}
