import type { ProducerProfile } from "../api/producer";
import type { EventDetail } from "../api/producer-events";
import type { EditableSection } from "./event-sections";
import { seatsInTypes } from "./ticket-types";

// What the publication of an event needs (SPEC-015 §6, C9, E6; SPEC-004 §4): the verification
// approved, the cover, the category and the city, a ticket type, a date in the future and the types
// within the capacity. Each item says what it is, what is missing and where it is solved.

export type RequirementKey =
  "verification" | "cover" | "categoryCity" | "ticketType" | "futureDate" | "capacity";

/** Done (check), waiting on someone else (clock) or missing, with what to do (alert). */
export type RequirementState = "done" | "waiting" | "missing";

export interface RequirementAction {
  label: string;
  /**
   * The Recebimento, for the verification; a part of the event (`?editar=`), a new ticket type or the
   * types that there are, for the rest.
   */
  target:
    | { kind: "receiving" }
    | { kind: "section"; section: EditableSection }
    | { kind: "newTicketType" }
    | { kind: "ticketTypes" };
}

export interface Requirement {
  key: RequirementKey;
  state: RequirementState;
  title: string;
  /** The line under the title, when the item has one. */
  detail: string | null;
  action: RequirementAction | null;
  /** The phone's bar, which says only the first one: "Falta a capa". */
  short: string;
}

export const receivingHref = "/producer/receiving";

const toReceiving = (label: string): RequirementAction => ({
  label,
  target: { kind: "receiving" },
});

/**
 * The verification's line, by the producer (SPEC-015 E6), in the order of the table: ready, the
 * receiving account failed, BlindPay's request for information, refused, in analysis, approved and
 * still releasing, and nothing sent.
 */
export function verificationRequirement(producer: ProducerProfile): Requirement {
  const line = (
    state: RequirementState,
    title: string,
    detail: string | null,
    action: RequirementAction | null,
    short = "Falta a verificação",
  ): Requirement => ({ key: "verification", state, title, detail, action, short });

  const { status } = producer.compliance;
  if (producer.onboardingStatus === "ready") {
    return line("done", "Verificação aprovada", null, null);
  }
  if (producer.stellar.status === "failed") {
    return line(
      "missing",
      "Conta de recebimento com erro",
      "Prepare a conta de novo no Recebimento.",
      toReceiving("Resolver"),
      "Conta com erro",
    );
  }
  if (status === "compliance_request") {
    return line(
      "missing",
      "Pedido de informações da BlindPay",
      "Responda para a verificação seguir.",
      toReceiving("Responder"),
      "Pedido da BlindPay",
    );
  }
  if (status === "rejected") {
    return line(
      "missing",
      "Verificação recusada",
      "Corrija os dados e envie de novo.",
      toReceiving("Corrigir"),
      "Verificação recusada",
    );
  }
  if (status === "verifying") {
    return line(
      "waiting",
      "Verificação em análise",
      "Publicar fica liberado quando a BlindPay aprovar.",
      null,
      "Em análise",
    );
  }
  if (status === "approved" || status === "approved_rfi") {
    return line(
      "waiting",
      "Liberando o recebimento",
      "Publicar fica liberado em instantes.",
      null,
      "Quase liberado",
    );
  }
  return line(
    "missing",
    "Verificação pendente",
    "Termine a configuração do recebimento.",
    toReceiving("Configurar"),
  );
}

const missing = (
  key: RequirementKey,
  title: string,
  label: string,
  target: RequirementAction["target"],
  short: string,
): Requirement => ({
  key,
  state: "missing",
  title,
  detail: null,
  action: { label, target },
  short,
});

const done = (key: RequirementKey, title: string): Requirement => ({
  key,
  state: "done",
  title,
  detail: null,
  action: null,
  short: "",
});

/** The six requirements, in the order they are solved (C9). */
export function publishRequirements(
  event: EventDetail,
  producer: ProducerProfile,
  now: Date = new Date(),
): Requirement[] {
  const { category, city } = event;
  return [
    verificationRequirement(producer),
    event.coverUrl === null
      ? missing(
          "cover",
          "Capa do evento",
          "Enviar",
          { kind: "section", section: "capa" },
          "Falta a capa",
        )
      : done("cover", "Capa do evento"),
    category === null || city === null
      ? missing(
          "categoryCity",
          category !== null
            ? "Cidade do evento"
            : city !== null
              ? "Categoria do evento"
              : "Categoria e cidade",
          "Escolher",
          { kind: "section", section: category === null ? "nome" : "local" },
          category === null ? "Falta a categoria" : "Falta a cidade",
        )
      : done("categoryCity", "Categoria e cidade"),
    event.ticketTypes.length === 0
      ? missing(
          "ticketType",
          "Um tipo de ingresso",
          "Criar",
          { kind: "newTicketType" },
          "Falta um ingresso",
        )
      : done("ticketType", "Um tipo de ingresso"),
    Date.parse(event.startsAt) <= now.getTime()
      ? missing(
          "futureDate",
          "Uma data no futuro",
          "Trocar",
          { kind: "section", section: "data" },
          "A data já passou",
        )
      : done("futureDate", "Uma data no futuro"),
    seatsInTypes(event.ticketTypes) > event.capacity
      ? missing(
          "capacity",
          "Os tipos passam da lotação",
          "Rever",
          { kind: "ticketTypes" },
          "Passa da lotação",
        )
      : done("capacity", "Tipos dentro da lotação"),
  ];
}

/** What still keeps the event from being published: the waiting and the missing items. */
export function pendingRequirements(requirements: readonly Requirement[]): Requirement[] {
  return requirements.filter((requirement) => requirement.state !== "done");
}

export interface PublicationSummary {
  /** The arch: 4 of 6. */
  ready: number;
  total: number;
  /** "Pronto para publicar", "Falta 1 item", "Faltam 2 itens"; "Quase lá" when it is only to wait. */
  title: string;
  pending: Requirement[];
  /** What the phone's bar says and offers: the first item that is solved here, or the first one. */
  next: Requirement | null;
}

export function publicationSummary(requirements: readonly Requirement[]): PublicationSummary {
  const pending = pendingRequirements(requirements);
  let title = "Pronto para publicar";
  if (pending.length > 0) {
    title = pending.every((requirement) => requirement.state === "waiting")
      ? "Quase lá"
      : pending.length === 1
        ? "Falta 1 item"
        : `Faltam ${pending.length} itens`;
  }
  return {
    ready: requirements.length - pending.length,
    total: requirements.length,
    title,
    pending,
    next: pending.find((requirement) => requirement.action !== null) ?? pending[0] ?? null,
  };
}
