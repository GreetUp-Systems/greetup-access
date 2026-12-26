"use client";

import { CategoryOption } from "@access/ui/components/category-option";
import { Field, FieldError, FieldLabel } from "@access/ui/components/field";
import { NumberStepper } from "@access/ui/components/number-stepper";
import { Textarea } from "@access/ui/components/textarea";
import { TitleField } from "@access/ui/components/title-field";
import { type Ref, useId } from "react";

import { type EventCategory, eventCategories } from "../../../_lib/api/producer";
import { categoryIcons, categoryLabels } from "../../../_lib/event-categories";
import { type LocationForm, stepCapacity, type TextsForm } from "../../../_lib/producer/event-form";
import { digitsOnly } from "../../../_lib/producer/masks";
import { formatCount } from "../../../_lib/producer/ticket-types";
import { TextField } from "../receiving/TextField";
import { CityField } from "./CityField";

// The fields of each part of the event (SPEC-015 §6), shared by the questions of the creation and by the
// window that edits a part: the values, the errors, and leaving a field.

type Errors<F extends string> = Partial<Record<F, string>>;

/** Novo · 1 Nome (681:13662, 681:15339): the name, and what the event is. */
export function NameFields({
  name,
  category,
  errors,
  onName,
  onNameBlur,
  onCategory,
  nameRef,
  categoryRef,
}: {
  name: string;
  category: EventCategory | null;
  errors: Errors<"name" | "category">;
  onName: (value: string) => void;
  onNameBlur: () => void;
  onCategory: (value: EventCategory) => void;
  nameRef?: Ref<HTMLTextAreaElement>;
  categoryRef?: Ref<HTMLInputElement>;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <Field>
        <label htmlFor="event-name" className="sr-only">
          Nome do evento
        </label>
        <TitleField
          ref={nameRef}
          id="event-name"
          autoComplete="off"
          maxLength={120}
          placeholder="Nome do evento"
          value={name}
          aria-invalid={errors.name === undefined ? undefined : true}
          aria-describedby={errors.name === undefined ? undefined : "event-name-error"}
          onChange={(event) => onName(event.target.value.replace(/\n/g, " "))}
          onBlur={onNameBlur}
        />
        {errors.name === undefined ? null : (
          <FieldError id="event-name-error" className="type-body-m">
            {errors.name}
          </FieldError>
        )}
      </Field>
      <div className="flex flex-col gap-3">
        <p id={`${id}-label`} className="type-body-m-strong text-text-primary">
          O que é?
        </p>
        <div
          role="radiogroup"
          aria-labelledby={`${id}-label`}
          aria-describedby={errors.category === undefined ? undefined : `${id}-error`}
          aria-invalid={errors.category === undefined ? undefined : true}
          className="grid grid-cols-3 gap-2 md:flex md:flex-wrap md:gap-2-5"
        >
          {eventCategories.map((option, index) => {
            const Icon = categoryIcons[option];
            return (
              <CategoryOption
                key={option}
                ref={index === 0 ? categoryRef : undefined}
                name={`${id}-category`}
                value={option}
                checked={category === option}
                icon={<Icon aria-hidden />}
                label={categoryLabels[option]}
                onChange={() => onCategory(option)}
              />
            );
          })}
        </div>
        {errors.category === undefined ? null : (
          <FieldError id={`${id}-error`} className="type-body-m">
            {errors.category}
          </FieldError>
        )}
      </div>
    </div>
  );
}

/** Novo · 3 Onde (681:14921, 681:16164): the place, the city of the IBGE base, the address. */
export function LocationFields({
  form,
  onChange,
}: {
  form: LocationForm;
  onChange: (form: LocationForm) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <TextField
        id="event-venue"
        label="Local"
        size="l"
        autoComplete="off"
        maxLength={120}
        value={form.venueName}
        onChange={(event) => onChange({ ...form, venueName: event.target.value })}
      />
      <div className="flex flex-col gap-4 md:flex-row">
        <div className="min-w-0 flex-1">
          <CityField
            id="event-city"
            value={form.city}
            onChange={(city) => onChange({ ...form, city })}
          />
        </div>
        <TextField
          id="event-address"
          label="Endereço"
          size="l"
          autoComplete="off"
          maxLength={200}
          placeholder="Rua e número"
          className="min-w-0 flex-1"
          value={form.address}
          onChange={(event) => onChange({ ...form, address: event.target.value })}
        />
      </div>
    </div>
  );
}

/** Lotação (674:448), kept in digits and shown as "1.200". */
export function CapacityField({
  value,
  error,
  onChange,
  onBlur,
  inputRef,
}: {
  value: string;
  error?: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="event-capacity">Quantas pessoas cabem</FieldLabel>
      <NumberStepper
        ref={inputRef}
        id="event-capacity"
        value={value === "" ? "" : formatCount(Number(value))}
        placeholder="0"
        decreaseLabel="Menos pessoas"
        increaseLabel="Mais pessoas"
        aria-invalid={error === undefined ? undefined : true}
        aria-describedby={error === undefined ? undefined : "event-capacity-error"}
        onChange={(event) =>
          onChange(digitsOnly(event.target.value).replace(/^0+/, "").slice(0, 6))
        }
        onStep={(direction) => onChange(stepCapacity(value, direction))}
        onBlur={onBlur}
      />
      {error === undefined ? null : (
        <FieldError id="event-capacity-error" className="type-body-m">
          {error}
        </FieldError>
      )}
    </Field>
  );
}

/** Novo · 6 Sobre (682:17184, 682:18101): Área de texto, up to the API's sizes. */
export function TextsFields({
  form,
  onChange,
}: {
  form: TextsForm;
  onChange: (form: TextsForm) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor="event-description">Descrição</FieldLabel>
        <Textarea
          id="event-description"
          maxLength={5000}
          placeholder="O que vai acontecer, quem se apresenta, a que horas abre."
          value={form.description}
          onChange={(event) => onChange({ ...form, description: event.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="event-refund">Política de reembolso</FieldLabel>
        <Textarea
          id="event-refund"
          maxLength={2000}
          placeholder="Até quando e como devolver um ingresso."
          value={form.refundPolicy}
          onChange={(event) => onChange({ ...form, refundPolicy: event.target.value })}
        />
      </Field>
    </div>
  );
}
