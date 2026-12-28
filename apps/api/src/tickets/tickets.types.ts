import { type CityView } from "../cities/cities.types";

export interface TicketsConfig {
  qrSecret: string;
  stellarNetwork: "testnet";
  ticketContractId: string;
}

export const TICKETS_CONFIG = Symbol("TICKETS_CONFIG");

export interface TicketOnchainView {
  contractId: string;
  tokenId: number;
  transactionHash: string | null;
  explorerUrl: string | null;
}

export interface TicketView {
  id: string;
  /** `used` once it entered the event (SPEC-009 §9). */
  status: "pending_mint" | "issued" | "used";
  /** Readable code, AX- plus the token id (SPEC-008 v1.3); null until issued. */
  code: string | null;
  event: {
    id: string;
    slug: string;
    name: string;
    status: "draft" | "published" | "cancelled";
    startsAt: string;
    endsAt: string | null;
    venueName: string | null;
    address: string | null;
    coverUrl: string | null;
    city: CityView | null;
    /** A change of holder also informs the CPF (SPEC-019 T2). */
    requiresHolderDocument: boolean;
  };
  ticketType: { id: string; name: string };
  /** When it entered; null until then. */
  checkedInAt: string | null;
  /** Who uses it (SPEC-019); null for a ticket sold before the holders existed. */
  holderName: string | null;
  purchaseId: string;
  issuedAt: string | null;
  onchain: TicketOnchainView | null;
}

export interface TicketDetailView extends TicketView {
  /** Null while it is issued and after it was used: a used ticket has nothing left to show. */
  qrToken: string | null;
}

export interface TicketListView {
  tickets: TicketView[];
}
