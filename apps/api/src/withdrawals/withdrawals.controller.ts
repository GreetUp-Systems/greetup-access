import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { WithdrawalsService } from "./withdrawals.service";
import { type AuthorizationView, type BalanceView, type WithdrawalView } from "./withdrawals.types";

@Controller("producers/me")
export class WithdrawalsController {
  constructor(private readonly service: WithdrawalsService) {}

  @Get("balance")
  balance(@CurrentUser() principal: AuthenticatedPrincipal): Promise<BalanceView> {
    return this.service.balance(principal);
  }

  @Put("pix-account")
  savePixAccount(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() body: unknown,
  ): Promise<{ pixDocument: string }> {
    return this.service.savePixAccount(principal, body);
  }

  @Get("withdrawals")
  list(@CurrentUser() principal: AuthenticatedPrincipal): Promise<WithdrawalView[]> {
    return this.service.list(principal);
  }

  @Post("withdrawals")
  quote(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Body() body: unknown,
  ): Promise<WithdrawalView> {
    return this.service.quote(principal, body);
  }

  @Get("withdrawals/:id")
  read(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<WithdrawalView> {
    return this.service.read(principal, id);
  }

  @Post("withdrawals/:id/authorize")
  @HttpCode(HttpStatus.OK)
  authorize(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<AuthorizationView> {
    return this.service.authorize(principal, id);
  }

  /** The browser's signature of the prepared hash (D-28). */
  @Post("withdrawals/:id/signature")
  @HttpCode(HttpStatus.OK)
  submitSignature(
    @CurrentUser() principal: AuthenticatedPrincipal,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ): Promise<WithdrawalView> {
    return this.service.submitSignature(principal, id, body);
  }
}
