"use client";

import { Field, FieldError, FieldLabel } from "@access/ui/components/field";
import { Input } from "@access/ui/components/input";
import { type ComponentProps, useEffect, useRef } from "react";

import type { HolderField } from "../../_lib/api/purchases";
import type { HolderDraft, HolderErrors } from "../../_lib/holders";

/** Where the focus goes: a field, or the first empty one. Another `turn` asks again. */
export interface HolderFocus {
  target: HolderField | "first";
  turn: number;
}

const fields: Record<HolderField, { label: string } & ComponentProps<typeof Input>> = {
  firstName: {
    label: "Nome",
    placeholder: "Como no documento",
    autoComplete: "given-name",
    autoCapitalize: "words",
  },
  lastName: {
    label: "Sobrenome",
    placeholder: "Como no documento",
    autoComplete: "family-name",
    autoCapitalize: "words",
  },
  email: {
    label: "E-mail",
    placeholder: "nome@email.com",
    type: "email",
    inputMode: "email",
    autoComplete: "email",
  },
  document: {
    label: "CPF",
    placeholder: "000.000.000-00",
    inputMode: "numeric",
    autoComplete: "off",
  },
};

/**
 * Figma: Dados (724:3423) and Trocar titular (724:4244): who uses one ticket, in the purchase and in the
 * change of holder (SPEC-019 T2).
 */
export function HolderInputs({
  name,
  draft,
  errors,
  requiresDocument,
  focus,
  onChange,
  onLeave,
}: {
  /** Of this ticket among the page's, for the ids and the browser's suggestions. */
  name: string;
  draft: HolderDraft;
  errors: HolderErrors;
  requiresDocument: boolean;
  focus: HolderFocus | null;
  onChange: (field: HolderField, value: string) => void;
  onLeave: (field: HolderField) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const turn = focus?.turn;
  const target = focus?.target;
  useEffect(() => {
    if (target === undefined) {
      return;
    }
    const inputs = [...(ref.current?.querySelectorAll("input") ?? [])];
    const input =
      target === "first"
        ? (inputs.find((each) => each.value === "") ?? inputs[0])
        : inputs.find((each) => each.name === target);
    input?.focus();
  }, [target, turn, name]);

  const input = (field: HolderField) => {
    const { label, autoComplete, ...props } = fields[field];
    const id = `holder-${name}-${field}`;
    const error = errors[field];
    return (
      <Field key={field}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        <Input
          id={id}
          name={field}
          size="l"
          // The focus never leaves it under the phone's bars.
          className="scroll-mt-20 scroll-mb-24"
          value={draft[field]}
          autoComplete={autoComplete === "off" ? "off" : `section-${name} ${autoComplete}`}
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : `${id}-error`}
          onChange={(event) => onChange(field, event.target.value)}
          onFocus={(event) => event.currentTarget.scrollIntoView({ block: "nearest" })}
          onBlur={() => onLeave(field)}
          {...props}
        />
        {error === undefined ? null : <FieldError id={`${id}-error`}>{error}</FieldError>}
      </Field>
    );
  };
  const pair = "flex flex-col gap-4 md:flex-row";
  return (
    <div ref={ref} className="flex flex-col gap-4">
      <div className={pair}>
        {input("firstName")}
        {input("lastName")}
      </div>
      <div className={pair}>
        {input("email")}
        {requiresDocument ? input("document") : null}
      </div>
    </div>
  );
}
