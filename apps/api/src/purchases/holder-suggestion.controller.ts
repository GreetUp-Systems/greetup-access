import { Controller, Get } from "@nestjs/common";

import { type AuthenticatedPrincipal } from "../auth/auth.types";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { type HolderSuggestionView } from "../holders/holders.types";
import { PurchasesService } from "./purchases.service";

@Controller("me/holder-suggestion")
export class HolderSuggestionController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Get()
  get(@CurrentUser() principal: AuthenticatedPrincipal): Promise<HolderSuggestionView> {
    return this.purchasesService.holderSuggestion(principal);
  }
}
