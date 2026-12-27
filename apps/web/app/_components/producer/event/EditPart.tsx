"use client";

import { FieldError } from "@access/ui/components/field";
import { FixedOption, SwitchOption } from "@access/ui/components/switch";
import { useRef, useState } from "react";

import type { EventCategory } from "../../../_lib/api/producer";
import type { EventDetail, UpdateEventInput } from "../../../_lib/api/producer-events";
import type { EventFormField } from "../../../_lib/producer/event-errors";
import {
  capacityProblem,
  draftChanges,
  eventMessages,
  locationChanges,
  locationFromEvent,
  minimumCapacity,
  nameProblems,
  textsChanges,
  textsFromEvent,
} from "../../../_lib/producer/event-form";
import {
  type ScheduleField,
  scheduleFromEvent,
  scheduleProblems,
} from "../../../_lib/producer/event-schedule";
import { type EditableSection, sectionTitles } from "../../../_lib/producer/event-sections";
import { CoverUpload } from "./CoverUpload";
import { CapacityField, LocationFields, NameFields, TextsFields } from "./EventFields";
import { useEventFlow } from "./EventFlowProvider";
import { PartWindow } from "./PartWindow";
import { ConnectionNotice } from "./QuestionFrame";
import { SchedulePicker } from "./SchedulePicker";
import { useFieldErrors } from "./useFieldErrors";

const descriptions: Record<EditableSection, string> = {
  nome: "Aparecem no site e na página do evento.",
  data: "Horário de Brasília.",
  capacidade: "Quantas pessoas o evento comporta.",
  titulares: "O que cada comprador preenche, por ingresso, antes de pagar.",
  local: "Onde o evento acontece.",
  capa: "Aparece no site, na página do evento e no ingresso.",
  descricao: "Aparecem na página do evento, antes da compra.",
};

interface EditProps {
  event: EventDetail;
  open: boolean;
  /** Without saving: "Cancelar", the close and the back. */
  onClose: () => void;
  onSaved: () => void;
  /** Someone already bought. */
  sold: boolean;
}

/** Saving an edition: the changes, the field the API points at, or the notice. */
function useSave(
  event: EventDetail,
  onSaved: () => void,
  onField: (field: EventFormField, message: string) => void = () => undefined,
) {
  const flow = useEventFlow();
  const [saving, setSaving] = useState(false);
  const [retry, setRetry] = useState<(() => void) | null>(null);
  const save = async (changes: UpdateEventInput): Promise<void> => {
    if (saving) {
      return;
    }
    if (Object.keys(changes).length === 0) {
      onSaved();
      return;
    }
    setSaving(true);
    setRetry(null);
    const result = await flow.saveEvent(event.id, changes);
    setSaving(false);
    if (result.ok) {
      onSaved();
    } else if (result.problem.kind === "field") {
      onField(result.problem.field, result.problem.message);
    } else {
      setRetry(() => () => void save(changes));
    }
  };
  return {
    save: (changes: UpdateEventInput) => void save(changes),
    saving,
    notice: retry === null ? null : <ConnectionNotice onRetry={retry} retrying={saving} />,
  };
}

const windowOf = (section: EditableSection, { open, onClose }: EditProps) => ({
  open,
  onClose,
  title: sectionTitles[section],
  description: descriptions[section],
  action: "Salvar",
  cancel: "Cancelar",
});

function EditName(props: EditProps) {
  const { event, onSaved } = props;
  const [form, setForm] = useState({ name: event.name, category: event.category });
  const { errors, settle, leave, showAll, set } = useFieldErrors<"name" | "category">();
  const { save, saving, notice } = useSave(event, onSaved, (field, message) => {
    if (field === "name" || field === "category") {
      set(field, message);
    }
  });
  const nameRef = useRef<HTMLTextAreaElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const change = (fields: Partial<typeof form>): void => {
    const next = { ...form, ...fields };
    setForm(next);
    settle(nameProblems(next));
  };
  const submit = (): void => {
    const problems = nameProblems(form);
    showAll(problems);
    if (problems.name !== undefined) {
      nameRef.current?.focus();
    } else if (problems.category !== undefined) {
      categoryRef.current?.focus();
    } else {
      save(draftChanges(event, form));
    }
  };
  return (
    <PartWindow {...windowOf("nome", props)} saving={saving} onSubmit={submit} wide>
      {notice}
      <NameFields
        name={form.name}
        category={form.category}
        errors={errors}
        nameRef={nameRef}
        categoryRef={categoryRef}
        onName={(name) => change({ name })}
        onNameBlur={() => leave("name", nameProblems(form), form.name.trim() !== "")}
        onCategory={(category: EventCategory) => change({ category })}
      />
    </PartWindow>
  );
}

/** In a published event too, the start stays in the future (SPEC-004 §5). */
function EditSchedule(props: EditProps) {
  const { event, onSaved } = props;
  const [fields, setFields] = useState(() => scheduleFromEvent(event));
  const { errors, settle, showAll, set } = useFieldErrors<ScheduleField>();
  const { save, saving, notice } = useSave(event, onSaved, (field, message) => {
    if (field === "startDate" || field === "endDate") {
      set(field, message);
    }
  });
  const submit = (): void => {
    const problems = scheduleProblems(fields);
    showAll(problems);
    if (Object.keys(problems).length === 0) {
      save(draftChanges(event, fields));
    }
  };
  return (
    <PartWindow {...windowOf("data", props)} saving={saving} onSubmit={submit} wide>
      {notice}
      <SchedulePicker
        fields={fields}
        errors={errors}
        onChange={(next) => {
          setFields(next);
          settle(scheduleProblems(next));
        }}
      />
    </PartWindow>
  );
}

/** Never below the seats of the types (SPEC-004 §5, SPEC-015 §6). */
function EditCapacity(props: EditProps) {
  const { event, onSaved } = props;
  const [capacity, setCapacity] = useState(String(event.capacity));
  const { errors, settle, leave, showAll, set } = useFieldErrors<"capacity">();
  const inputRef = useRef<HTMLInputElement>(null);
  const { save, saving, notice } = useSave(event, onSaved, (field, message) => {
    if (field === "capacity") {
      set("capacity", message);
    }
  });
  const problems = (value: string) => {
    const problem = capacityProblem(value, minimumCapacity(event));
    return problem === null ? {} : { capacity: problem };
  };
  const submit = (): void => {
    const found = problems(capacity);
    showAll(found);
    if (found.capacity === undefined) {
      save(draftChanges(event, { capacity }));
    } else {
      inputRef.current?.focus();
    }
  };
  return (
    <PartWindow {...windowOf("capacidade", props)} saving={saving} onSubmit={submit}>
      {notice}
      <CapacityField
        value={capacity}
        error={errors.capacity}
        inputRef={inputRef}
        onChange={(value) => {
          setCapacity(value);
          settle(problems(value));
        }}
        onBlur={() => leave("capacity", problems(capacity), capacity !== "")}
      />
    </PartWindow>
  );
}

/** The name and the e-mail always; the CPF only before the first sale (SPEC-019 T2 and T6). */
function EditHolders(props: EditProps) {
  const { event, onSaved, sold } = props;
  const [asked, setAsked] = useState(event.requiresHolderDocument);
  const { errors, settle, set } = useFieldErrors<"holderDocument">();
  const { save, saving, notice } = useSave(event, onSaved, (field, message) => {
    if (field === "holderDocument") {
      set(field, message);
      setAsked(false);
    }
  });
  const locked = sold && !event.requiresHolderDocument;
  const note = locked
    ? eventMessages.holderDocument
    : event.requiresHolderDocument && !asked
      ? "Ao salvar, os CPFs que já foram informados são apagados."
      : "Depois da primeira venda, o CPF não pode mais ser ligado: quem já comprou não informou.";
  return (
    <PartWindow
      {...windowOf("titulares", props)}
      descriptionShown
      saving={saving}
      onSubmit={() =>
        save(asked === event.requiresHolderDocument ? {} : { requiresHolderDocument: asked })
      }
    >
      {notice}
      <div className="flex flex-col gap-2">
        <FixedOption label="Nome e sobrenome" description="Aparecem na entrada" />
        <FixedOption label="E-mail" description="O contato do titular" />
        <SwitchOption
          label="CPF"
          description="Para conferir o número na entrada. A compra fica mais longa."
          checked={asked}
          disabled={locked}
          onCheckedChange={(next) => {
            setAsked(next);
            settle({});
          }}
        />
      </div>
      {errors.holderDocument === undefined ? (
        <p className="type-body-s text-text-tertiary">{note}</p>
      ) : (
        <FieldError>{errors.holderDocument}</FieldError>
      )}
    </PartWindow>
  );
}

function EditLocation(props: EditProps) {
  const { event, onSaved } = props;
  const [form, setForm] = useState(() => locationFromEvent(event));
  const { save, saving, notice } = useSave(event, onSaved);
  return (
    <PartWindow
      {...windowOf("local", props)}
      saving={saving}
      onSubmit={() => save(locationChanges(event, form))}
      wide
    >
      {notice}
      <LocationFields form={form} onChange={setForm} />
    </PartWindow>
  );
}

function EditTexts(props: EditProps) {
  const { event, onSaved } = props;
  const [form, setForm] = useState(() => textsFromEvent(event));
  const { save, saving, notice } = useSave(event, onSaved);
  return (
    <PartWindow
      {...windowOf("descricao", props)}
      saving={saving}
      onSubmit={() => save(textsChanges(event, form))}
      wide
    >
      {notice}
      <TextsFields form={form} onChange={setForm} />
    </PartWindow>
  );
}

/** The cover is saved as it is sent, so its window only ends. */
function EditCover(props: EditProps) {
  const { event, onClose } = props;
  const flow = useEventFlow();
  const cover = flow.cover(event.id);
  return (
    <PartWindow
      {...windowOf("capa", props)}
      action="Concluir"
      cancel={undefined}
      disabled={cover.status === "uploading"}
      onSubmit={onClose}
      wide
    >
      {cover.status === "failed" ? (
        <ConnectionNotice onRetry={() => flow.retryCover(event.id)} />
      ) : null}
      <CoverUpload event={event} />
    </PartWindow>
  );
}

/** Figma: Evento · Editar uma parte (683:18008, 683:19349), at `?editar=<parte>` (SPEC-015 C8). */
export function EditPart({ section, ...props }: EditProps & { section: EditableSection }) {
  switch (section) {
    case "nome":
      return <EditName {...props} />;
    case "data":
      return <EditSchedule {...props} />;
    case "capacidade":
      return <EditCapacity {...props} />;
    case "titulares":
      return <EditHolders {...props} />;
    case "local":
      return <EditLocation {...props} />;
    case "descricao":
      return <EditTexts {...props} />;
    case "capa":
      return <EditCover {...props} />;
  }
}
