import { type ApiConfig } from "@access/config";
import { DynamicModule, Module } from "@nestjs/common";

import { CitiesModule } from "../cities/cities.module";
import { UsersModule } from "../users/users.module";
import { EventListingRepository } from "./event-listing.repository";
import { EventListingService } from "./event-listing.service";
import { EventsController } from "./events.controller";
import { EventsRepository } from "./events.repository";
import { EventsService } from "./events.service";
import { TICKET_PRICING, type TicketPricing } from "./events.types";
import { PublicEventsController } from "./public-events.controller";
import { PublicListingController } from "./public-listing.controller";

@Module({})
export class EventsModule {
  static forRoot(config: ApiConfig): DynamicModule {
    return {
      module: EventsModule,
      imports: [UsersModule, CitiesModule],
      controllers: [EventsController, PublicListingController, PublicEventsController],
      providers: [
        EventsRepository,
        EventsService,
        EventListingRepository,
        EventListingService,
        {
          provide: TICKET_PRICING,
          useValue: { minPriceCents: config.ticketMinPriceCents } satisfies TicketPricing,
        },
      ],
    };
  }
}
