import "reflect-metadata";

import { randomUUID } from "node:crypto";

import { type ApiConfig } from "@access/config";
import { type Prisma, PrismaClient } from "@access/database";
import { type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { AppModule } from "../src/app.module";
import { configureApplication } from "../src/app.setup";
import { BLINDPAY_PAYOUT_GATEWAY } from "../src/common/blindpay/blindpay-payout.types";
import { COVER_STORAGE } from "../src/common/storage/cover-storage.types";
import { EventListingService } from "../src/events/event-listing.service";
import { salesDate } from "../src/producers/producer-sales.types";
import { FakeCoverStorage } from "./fake-cover-storage";
import { stellarTestConfig } from "./test-stellar-config";
import { ticketsTestConfig } from "./test-tickets-config";

const ownerDatabaseUrl = "postgresql://test:test@localhost:5433/access_test";
const runtimeDatabaseUrl = "postgresql://access_runtime:test_runtime@localhost:5433/access_test";

const config: ApiConfig = {
  appEnv: "test",
  apiPort: 0,
  databaseUrl: runtimeDatabaseUrl,
  databaseDirectUrl: ownerDatabaseUrl,
  redisUrl: "redis://localhost:6380",
  healthCheckTimeoutMs: 250,
  privyAppId: "test-app-id",
  privyAppSecret: "test-app-secret",
  privyJwtVerificationKey: "test-verification-key",
  privyApiTimeoutMs: 500,
  databaseBlindPayWebhookUrl:
    "postgresql://access_blindpay_webhook_login:test_webhook@localhost:5433/access_test",
  blindPayApiKey: "blindpay-test-key",
  blindPayInstanceId: "in_test",
  blindPayBaseUrl: "https://api.blindpay.com/v1",
  blindPayWebhookSecret: `whsec_${Buffer.from("test").toString("base64")}`,
  blindPayApiTimeoutMs: 500,
  blindPayAllowedRedirectOrigins: ["http://localhost:3000"],
  blindPayPartnerFeeId: undefined,
  ticketMinPriceCents: 6_000,
  purchaseMaxTotalCents: 4_000_000,
  corsOrigins: [],
  ...stellarTestConfig,
  ...ticketsTestConfig,
};

// Wednesday, 7 October 2026, noon in Brasília. The service takes the instant; the routes use the clock.
const now = new Date("2026-10-07T15:00:00Z");
const saoPaulo = 3550308;
const rio = 3304557;
const recife = 2611606;
const campinas = 3509502;

interface Seed {
  name: string;
  city: number;
  /** In Brasília, "2026-10-09T21:00". */
  startsAt: string;
  category: Prisma.EventCreateManyInput["category"];
  prices: number[];
  cover?: boolean;
  quantity?: number;
  venue?: string;
  status?: "PUBLISHED" | "DRAFT" | "CANCELLED";
  publishedDaysAgo?: number;
  producer?: "casa" | "parque";
}

describe("public listing integration (SPEC-016 16B)", () => {
  let app: INestApplication;
  let ownerPrisma: PrismaClient;
  let listing: EventListingService;
  let producers: { casa: string; parque: string };
  let buyerId: string;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule.forRoot(config)] })
      .overrideProvider(COVER_STORAGE)
      .useValue(new FakeCoverStorage())
      .overrideProvider(BLINDPAY_PAYOUT_GATEWAY)
      .useValue({ getPayoutRate: () => Promise.resolve({ commercialQuotation: 568 }) })
      .compile();
    app = module.createNestApplication();
    configureApplication(app);
    await app.init();
    ownerPrisma = new PrismaClient({ datasources: { db: { url: ownerDatabaseUrl } } });
    listing = app.get(EventListingService);
  });

  async function cleanDatabase(): Promise<void> {
    await ownerPrisma.purchase.deleteMany();
    await ownerPrisma.ticketType.deleteMany();
    await ownerPrisma.event.deleteMany();
    await ownerPrisma.producerProfile.deleteMany();
    await ownerPrisma.user.deleteMany();
  }

  afterAll(async () => {
    await cleanDatabase();
    await app.close();
    await ownerPrisma.$disconnect();
  });

  beforeEach(async () => {
    await cleanDatabase();
    const user = (name: string) =>
      ownerPrisma.user.create({
        data: { privyUserId: `did:privy:${name}`, email: `${name}@example.com` },
      });
    const producer = async (name: string, displayName: string) =>
      (
        await ownerPrisma.producerProfile.create({
          data: { userId: (await user(name)).id, displayName },
        })
      ).id;
    producers = {
      casa: await producer("casa", "Casa Fluida"),
      parque: await producer("parque", "Parque da Cidade"),
    };
    buyerId = (await user("secret-buyer")).id;
  });

  async function event(seed: Seed) {
    const producerId = producers[seed.producer ?? "casa"];
    const status = seed.status ?? "PUBLISHED";
    const slug = seed.name
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    return ownerPrisma.event.create({
      data: {
        producerId,
        slug,
        name: seed.name,
        venueName: seed.venue ?? "Espaço Central",
        cityCode: seed.city,
        startsAt: new Date(`${seed.startsAt}:00-03:00`),
        capacity: 1_000,
        category: seed.category ?? null,
        coverKey: seed.cover === false ? null : `covers/${slug}.jpg`,
        status,
        publishedAt:
          status === "DRAFT"
            ? null
            : new Date(now.getTime() - (seed.publishedDaysAgo ?? 30) * 86_400_000),
        ticketTypes: {
          create: seed.prices.map((priceCents, index) => ({
            name: `Tipo ${index + 1}`,
            priceCents,
            quantity: seed.quantity ?? 100,
          })),
        },
      },
      include: { ticketTypes: { orderBy: { priceCents: "asc" } } },
    });
  }

  async function sell(
    sold: Awaited<ReturnType<typeof event>>,
    quantity: number,
    daysAgo: number | null,
    type = 0,
  ): Promise<void> {
    const ticketType = sold.ticketTypes[type]!;
    const subtotalCents = quantity * ticketType.priceCents;
    await ownerPrisma.purchase.create({
      data: {
        buyerUserId: buyerId,
        producerId: sold.producerId,
        eventId: sold.id,
        ticketTypeId: ticketType.id,
        quantity,
        unitPriceCents: ticketType.priceCents,
        subtotalCents,
        serviceFeeCents: 500,
        totalCents: subtotalCents + 500,
        idempotencyKey: randomUUID(),
        status: daysAgo === null ? "AWAITING_PAYMENT" : "TICKET_ISSUED",
        paymentConfirmedAt:
          daysAgo === null ? null : new Date(now.getTime() - daysAgo * 86_400_000),
      },
    });
  }

  /** Six events on the site, and four that must never show. */
  async function seedSite(): Promise<void> {
    const samba: Seed = {
      name: "Noite de Samba",
      city: saoPaulo,
      startsAt: "2026-10-07T22:00",
      category: "SHOWS",
      prices: [8_000],
      publishedDaysAgo: 3,
    };
    await event(samba);
    const race = await event({
      name: "Corrida do Parque",
      city: campinas,
      startsAt: "2026-10-08T07:00",
      category: "SPORTS",
      prices: [15_000],
      publishedDaysAgo: 1,
    });
    const festival = await event({
      name: "Festival de Inverno",
      city: saoPaulo,
      startsAt: "2026-10-09T21:00",
      category: "FESTIVALS",
      prices: [12_000, 26_400],
      venue: "Galpão São José",
    });
    await event({
      name: "Feira Criativa",
      city: rio,
      startsAt: "2026-10-10T10:00",
      category: "FOOD",
      prices: [10_000],
      cover: false,
      producer: "parque",
      publishedDaysAgo: 13,
    });
    const soldOut = await event({
      name: "Show Lotado",
      city: saoPaulo,
      startsAt: "2026-10-11T20:00",
      category: "SHOWS",
      prices: [15_000],
      quantity: 2,
    });
    const play = await event({
      name: "Peça Única",
      city: recife,
      startsAt: "2026-10-31T19:00",
      category: "THEATER",
      prices: [25_000],
      producer: "parque",
    });
    await event({ ...samba, name: "Samba de Ontem", startsAt: "2026-10-06T22:00" });
    await event({ ...samba, name: "Samba Começado", startsAt: "2026-10-07T11:00" });
    await event({ ...samba, name: "Samba Rascunho", status: "DRAFT" });
    await event({ ...samba, name: "Samba Cancelado", status: "CANCELLED" });

    await sell(festival, 5, 2);
    await sell(soldOut, 2, 1);
    // Out of the last 7 days, and not paid yet: neither makes an event popular.
    await sell(play, 9, 8);
    await sell(race, 3, null);
  }

  const names = async (query: Record<string, string>) =>
    (await listing.list(query, now)).items.map((item) => item.name);

  it("lists only published events still to come, by date, with nothing about who bought", async () => {
    await seedSite();

    const page = await listing.list({}, now);
    expect(page.items.map((item) => item.name)).toEqual([
      "Noite de Samba",
      "Corrida do Parque",
      "Festival de Inverno",
      "Feira Criativa",
      "Show Lotado",
      "Peça Única",
    ]);
    expect(page).toMatchObject({ total: 6, nextCursor: null });
    // The whole card: no id, no count of sales, no buyer.
    expect(page.items[2]).toEqual({
      slug: "festival-de-inverno",
      name: "Festival de Inverno",
      coverUrl: "https://covers.test/covers/festival-de-inverno.jpg",
      category: "festivals",
      startsAt: "2026-10-10T00:00:00.000Z",
      venueName: "Galpão São José",
      city: { code: saoPaulo, name: "São Paulo", uf: "SP" },
      minPriceCents: 12_000,
      soldOut: false,
      producerName: "Casa Fluida",
    });
    expect(page.items[4]).toMatchObject({ soldOut: true, minPriceCents: null });
  });

  it("takes the lowest price among the types still on sale", async () => {
    const partly = await event({
      name: "Quase Lotado",
      city: rio,
      startsAt: "2026-10-20T20:00",
      category: "SHOWS",
      prices: [9_000, 21_000],
      quantity: 4,
    });
    await sell(partly, 4, null);
    expect((await listing.list({}, now)).items[0]).toMatchObject({
      soldOut: false,
      minPriceCents: 21_000,
    });
  });

  it("searches the event, the place, the city and the producer, without accents or case", async () => {
    await seedSite();

    expect(await names({ q: "peca UNICA" })).toEqual(["Peça Única"]);
    expect(await names({ q: "galpao sao jose" })).toEqual(["Festival de Inverno"]);
    expect(await names({ q: "sao paulo" })).toEqual([
      "Noite de Samba",
      "Festival de Inverno",
      "Show Lotado",
    ]);
    expect(await names({ q: "Parque da Cidade" })).toEqual(["Feira Criativa", "Peça Única"]);
    // What the person types is text, never a pattern.
    for (const q of ["%", "_", "\\", "' OR 1=1 --"]) {
      expect(await names({ q })).toEqual([]);
    }
  });

  it("filters by date, city, category and price, alone and together", async () => {
    await seedSite();

    expect(await names({ when: "today" })).toEqual(["Noite de Samba"]);
    expect(await names({ when: "tomorrow" })).toEqual(["Corrida do Parque"]);
    expect(await names({ when: "weekend" })).toEqual([
      "Festival de Inverno",
      "Feira Criativa",
      "Show Lotado",
    ]);
    expect(await names({ when: "week" })).toHaveLength(5);
    expect(await names({ when: "month" })).toHaveLength(6);
    expect(await names({ when: "range", from: "2026-10-10", to: "2026-10-11" })).toEqual([
      "Feira Criativa",
      "Show Lotado",
    ]);
    expect(await names({ city: String(rio) })).toEqual(["Feira Criativa"]);
    expect(await names({ category: "shows" })).toEqual(["Noite de Samba", "Show Lotado"]);
    // R$ 100 is still "Até R$ 100"; a sold out event has no price on sale.
    expect(await names({ price: "lt100" })).toEqual(["Noite de Samba", "Feira Criativa"]);
    expect(await names({ price: "100to200" })).toEqual([
      "Corrida do Parque",
      "Festival de Inverno",
    ]);
    expect(await names({ price: "gt200" })).toEqual(["Peça Única"]);
    expect(await names({ city: String(saoPaulo), when: "weekend", price: "100to200" })).toEqual([
      "Festival de Inverno",
    ]);
  });

  it("orders by the tickets of the last 7 days, and pages without repeating or losing any", async () => {
    await seedSite();
    const popular = [
      "Festival de Inverno",
      "Show Lotado",
      "Noite de Samba",
      "Corrida do Parque",
      "Feira Criativa",
      "Peça Única",
    ];
    expect(await names({ sort: "popular" })).toEqual(popular);

    for (const sort of ["date", "popular"]) {
      const whole = await names({ sort });
      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const page = await listing.list({ sort, limit: "2", ...(cursor ? { cursor } : {}) }, now);
        expect(page.total).toBe(6);
        expect(page.items.length).toBeLessThanOrEqual(2);
        seen.push(...page.items.map((item) => item.name));
        cursor = page.nextCursor;
      } while (cursor !== null);
      expect(seen).toEqual(whole);
    }
  });

  it("counts each option as the list with it would, without the option's own filter", async () => {
    await seedSite();

    for (const filters of [
      {},
      { city: String(saoPaulo) },
      { city: String(saoPaulo), when: "weekend", category: "shows", price: "lt100" },
      { q: "casa fluida", when: "week" },
    ] as Array<Record<string, string>>) {
      const total = async (changes: Record<string, string | undefined>) => {
        const query = Object.fromEntries(
          Object.entries({ ...filters, ...changes }).filter(([, value]) => value !== undefined),
        );
        return (await listing.list(query, now)).total;
      };
      const facets = await listing.facets(filters, now);

      expect(facets.total).toBe(await total({}));
      for (const [when, count] of Object.entries(facets.when)) {
        expect([when, count]).toEqual([when, await total({ when })]);
      }
      expect(facets.prices.map((price) => price.band)).toEqual(["lt100", "100to200", "gt200"]);
      for (const { band, count } of facets.prices) {
        expect([band, count]).toEqual([band, await total({ price: band })]);
      }
      let inCategories = 0;
      for (const { category, count } of facets.categories) {
        expect(count).toBeGreaterThan(0);
        expect([category, count]).toEqual([category, await total({ category })]);
        inCategories += count;
      }
      expect(inCategories).toBe(await total({ category: undefined }));
    }
  });

  it("lists the cities with events, by how many or by name, with the other filters", async () => {
    await seedSite();

    const all = await listing.cities({}, now);
    expect(all).toEqual([
      { code: saoPaulo, name: "São Paulo", uf: "SP", count: 3 },
      { code: campinas, name: "Campinas", uf: "SP", count: 1 },
      { code: recife, name: "Recife", uf: "PE", count: 1 },
      { code: rio, name: "Rio de Janeiro", uf: "RJ", count: 1 },
    ]);
    expect((await listing.cities({ query: "RÉ" }, now)).map((city) => city.name)).toEqual([
      "Recife",
    ]);
    expect(await listing.cities({ category: "shows" }, now)).toEqual([
      { code: saoPaulo, name: "São Paulo", uf: "SP", count: 2 },
    ]);
    expect(await listing.cities({ query: "manaus" }, now)).toEqual([]);
  });

  it("finds the nearest city with events by the seat of each one", async () => {
    await expect(listing.nearestCity({ lat: "-23.55", lng: "-46.63" }, now)).resolves.toEqual({
      city: null,
    });
    await seedSite();
    const nearest = async (lat: string, lng: string) =>
      (await listing.nearestCity({ lat, lng }, now)).city?.name;
    // Praça da Sé; Jundiaí, closer to Campinas; Niterói; João Pessoa.
    expect(await nearest("-23.55", "-46.63")).toBe("São Paulo");
    expect(await nearest("-23.1", "-46.95")).toBe("Campinas");
    expect(await nearest("-22.88", "-43.10")).toBe("Rio de Janeiro");
    expect(await nearest("-7.12", "-34.86")).toBe("Recife");
  });

  it("builds the Início, for the country and for a city", async () => {
    await seedSite();

    const home = await listing.home({}, now);
    // The best sold with a cover, then the next ones; Feira Criativa has none.
    expect(home.featured.map((item) => item.name)).toEqual([
      "Festival de Inverno",
      "Show Lotado",
      "Noite de Samba",
      "Corrida do Parque",
      "Peça Única",
    ]);
    expect(home.upcoming).toHaveLength(6);
    expect(home.recent.map((item) => item.name)).toEqual([
      "Corrida do Parque",
      "Noite de Samba",
      "Feira Criativa",
    ]);
    expect(home.cities[0]).toEqual({
      code: saoPaulo,
      name: "São Paulo",
      uf: "SP",
      count: 3,
      coverUrl: "https://covers.test/covers/festival-de-inverno.jpg",
    });
    expect(home.cities.find((city) => city.code === rio)).toMatchObject({ coverUrl: null });

    const inRio = await listing.home({ city: String(rio) }, now);
    expect(inRio.featured).toEqual([]);
    expect(inRio.upcoming.map((item) => item.name)).toEqual(["Feira Criativa"]);
    // The cities are how to go somewhere else: they stay the whole country's.
    expect(inRio.cities).toHaveLength(4);
  });

  it("answers without a session, and refuses what it does not know", async () => {
    const server = app.getHttpServer();
    const tomorrow = salesDate(new Date(Date.now() + 86_400_000));
    await event({
      name: "Aberto a Todos",
      city: rio,
      startsAt: `${tomorrow}T20:00`,
      category: "SHOWS",
      prices: [9_000],
    });

    const list = await request(server).get("/api/public/events?category=shows").expect(200);
    expect(list.body.items).toHaveLength(1);
    const facets = await request(server).get("/api/public/events/facets").expect(200);
    expect(facets.body).toMatchObject({ total: 1, when: { today: 0, tomorrow: 1 } });
    await request(server).get("/api/public/cities").expect(200);
    await request(server).get("/api/public/cities/nearest?lat=-22.9&lng=-43.2").expect(200);
    await request(server).get("/api/public/home").expect(200);
    await request(server).get("/api/public/events/aberto-a-todos").expect(200);

    for (const path of [
      "events?category=unknown",
      "events?when=range",
      "events?when=range&from=2026-10-11&to=2026-10-10",
      "events?when=range&from=2026-02-30&to=2026-03-01",
      "events?from=2026-10-10",
      "events?city=abc",
      "events?limit=25",
      "events?limit=0",
      "events?cursor=abc",
      "events?q=%20",
      "events?status=draft",
      "events?q=a&q=b",
      "events/facets?sort=date",
      "cities?city=3550308",
      "home?city=1",
      // More than two decimals would say where the person is.
      "cities/nearest?lat=-23.5505&lng=-46.6333",
      "cities/nearest?lat=-23.55",
      "cities/nearest?lat=-91&lng=0",
    ]) {
      const refused = await request(server).get(`/api/public/${path}`);
      expect([path, refused.status, refused.body.code]).toEqual([
        path,
        400,
        "invalid_listing_query",
      ]);
    }
  });

  it("tells anyone the numbers of selling (S40)", async () => {
    const { body } = await request(app.getHttpServer())
      .get("/api/public/selling-terms")
      .expect(200);
    expect(body).toEqual({
      ticketMinPriceCents: config.ticketMinPriceCents,
      withdrawalMinDollarCents: 1_000,
      monthlyLimitCents: 5_680_000,
    });
  });
});
