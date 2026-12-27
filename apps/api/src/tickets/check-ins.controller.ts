import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { CheckInsService } from "./check-ins.service";
import {
  type CheckInResultView,
  type EntryTicketView,
  type EventEntryView,
} from "./check-ins.types";

const uuid = new ParseUUIDPipe({ version: "4" });

/** The producer at the door of an event (SPEC-009 §6). */
@Controller("events/:id")
export class CheckInsController {
  constructor(private readonly checkIns: CheckInsService) {}

  @Get("entry")
  entry(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", uuid) eventId: string,
  ): Promise<EventEntryView> {
    return this.checkIns.entry(principal, eventId);
  }

  @Get("entry/tickets/:code")
  findTicket(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", uuid) eventId: string,
    @Param("code") code: string,
  ): Promise<EntryTicketView> {
    return this.checkIns.findTicket(principal, eventId, code);
  }

  @Post("check-ins")
  @HttpCode(HttpStatus.OK)
  checkIn(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", uuid) eventId: string,
    @Body() body: unknown,
  ): Promise<CheckInResultView> {
    return this.checkIns.checkIn(principal, eventId, body);
  }
}
