"use client";

import { type AnswerFormat, AnswerOption } from "@access/ui/components/answer-option";
import { FieldError } from "@access/ui/components/field";
import { cn } from "@access/ui/lib/utils";
import type { ReactNode } from "react";

import type { Option } from "../../../_lib/producer/receiving-options";

const layouts: Record<AnswerFormat, string> = {
  tile: "answer-tiles",
  row: "flex flex-col gap-2",
  pill: "flex flex-wrap gap-2",
};

/**
 * Figma: Opções de resposta, a question answered with a touch (SPEC-015 F9): every option in sight, with
 * nothing chosen for the producer, and the error under them. The question's title says what is asked, so
 * the label is for who does not see it, unless `showLabel` (a question of BlindPay's request).
 */
export function AnswerField<T extends string>({
  id,
  label,
  showLabel = false,
  format,
  options,
  value,
  error = null,
  icons,
  trailing,
  onChange,
}: {
  id: string;
  label: string;
  showLabel?: boolean;
  format: AnswerFormat;
  options: ReadonlyArray<Option<T>>;
  value: T | "";
  error?: string | null;
  /** Bloco: the icon of each option. */
  icons?: Readonly<Record<T, ReactNode>>;
  /** Linha: what is at the end of each option. */
  trailing?: Readonly<Record<T, ReactNode>>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p
        id={`${id}-label`}
        className={cn(showLabel ? "type-body-m-strong text-text-primary" : "sr-only")}
      >
        {label}
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        aria-invalid={error === null ? undefined : true}
        aria-describedby={error === null ? undefined : `${id}-error`}
        data-invalid={error === null ? undefined : ""}
        className={layouts[format]}
      >
        {options.map((option) => (
          <AnswerOption
            key={option.value}
            format={format}
            label={option.label}
            icon={icons?.[option.value]}
            trailing={trailing?.[option.value]}
            name={id}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
        ))}
      </div>
      {error === null ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
