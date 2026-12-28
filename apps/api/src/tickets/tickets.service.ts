import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { toCityView } from "../cities/cities.types";
import { COVER_STORAGE, type CoverStorage } from "../common/storage/cover-storage.types";
import { HolderDocumentRepeatedError } from "../holders/holder-records";
import { parseHolder } from "../holders/holders.schemas";
import { holderName } from "../holders/holders.types";
import { UsersRepository } from "../users/users.repository";
import { ticketCode } from "./ticket-code";
import { TicketQrService } from "./ticket-qr.service";
import {
  HolderChangeRefusedError,
  type OwnedTicketRecord,
  TicketsRepository,
} from "./tickets.repository";
import {
  TICKETS_CONFIG,
  type TicketDetailView,
  type TicketListView,
  type TicketsConfig,
  type TicketView,
} from "./tickets.types";

@Injectable()
export class TicketsService {
  constructor(
    private readonly users: UsersRepository,
    private readonly tickets: TicketsRepository,
    private readonly qr: TicketQrService,
    @Inject(TICKETS_CONFIG) private readonly config: TicketsConfig,
    @Inject(COVER_STORAGE) private readonly coverStorage: CoverStorage | null,
  ) {}

  async list(principal: AuthenticatedPrincipal): Promise<TicketListView> {
    const userId = await this.requireUserId(principal);
    const tickets = await this.tickets.listOwned(userId);
    return { tickets: tickets.map((ticket) => this.toView(ticket)) };
  }

  async get(principal: AuthenticatedPrincipal, ticketId: string): Promise<TicketDetailView> {
    const userId = await this.requireUserId(principal);
    // RLS hides another user's ticket, so it is indistinguishable from a missing one.
    const ticket = await this.tickets.findOwned(userId, ticketId);
    if (ticket === null) {
      throw this.ticketNotFound();
    }
    return this.toDetailView(ticket);
  }

  /** Free and unlimited until the entry; the previous QR Code stops working (SPEC-019 T8). */
  async changeHolder(
    principal: AuthenticatedPrincipal,
    ticketId: string,
    body: unknown,
  ): Promise<TicketDetailView> {
    const userId = await this.requireUserId(principal);
    try {
      const ticket = await this.tickets.changeHolder(userId, ticketId, ({ event }) => {
        const read = parseHolder(body, event.requiresHolderDocument);
        if ("wrong" in read) {
          throw new BadRequestException({
            code: "invalid_holder",
            message: "The holder is invalid.",
            fields: read.wrong,
          });
        }
        return read.holder;
      });
      if (ticket === null) {
        throw this.ticketNotFound();
      }
      return this.toDetailView(ticket);
    } catch (error) {
      if (error instanceof HolderDocumentRepeatedError) {
        throw new ConflictException({
          code: "holder_document_repeated",
          message: "The CPF is already in another ticket of this event.",
        });
      }
      if (error instanceof HolderChangeRefusedError) {
        throw error.reason === "already_used"
          ? new ConflictException({
              code: "ticket_already_used",
              message: "The ticket already entered the event.",
            })
          : new ConflictException({
              code: "ticket_without_holder",
              message: "The ticket was sold without a holder.",
            });
      }
      throw error;
    }
  }

  private ticketNotFound(): NotFoundException {
    return new NotFoundException({
      code: "ticket_not_found",
      message: "The ticket does not exist.",
    });
  }

  private toDetailView(ticket: OwnedTicketRecord): TicketDetailView {
    return {
      ...this.toView(ticket),
      qrToken:
        ticket.status === "ISSUED" && ticket.checkIn === null
          ? this.qr.sign(ticket.id, ticket.ownerUserId, ticket.holders[0]?.id ?? null)
          : null,
    };
  }

  private toView(ticket: OwnedTicketRecord): TicketView {
    const issued = ticket.status === "ISSUED" && ticket.tokenId !== null;
    return {
      id: ticket.id,
      status: ticket.checkIn !== null ? "used" : issued ? "issued" : "pending_mint",
      code: issued ? ticketCode(ticket.tokenId!) : null,
      event: {
        id: ticket.event.id,
        slug: ticket.event.slug,
        name: ticket.event.name,
        status: ticket.event.status.toLowerCase() as TicketView["event"]["status"],
        startsAt: ticket.event.startsAt.toISOString(),
        endsAt: ticket.event.endsAt?.toISOString() ?? null,
        venueName: ticket.event.venueName,
        address: ticket.event.address,
        coverUrl:
          ticket.event.coverKey === null || this.coverStorage === null
            ? null
            : this.coverStorage.publicUrl(ticket.event.coverKey),
        city: toCityView(ticket.event.city),
        requiresHolderDocument: ticket.event.requiresHolderDocument,
      },
      ticketType: { id: ticket.ticketType.id, name: ticket.ticketType.name },
      checkedInAt: ticket.checkIn?.checkedInAt.toISOString() ?? null,
      holderName: ticket.holders[0] === undefined ? null : holderName(ticket.holders[0]),
      purchaseId: ticket.purchaseId,
      issuedAt: ticket.issuedAt?.toISOString() ?? null,
      onchain: issued
        ? {
            contractId: this.config.ticketContractId,
            tokenId: ticket.tokenId!,
            transactionHash: ticket.mintTxHash,
            explorerUrl:
              ticket.mintTxHash === null
                ? null
                : `https://stellar.expert/explorer/${this.config.stellarNetwork}/tx/${ticket.mintTxHash}`,
          }
        : null,
    };
  }

  private async requireUserId(principal: AuthenticatedPrincipal): Promise<string> {
    const user = await this.users.findByPrivyUserId(principal.privyUserId);
    if (user === null || user.wallet === null) {
      throw new NotFoundException({
        code: "account_not_bootstrapped",
        message: "The authenticated account has not been bootstrapped.",
      });
    }
    return user.id;
  }
}
