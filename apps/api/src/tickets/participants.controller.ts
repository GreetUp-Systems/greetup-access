import {
  Body,
  Controller,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
} from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { ParticipantsService } from "./participants.service";
import { type ParticipantsView } from "./participants.types";

const uuid = new ParseUUIDPipe({ version: "4" });

/**
 * Who goes to an event, for its producer (SPEC-012 §5). The search is a POST so that the name or the
 * e-mail someone types never becomes part of an address, which hosts write to their logs (P6).
 */
@Controller("events/:id/participants")
export class ParticipantsController {
  constructor(private readonly participants: ParticipantsService) {}

  @Post("search")
  @HttpCode(HttpStatus.OK)
  search(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", uuid) eventId: string,
    @Body() body: unknown,
  ): Promise<ParticipantsView> {
    return this.participants.search(principal, eventId, body);
  }

  @Post("export")
  @HttpCode(HttpStatus.OK)
  @Header("Cache-Control", "no-store")
  async export(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", uuid) eventId: string,
    @Body() body: unknown,
  ): Promise<StreamableFile> {
    const { filename, csv } = await this.participants.export(principal, eventId, body);
    return new StreamableFile(Buffer.from(csv, "utf8"), {
      type: "text/csv; charset=utf-8",
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
