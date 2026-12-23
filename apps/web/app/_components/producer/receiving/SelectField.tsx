"use client";

import { Field, FieldDescription, FieldError, FieldLabel } from "@access/ui/components/field";
import { NativeSelect, NativeSelectOption } from "@access/ui/components/native-select";
import type { ReactNode, Ref } from "react";

import type { Option } from "../../../_lib/producer/receiving-options";

/**
 * Figma: Campo de texto M with the chevron, as in Ocupação e renda (604:12540): a list with its
 * label and the help or the error under it. Nothing comes chosen: the answer is the producer's.
 */
export function SelectField<T extends string>({
  ref,
  id,
  label,
  options,
  value,
  error,
  help,
  onChange,
}: {
  ref?: Ref<HTMLSelectElement>;
  id: string;
  label: string;
  options: ReadonlyArray<Option<T>>;
  value: T | "";
  error?: string | null;
  help?: ReactNode;
  onChange: (value: T) => void;
}) {
  const failed = error !== null && error !== undefined;
  const describedBy = failed ? `${id}-error` : help ? `${id}-help` : undefined;
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect
        ref={ref}
        id={id}
        size="m"
        value={value}
        aria-invalid={failed ? true : undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          const chosen = options.find((option) => option.value === event.target.value);
          if (chosen !== undefined) {
            onChange(chosen.value);
          }
        }}
      >
        <NativeSelectOption value="" disabled>
          Escolha
        </NativeSelectOption>
        {options.map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {failed ? (
        <FieldError id={`${id}-error`}>{error}</FieldError>
      ) : help ? (
        <FieldDescription id={`${id}-help`}>{help}</FieldDescription>
      ) : null}
    </Field>
  );
}
