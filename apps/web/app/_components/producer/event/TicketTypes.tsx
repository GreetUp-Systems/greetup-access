"use client";

import { Field, FieldDescription, FieldError, FieldLabel } from "@access/ui/components/field";
import {
  AddTicketType,
  SeatsBar,
  TicketTypeButton,
  TicketTypePreview,
} from "@access/ui/components/ticket-type";
import { cn } from "@access/ui/lib/utils";
import { type ComponentProps, type ReactNode, useEffect, useRef, useState } from "react";

import type { EventDetail, TicketType } from "../../../_lib/api/producer-events";
import { formatShortPrice } from "../../../_lib/format";
import { maskWholeNumber } from "../../../_lib/producer/masks";
import { parseReais } from "../../../_lib/producer/money";
import {
  emptyTicketTypeForm,
  fitsInCapacity,
  formatCount,
  priceAmount,
  seatsTexts,
  ticketCount,
  type TicketTypeField,
  ticketTypeForm,
  ticketTypeHelp,
  ticketTypeProblems,
} from "../../../_lib/producer/ticket-types";
import { TextField } from "../receiving/TextField";
import { useEventFlow } from "./EventFlowProvider";
import { PartWindow } from "./PartWindow";
import { ConnectionNotice } from "./QuestionFrame";
import { useFieldErrors } from "./useFieldErrors";

const fieldOrder: readonly TicketTypeField[] = ["name", "price", "quantity", "description"];

/** Preço and Quantidade: a number in Heading/H1 on a line (682:16722), with its help or its error. */
function NumberField({
  id,
  label,
  currency = false,
  error,
  help,
  ...input
}: Omit<ComponentProps<"input">, "id"> & {
  id: string;
  label: string;
  currency?: boolean;
  error: string | undefined;
  help: ReactNode;
}) {
  return (
    <Field className="flex-1">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <span
        className={cn(
          "flex items-baseline gap-2 border-b-2 pb-1-5",
          error === undefined
            ? "border-border-strong focus-within:border-border-accent"
            : "border-border-danger",
        )}
      >
        {currency ? (
          <span aria-hidden className="type-heading-h3 text-text-secondary">
            R$
          </span>
        ) : null}
        <input
          id={id}
          autoComplete="off"
          placeholder="0"
          aria-invalid={error === undefined ? undefined : true}
          aria-describedby={error === undefined ? undefined : `${id}-error`}
          className="w-full min-w-0 type-heading-h1 text-text-primary tabular-nums outline-none placeholder:text-text-tertiary"
          {...input}
        />
      </span>
      {error === undefined ? (
        <FieldDescription>{help}</FieldDescription>
      ) : (
        <FieldError id={`${id}-error`} className="type-body-m">
          {error}
        </FieldError>
      )}
    </Field>
  );
}

/**
 * Figma: Evento · Tipo de ingresso (682:16722, 682:17827; Erros 682:16954, 682:17959): the ticket seen
 * while it is written, its name, price and quantity, and what it gives right to.
 */
function TicketTypeWindow({
  event,
  type,
  open,
  onClose,
  onSaved,
}: {
  event: EventDetail;
  type: TicketType | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const flow = useEventFlow();
  const rules = {
    minimumCents: event.ticketMinPriceCents,
    fits: fitsInCapacity(event.capacity, event.ticketTypes, type?.id ?? null),
  };
  const [form, setForm] = useState(type === null ? emptyTicketTypeForm : ticketTypeForm(type));
  const { errors, settle, leave, showAll, set } = useFieldErrors<TicketTypeField>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const refs = {
    name: useRef<HTMLInputElement>(null),
    description: useRef<HTMLInputElement>(null),
    price: useRef<HTMLInputElement>(null),
    quantity: useRef<HTMLInputElement>(null),
  };

  const change = (field: TicketTypeField, value: string): void => {
    const next = { ...form, [field]: value };
    setForm(next);
    settle(ticketTypeProblems(next, rules));
  };
  const blur = (field: TicketTypeField): void =>
    leave(field, ticketTypeProblems(form, rules), form[field].trim() !== "");

  const submit = async (): Promise<void> => {
    if (saving) {
      return;
    }
    const problems = ticketTypeProblems(form, rules);
    showAll(problems);
    const first = fieldOrder.find((field) => problems[field] !== undefined);
    if (first !== undefined) {
      refs[first].current?.focus();
      return;
    }
    setSaving(true);
    setFailed(false);
    const result = await flow.saveTicketType(event.id, type?.id ?? null, form);
    setSaving(false);
    if (result.ok) {
      onSaved();
    } else if (result.problem.kind === "field") {
      set(result.problem.field, result.problem.message);
      refs[result.problem.field].current?.focus();
    } else {
      setFailed(true);
    }
  };

  const cents = parseReais(form.price);
  const quantity = Number(form.quantity);
  return (
    <PartWindow
      open={open}
      onClose={onClose}
      title={type === null ? "Novo ingresso" : "Editar ingresso"}
      description="Aparece na escolha do ingresso, na página do evento."
      action={type === null ? "Adicionar" : "Salvar"}
      cancel="Cancelar"
      saving={saving}
      onSubmit={() => void submit()}
    >
      {failed ? <ConnectionNotice onRetry={() => void submit()} retrying={saving} /> : null}
      <TicketTypePreview
        className="mx-auto md:max-w-segmented-control"
        name={form.name.trim() === "" ? null : form.name}
        quantity={quantity > 0 ? ticketCount(quantity) : null}
        price={cents === null || cents === 0 ? null : priceAmount(cents)}
      />
      <TextField
        ref={refs.name}
        id="ticket-name"
        label="Nome"
        size="l"
        autoComplete="off"
        maxLength={80}
        placeholder="Pista, Camarote, VIP…"
        value={form.name}
        error={errors.name ?? null}
        onChange={(input) => change("name", input.target.value)}
        onBlur={() => blur("name")}
      />
      <div className="flex gap-4">
        <NumberField
          ref={refs.price}
          id="ticket-price"
          label="Preço"
          currency
          inputMode="decimal"
          value={form.price}
          error={errors.price}
          help={ticketTypeHelp.price(rules.minimumCents)}
          onChange={(input) => change("price", input.target.value)}
          onBlur={() => {
            // The price is written as it will be read once left: "60,00" is 60.
            if (cents !== null) {
              setForm({ ...form, price: priceAmount(cents) });
            }
            blur("price");
          }}
        />
        <NumberField
          ref={refs.quantity}
          id="ticket-quantity"
          label="Quantidade"
          inputMode="numeric"
          value={form.quantity === "" ? "" : formatCount(quantity)}
          error={errors.quantity}
          help={
            rules.fits > 0 ? (
              <button
                type="button"
                className="cursor-pointer rounded-xs text-left type-badge-m text-text-accent outline-none hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-accent focus-visible:outline-solid"
                onClick={() => change("quantity", String(rules.fits))}
              >
                {ticketTypeHelp.fill(rules.fits)}
              </button>
            ) : (
              ticketTypeHelp.full
            )
          }
          onChange={(input) => change("quantity", maskWholeNumber(input.target.value))}
          onBlur={() => blur("quantity")}
        />
      </div>
      <TextField
        ref={refs.description}
        id="ticket-description"
        label="Descrição (opcional)"
        size="l"
        autoComplete="off"
        maxLength={500}
        placeholder="O que esse ingresso dá direito"
        value={form.description}
        onChange={(input) => change("description", input.target.value)}
      />
    </PartWindow>
  );
}

/**
 * Figma: Novo · 5 Ingressos (682:16547, 682:17734) and the Ingressos of the event page: how much of the
 * capacity the types take, each type as its ticket, and one more. Touching a type opens its window; each
 * one is saved there (`POST` or `PATCH .../ticket-types`), and a new one drops into the list.
 * `requested` counts the times the page asked for a new one (the publication's "Criar").
 */
export function TicketTypesField({
  event,
  requested = 0,
  readOnly = false,
}: {
  event: EventDetail;
  requested?: number;
  readOnly?: boolean;
}) {
  const { ticketTypes, capacity } = event;
  const [editing, setEditing] = useState<{ type: TicketType | null; key: number } | null>(null);
  const [open, setOpen] = useState(false);
  // The types that were here when the screen came: one that was not drops in.
  const [known] = useState(() => new Set(ticketTypes.map((type) => type.id)));
  const edit = (type: TicketType | null): void => {
    setEditing((current) => ({ type, key: (current?.key ?? 0) + 1 }));
    setOpen(true);
  };

  useEffect(() => {
    if (requested > 0) {
      setEditing((current) => ({ type: null, key: (current?.key ?? 0) + 1 }));
      setOpen(true);
    }
  }, [requested]);

  return (
    <div className="flex flex-col gap-3">
      {ticketTypes.length === 0 ? null : (
        <>
          <SeatsBar
            types={ticketTypes}
            capacity={capacity}
            {...seatsTexts(ticketTypes, capacity)}
            className="mb-2"
          />
          <ul aria-label="Tipos de ingresso" className="flex flex-col gap-3">
            {ticketTypes.map((type) => (
              <li key={type.id}>
                <TicketTypeButton
                  name={type.name}
                  quantity={ticketCount(type.quantity)}
                  price={priceAmount(type.priceCents)}
                  disabled={readOnly}
                  aria-label={`Editar ${type.name}, ${ticketCount(type.quantity)}, ${formatShortPrice(type.priceCents)}`}
                  className={cn(!known.has(type.id) && "ticket-type-drop")}
                  onClick={() => edit(type)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
      {readOnly ? null : (
        <AddTicketType onClick={() => edit(null)}>
          {ticketTypes.length === 0 ? "Criar o primeiro ingresso" : "Outro tipo de ingresso"}
        </AddTicketType>
      )}
      {editing === null ? null : (
        <TicketTypeWindow
          key={editing.key}
          event={event}
          type={editing.type}
          open={open}
          onClose={() => setOpen(false)}
          onSaved={() => setOpen(false)}
        />
      )}
    </div>
  );
}
