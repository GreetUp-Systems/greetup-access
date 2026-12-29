import { Controller, Get, Query } from "@nestjs/common";

import { Public } from "../auth/decorators/public.decorator";
import { EventListingService } from "./event-listing.service";
import {
  type CityWithEventsView,
  type EventListingView,
  type HomeView,
  type ListingFacetsView,
  type SellingTermsView,
} from "./event-listing.types";
import { SellingTermsService } from "./selling-terms.service";

/** Before PublicEventsController in the module: "facets" is not a slug (event-slug.ts reserves it). */
@Public()
@Controller("public")
export class PublicListingController {
  constructor(
    private readonly listing: EventListingService,
    private readonly selling: SellingTermsService,
  ) {}

  @Get("events")
  list(@Query() query: unknown): Promise<EventListingView> {
    return this.listing.list(query);
  }

  @Get("events/facets")
  facets(@Query() query: unknown): Promise<ListingFacetsView> {
    return this.listing.facets(query);
  }

  @Get("cities")
  cities(@Query() query: unknown): Promise<CityWithEventsView[]> {
    return this.listing.cities(query);
  }

  @Get("cities/nearest")
  nearestCity(@Query() query: unknown): Promise<{ city: CityWithEventsView | null }> {
    return this.listing.nearestCity(query);
  }

  @Get("home")
  home(@Query() query: unknown): Promise<HomeView> {
    return this.listing.home(query);
  }

  /** The numbers the producers' page tells before anyone signs up (SPEC-016 S40). */
  @Get("selling-terms")
  sellingTerms(): Promise<SellingTermsView> {
    return this.selling.terms();
  }
}
