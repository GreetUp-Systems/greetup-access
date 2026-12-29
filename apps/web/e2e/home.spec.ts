import { expect, type Locator, type Page, test } from "@playwright/test";

// The Início and the Explorar (SPEC-016 16C) with the simulated API (e2e/mock-api.mjs): 13 events in
// 6 cities, one of them sold out. Today there is Riso Solto (Belo Horizonte); tomorrow, Cine ao Ar
// Livre (Porto Alegre) and Subsolo (São Paulo).
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

const seen = (locator: Locator): Locator => locator.filter({ visible: true }).first();
const events = (page: Page): Locator => page.getByRole("list", { name: "Eventos", exact: true });
const card = (page: Page, name: string): Locator =>
  events(page).getByRole("link", { name: new RegExp(name) });
const names = (page: Page): Promise<string[]> =>
  events(page).getByRole("heading", { level: 3 }).allTextContents();
const date = (page: Page, name: string): Locator =>
  page.getByRole("radiogroup", { name: "Data" }).getByRole("radio", { name, exact: true });
const category = (page: Page, name: string): Locator =>
  page.getByRole("group", { name: "Categorias" }).getByRole("button", { name: new RegExp(name) });

async function openCity(page: Page): Promise<Locator> {
  await seen(page.getByRole("button", { name: /^Cidade: / })).click();
  return page.getByRole("dialog");
}
async function openSearch(page: Page): Promise<Locator> {
  await seen(page.getByRole("button", { name: /^Buscar/ })).click();
  const window = page.getByRole("dialog", { name: "Buscar" });
  await expect(window.getByRole("combobox")).toBeFocused();
  return window;
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("access-e2e-session", "anonymous"));
});

test.describe("Início", () => {
  test("arrives from the server with the highlights and the next events", async ({ browser }) => {
    // Without JavaScript: what a shared link and a search engine get.
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveTitle("Access · Ingressos para eventos");
    await expect(
      page.getByRole("heading", { level: 2, name: "Festival de Inverno" }),
    ).toBeVisible();
    expect(await names(page)).toHaveLength(8);
    await expect(card(page, "Riso Solto")).toHaveAttribute("href", "/e/riso-solto");
    await context.close();
  });

  test("filters right there by date and category, and takes the filters to the Explorar", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("13 eventos à venda").first()).toBeVisible();

    await date(page, "Amanhã").click();
    await expect.poll(() => names(page)).toEqual(["Cine ao Ar Livre", "Subsolo"]);
    await expect(page).toHaveURL(/\/\?when=tomorrow$/);
    // Only the categories of tomorrow are left, with how many each has.
    await expect(category(page, "Festas, 1 evento")).toBeVisible();
    await expect(category(page, "Shows")).toHaveCount(0);

    await category(page, "Festas").click();
    await expect.poll(() => names(page)).toEqual(["Subsolo"]);
    // A second touch takes it out.
    await category(page, "Festas").click();
    await expect.poll(() => names(page)).toEqual(["Cine ao Ar Livre", "Subsolo"]);

    await date(page, "Qualquer data").click();
    await category(page, "Shows").click();
    await expect.poll(() => names(page)).toEqual(["Samba no Pé", "Noite de Jazz", "Asfalto"]);
    await page.getByRole("link", { name: "Explorar eventos" }).first().click();
    await expect(page).toHaveURL(/\/explore\?category=shows$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Eventos em");
    expect(await names(page)).toHaveLength(3);
  });

  test("keeps the city on this browser, for the whole site", async ({ page }) => {
    await page.goto("/");
    const picker = await openCity(page);
    await expect(picker.getByRole("option", { name: /Todo o Brasil/ })).toContainText("13");
    await picker.getByRole("combobox").fill("recife");
    await picker.getByRole("option", { name: /Recife, PE/ }).click();

    await expect.poll(() => names(page)).toEqual(["Sunset Sessions", "Encontro de Makers"]);
    await expect(page.getByRole("heading", { level: 2, name: /Eventos em/ })).toContainText(
      "Recife, PE",
    );
    // The highlights are the city's too, and the address does not carry it.
    await expect(page.getByRole("heading", { level: 2, name: "Festival de Inverno" })).toHaveCount(
      0,
    );
    await expect(page).toHaveURL(/\/$/);

    // The server already draws the next page in the city.
    const html = await (await page.request.get("/")).text();
    expect(html).toContain("Encontro de Makers");
    expect(html).not.toContain("Riso Solto");
    await page.goto("/e/subsolo");
    if (!isPhone(page)) {
      await expect(page.getByRole("button", { name: "Cidade: Recife, PE" })).toBeVisible();
    }
  });

  test("finds the nearest city, without telling where the person is", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: -8.0631234, longitude: -34.8711234 });
    const asked = page.waitForRequest(/\/cities\/nearest/);
    await page.goto("/");
    await (await openCity(page)).getByRole("option", { name: "Usar minha localização" }).click();
    expect(new URL((await asked).url()).search).toBe("?lat=-8.06&lng=-34.87");
    await expect(page.getByRole("heading", { level: 2, name: /Eventos em/ })).toContainText(
      "Recife, PE",
    );
  });

  test("says so when the location is refused, and the list still works", async ({ page }) => {
    await page.goto("/");
    const picker = await openCity(page);
    await picker.getByRole("option", { name: "Usar minha localização" }).click();
    await expect(picker.getByRole("status")).toHaveText(
      "Não deu para usar sua localização. Escolha a cidade na lista.",
    );
    await picker.getByRole("option", { name: /Curitiba, PR/ }).click();
    await expect.poll(() => names(page)).toEqual(["Feira Criativa", "Oficina de Cerâmica"]);
  });

  test("goes through the highlights by dot, key and drag", async ({ page }) => {
    await page.goto("/");
    const deck = page.getByRole("group", { name: /Cartazes em destaque/ });
    const front = (name: string) =>
      expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
    await front("Festival de Inverno");

    await page.getByRole("button", { name: "Noite de Jazz", exact: true }).click();
    await front("Noite de Jazz");
    await deck.focus();
    await page.keyboard.press("ArrowLeft");
    await front("Samba no Pé");

    const box = (await deck.boundingBox())!;
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width * 0.8, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, y, { steps: 6 });
    await page.mouse.up();
    await front("Noite de Jazz");
    // A drag is not a click: the page is the same.
    await expect(page).toHaveURL(/\/$/);

    await deck.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/e\/noite-de-jazz$/);
  });

  test("chooses a city by its tile, and shows the latest events", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("region", { name: "Recém-anunciados" }).getByRole("link", { name: /Asfalto/ }),
    ).toHaveAttribute("href", "/e/asfalto");
    await page.getByRole("button", { name: "Rio de Janeiro, RJ, 3 eventos" }).click();
    await expect
      .poll(() => names(page))
      .toEqual(["Samba no Pé", "Noite de Jazz", "Corrida Noturna 10K"]);
    await expect(page.locator("#eventos")).toBeInViewport();
  });

  test("the way in for producers and the footer only lead to what exists", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Começar a vender" })).toHaveAttribute(
      "href",
      "/producer/start",
    );
    await expect(page.getByRole("link", { name: "Conhecer a plataforma" })).toHaveAttribute(
      "href",
      "/producers",
    );
    await expect(page.getByText("Como funciona")).toHaveCount(0);
    const footer = page.getByRole("contentinfo");
    await expect(footer.getByRole("link", { name: "Explorar eventos" })).toHaveAttribute(
      "href",
      "/explore",
    );
    await expect(footer.getByText("Termos de uso")).toHaveCount(0);
    await expect(page.getByRole("navigation", { name: "Navegação" })).toBeVisible({
      visible: isPhone(page),
    });
  });
});

test.describe("opening an event", () => {
  test("shows it at once, and the list is as it was on the way back", async ({ page }) => {
    await page.goto("/explore");
    await page.getByRole("button", { name: "Carregar mais eventos" }).click();
    const last = card(page, "Oficina de Cerâmica");
    await expect(last).toBeVisible();
    await expect(page.getByText("Mostrando 13 de 13 eventos")).toBeVisible();
    await card(page, "Encontro de Makers").scrollIntoViewIfNeeded();
    const scrolled = await page.evaluate(() => window.scrollY);
    expect(scrolled).toBeGreaterThan(0);

    // The page of the event takes its time: what the card knew is already there.
    let arrive = (): void => undefined;
    const held = new Promise<void>((resolve) => (arrive = resolve));
    await page.route(/\/e\/encontro-de-makers/, async (route) => {
      await held;
      await route.continue();
    });
    await card(page, "Encontro de Makers").click();
    const opening = page.locator("[aria-busy=true]", { hasText: "Abrindo Encontro de Makers" });
    await expect(opening).toBeVisible();
    await expect(opening.getByText("R$ 210,00").filter({ visible: true })).toBeVisible();
    arrive();
    await expect(page).toHaveURL(/\/e\/encontro-de-makers$/);
    await expect(page.getByRole("heading", { level: 1, name: "Encontro de Makers" })).toBeVisible();

    if (isPhone(page)) {
      await page.getByRole("button", { name: "Voltar" }).click();
    } else {
      await page.goBack();
    }
    await expect(page).toHaveURL(/\/explore$/);
    await expect(last).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrolled);
    await expect(card(page, "Encontro de Makers")).toBeFocused();
  });

  test("opens at the top, even a page that barely scrolls", async ({ page }) => {
    // The browser holds the scroll of the list at the end of a shorter page: a screen 17 px shorter
    // than the event's page is where that showed.
    await page.goto("/e/encontro-de-makers");
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const width = page.viewportSize()!.width;
    await page.setViewportSize({ width, height: height - 17 });
    await page.goto("/explore");
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await card(page, "Encontro de Makers").scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await card(page, "Encontro de Makers").click();
    await expect(page.getByRole("heading", { level: 1, name: "Encontro de Makers" })).toBeVisible();
    // The poster has landed: under the top bar on the phone, under the header on the desktop.
    await expect
      .poll(async () => (await page.locator('[data-slot="event-cover"] img').boundingBox())?.y)
      .toBe(isPhone(page) ? 56 : 104);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("a filter chosen before is still there on the way back", async ({ page }) => {
    await page.goto("/");
    await category(page, "Cursos").click();
    await expect.poll(() => names(page)).toEqual(["Encontro de Makers", "Oficina de Cerâmica"]);
    await card(page, "Oficina de Cerâmica").click();
    await expect(
      page.getByRole("heading", { level: 1, name: "Oficina de Cerâmica" }),
    ).toBeVisible();
    await page.goBack();
    await expect(category(page, "Cursos")).toHaveAttribute("aria-pressed", "true");
    expect(await names(page)).toEqual(["Encontro de Makers", "Oficina de Cerâmica"]);
  });

  test("a link of the event has the logo, not a way back to a list never seen", async ({
    page,
  }) => {
    await page.goto("/e/asfalto");
    await expect(page.getByRole("heading", { level: 1, name: "Asfalto" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Voltar" })).toHaveCount(0);
  });

  test("flies the poster from the card to the page, and only fades with less motion", async ({
    page,
  }) => {
    const flights = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((animation) =>
              (animation.effect as KeyframeEffect)
                .getKeyframes()
                .some((frame) => String(frame.transform).startsWith("translate(")),
            ).length,
      );
    await page.goto("/");
    await card(page, "Riso Solto").click();
    await expect.poll(flights).toBeGreaterThan(0);
    await expect(page.getByRole("heading", { level: 1, name: "Riso Solto" })).toBeVisible();
    await expect.poll(flights).toBe(0);
    await page.evaluate(() => window.history.back());
    await expect.poll(flights).toBeGreaterThan(0);

    // A swipe on an iPhone already moves the page: the browser says so in the event.
    await page.goto("/e/subsolo");
    await page.goto("/");
    await card(page, "Riso Solto").click();
    await expect(page.getByRole("heading", { level: 1, name: "Riso Solto" })).toBeVisible();
    await expect.poll(flights).toBe(0);
    await page.evaluate(() => {
      Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", { get: () => true });
      window.history.back();
    });
    await expect(card(page, "Riso Solto")).toBeVisible();
    expect(await flights()).toBe(0);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await card(page, "Riso Solto").click();
    await expect(page.getByRole("heading", { level: 1, name: "Riso Solto" })).toBeVisible();
    expect(await flights()).toBe(0);
  });
});

test.describe("Explorar", () => {
  test("the address has the whole search, and what is not valid is left out", async ({ page }) => {
    await page.goto("/explore?city=3550308&category=parties&when=ontem&sort=popular");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("São Paulo, SP");
    expect(await names(page)).toEqual(["Subsolo"]);
    await expect(category(page, "Festas")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "Ordenar por: Mais vendidos" })).toBeVisible();

    await category(page, "Festas").click();
    await expect
      .poll(() => names(page))
      .toEqual(["Festival de Inverno", "Subsolo", "O Último Ato", "Asfalto"]);
    await page.getByRole("button", { name: "Ordenar por: Mais vendidos" }).click();
    await expect(page).toHaveURL(/\/explore\?city=3550308$/);
    await expect
      .poll(() => names(page))
      .toEqual(["Subsolo", "Festival de Inverno", "O Último Ato", "Asfalto"]);
  });

  test("a link shows the same to everyone, whatever their city", async ({ page, context }) => {
    await context.addCookies([
      { name: "access_city", value: "2611606.PE.Recife", url: "http://localhost:3100" },
    ]);
    await page.goto("/explore?category=courses");
    expect(await names(page)).toEqual(["Encontro de Makers", "Oficina de Cerâmica"]);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/todo o Brasil/i);
  });

  test("the Filtros count what each option brings and apply as they are touched", async ({
    page,
  }) => {
    await page.goto("/explore");
    await page.getByRole("button", { name: "Filtros" }).click();
    const filters = page.getByRole("dialog", { name: "Filtros" });
    await expect(filters.getByRole("button", { name: "Acima de R$ 200 1" })).toBeVisible();
    await filters.getByRole("button", { name: "Até R$ 100 8" }).click();
    await expect(filters.getByRole("button", { name: "Mostrar 8 eventos" })).toBeVisible();
    await filters.getByRole("button", { name: /^Teatro 1/ }).click();
    await filters.getByRole("button", { name: "Mostrar 1 evento" }).click();
    await expect(filters).toHaveCount(0);
    await expect.poll(() => names(page)).toEqual(["O Último Ato"]);
    await expect(page).toHaveURL(/\/explore\?category=theater&price=lt100$/);

    await page.getByRole("button", { name: "Filtros · 2" }).click();
    // No event of this category costs more: the option is there, off.
    await expect(filters.getByRole("button", { name: "Acima de R$ 200 0" })).toBeDisabled();
    await filters.getByRole("button", { name: "Limpar" }).click();
    await expect(filters.getByRole("button", { name: "Mostrar 13 eventos" })).toBeVisible();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test("takes two days chosen by hand, and shows them in the row of dates", async ({ page }) => {
    const day = (days: number) =>
      new Date(Date.now() - 3 * 3_600_000 + days * 86_400_000).toISOString().slice(0, 10);
    await page.goto("/explore");
    await page.getByRole("button", { name: "Filtros" }).click();
    const filters = page.getByRole("dialog", { name: "Filtros" });
    await filters.getByRole("button", { name: "Escolher datas" }).click();
    await filters.getByLabel("De").fill(day(21));
    await filters.getByLabel("Até").fill(day(20));
    await expect(filters.getByText("A última data vem depois da primeira.")).toBeVisible();
    await filters.getByLabel("De").fill(day(20));
    await filters.getByLabel("Até").fill(day(21));
    await filters.getByRole("button", { name: "Mostrar 2 eventos" }).click();

    await expect.poll(() => names(page)).toEqual(["Samba no Pé", "Sunset Sessions"]);
    await expect(page).toHaveURL(new RegExp(`when=range&from=${day(20)}&to=${day(21)}$`));
    const chosen = page
      .getByRole("radiogroup", { name: "Data" })
      .getByRole("radio", { checked: true });
    await expect(chosen).toHaveText(/^\d+ \p{L}{3} a \d+ \p{L}{3}$/u);
    // Sold out says so in the words, and has no price.
    await expect(card(page, "Sunset Sessions")).toContainText("Esgotado");
  });

  test("suggests what is near when nothing is found", async ({ page }) => {
    await page.goto("/explore?city=2611606&when=today");
    await expect(
      page.getByRole("heading", { name: "Nenhum evento hoje em Recife, PE" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /em Recife, PE 2 eventos/ })).toBeVisible();
    await page.getByRole("button", { name: "Hoje em todo o Brasil 1 evento" }).click();
    await expect.poll(() => names(page)).toEqual(["Riso Solto"]);
    await expect(page).toHaveURL(/\/explore\?when=today$/);
  });

  test("an old link of a city without events says so, and leads to the others", async ({
    page,
  }) => {
    await page.goto("/explore?city=1100015");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("cidade escolhida");
    await expect(page.getByRole("heading", { name: "Nenhum evento nesta cidade" })).toBeVisible();
    await page.getByRole("button", { name: "Todo o Brasil 13 eventos" }).click();
    await expect.poll(() => names(page)).toHaveLength(12);
    await expect(page).toHaveURL(/\/explore$/);
  });

  test("keeps the list when the API fails, and tries again", async ({ page }) => {
    await page.goto("/explore");
    await page.route(/\/api\/public\/events/, (route) => route.abort());
    await category(page, "Teatro").click();
    const alert = page
      .getByRole("alert")
      .filter({ hasText: "Não conseguimos carregar os eventos" });
    await expect(alert).toBeVisible();
    expect(await names(page)).toHaveLength(12);

    await page.unroute(/\/api\/public\/events/);
    await alert.getByRole("button", { name: "Tentar de novo" }).click();
    await expect.poll(() => names(page)).toEqual(["O Último Ato"]);
    await expect(alert).toHaveCount(0);
  });
});

test.describe("search", () => {
  test("finds events and cities as the person types, and opens them by the keyboard", async ({
    page,
  }) => {
    await page.goto("/");
    const window = await openSearch(page);
    await expect(window.getByRole("group", { name: "Em alta agora" })).toContainText(
      "Festival de Inverno",
    );
    await page.keyboard.type("SAO");
    await expect(window.getByRole("group", { name: "Cidades" })).toContainText("São Paulo, SP");
    await expect(window.getByRole("option", { name: /Ver os 4 resultados/ })).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await expect(window.getByRole("option", { name: /Subsolo/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/e\/subsolo$/);
  });

  test("opens the Explorar with the text, where it can be cleared", async ({ page }) => {
    await page.goto("/e/festival-de-inverno");
    // The phone's event page has no search: it is in the Início and the Explorar.
    if (isPhone(page)) {
      await page.goto("/explore");
    }
    await openSearch(page);
    await page.keyboard.type("noite");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/explore\?q=noite$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("1 evento à venda para “noite”").first()).toBeVisible();
    expect(await names(page)).toEqual(["Noite de Jazz"]);
    await page.getByRole("button", { name: "Limpar busca" }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect.poll(() => names(page)).toHaveLength(12);
  });

  test("a city found becomes the site's, and Escape gives the focus back", async ({ page }) => {
    await page.goto("/explore?category=shows");
    const window = await openSearch(page);
    await page.keyboard.type("curi");
    await window.getByRole("option", { name: /Curitiba, PR/ }).click();
    await expect(page).toHaveURL(/\/explore\?city=4106902$/);
    await expect.poll(() => names(page)).toEqual(["Feira Criativa", "Oficina de Cerâmica"]);

    await openSearch(page);
    await page.keyboard.type("zzz");
    await expect(page.getByText("Nada com “zzz”")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(seen(page.getByRole("button", { name: /^Buscar/ }))).toBeFocused();
  });
});

test("nothing is wider than the screen", async ({ page }) => {
  for (const path of ["/", "/explore", "/explore?city=2611606&when=today", "/e/subsolo"]) {
    await page.goto(path);
    const { scroll, client } = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(scroll, path).toBe(client);
  }
});
