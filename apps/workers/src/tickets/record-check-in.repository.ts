import { PrismaService } from "@access/database";
import { Injectable } from "@nestjs/common";

export interface CheckInToRecord {
  tokenId: number | null;
  chainRecordedAt: Date | null;
}

/** Runs on the access_worker role, which can only fill in the chain columns of an entry. */
@Injectable()
export class RecordCheckInRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(ticketId: string): Promise<CheckInToRecord | null> {
    const checkIn = await this.prisma.ticketCheckIn.findUnique({
      where: { ticketId },
      select: { chainRecordedAt: true, ticket: { select: { tokenId: true } } },
    });
    return checkIn === null
      ? null
      : { tokenId: checkIn.ticket.tokenId, chainRecordedAt: checkIn.chainRecordedAt };
  }

  async markRecorded(ticketId: string, transactionHash: string | null): Promise<void> {
    await this.prisma.ticketCheckIn.updateMany({
      where: { ticketId, chainRecordedAt: null },
      data: { chainTxHash: transactionHash, chainRecordedAt: new Date() },
    });
  }
}
