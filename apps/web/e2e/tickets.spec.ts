import { expect, type Locator, type Page, test, type TestInfo } from "@playwright/test";

// Meus ingressos and the opened ticket (SPEC-014 9D, 9F) with the simulated API (e2e/mock-api.mjs).
// Each test asks for a buyer scenario on its own token, "buyer:<scenario>~<test>", so the reads the
// API counts (a failure once, a ticket issued on its third read) never mix between tests. The events
// follow the Figma screens at days from today: Festival de Inverno (two tickets), Noite de Jazz,
// Feira Criativa and Encontro de Makers ahead; Workshop de Foto (cancelled), Show de Verão, Festa
// Junina and Noite de Poesia behind.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

async function useBuyer(page: Page, scenario: string, info: TestInfo): Promise<void> {
  const session = `buyer:${scenario}~${info.testId}`;
  await page.addInitScript((value) => {
    window.localStorage.setItem("access-e2e-session", value);
  }, session);
}

/** The id of a ticket of the scenario: its event's position and its own, from 0. */
const ticketId = (event: number, index: number): string =>
  `9d000000-0000-4000-8000-${String(event * 10 + index + 1).padStart(12, "0")}`;

const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

const qrCode = (page: Page) =>
  page.getByRole("img", { name: "QR Code do ingresso" }).filter({ visible: true });

// The stub that shows this text, among the ones side by side in the opened ticket.
const stub = (page: Page, text: string) =>
  page.getByRole("article").getByRole("group").filter({ hasText: text });

const qrOf = (page: Page, text: string) =>
  stub(page, text).getByRole("img", { name: "QR Code do ingresso" });

const door = (page: Page) => page.getByRole("dialog");

/** The back of the opened ticket: a button in the phone's Barra superior, a link on the desktop. */
const back = (page: Page) =>
  page.getByRole(isPhone(page) ? "button" : "link", { name: "Voltar" }).filter({ visible: true });

/** A reader has to see the whole code, and it is in the middle of the screen. */
async function expectWholeAndCentered(page: Page, code: Locator): Promise<void> {
  await expect(code).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const box = await code.boundingBox();
      const middle = (page.viewportSize()?.width ?? 0) / 2;
      return box === null ? null : Math.round(Math.abs(box.x + box.width / 2 - middle));
    })
    .toBeLessThanOrEqual(1);
}

/** Requests to the web's own server: opening a ticket from the list makes none. */
function serverReads(page: Page): string[] {
  const reads: string[] = [];
  page.on("request", (request) => {
    if (
      new URL(request.url()).pathname.startsWith("/me") &&
      !request.headers()["next-router-prefetch"]
    ) {
      reads.push(request.url());
    }
  });
  return reads;
}

/** Drags the stub (or the code at the door) from right to left, to the next ticket. */
async function swipeLeft(page: Page, where: Locator = page.getByRole("article")): Promise<void> {
  const box = await where.getByRole("region", { name: /ingressos?$/ }).boundingBox();
  if (box === null) {
    throw new Error("The carousel has no box.");
  }
  const y = box.y + box.height * 0.8;
  await page.mouse.move(box.x + box.width - 20, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 20, y, { steps: 12 });
  await page.mouse.up();
}

test.describe("Meus ingressos", () => {
  test("Próximos shows the next event and the others, each opening its first ticket", async ({
    page,
  }, info) => {
    await useBuyer(page, "full", info);
    await page.goto("/me/tickets");

    await expect(page.getByRole("heading", { level: 1, name: "Meus ingressos" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Próximos" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // The next event: its count and type, and "Mostrar ingresso" to its first ticket (M1).
    await expect(visible(page, "Festival de Inverno")).toBeVisible();
    await expect(page.getByRole("article").getByText("2 ingressos")).toBeVisible();
    await expect(page.getByRole("article").getByText("Em 6 dias")).toBeVisible();
    await expect(page.getByRole("link", { name: "Mostrar ingresso" })).toHaveAttribute(
      "href",
      `/me/tickets/${ticketId(0, 0)}`,
    );
    // "Ver evento" only on the desktop's stub.
    const event = page.getByRole("link", { name: "Ver evento" }).filter({ visible: true });
    if (isPhone(page)) {
      await expect(event).toHaveCount(0);
    } else {
      await expect(event).toHaveAttribute("href", "/e/inverno");
    }

    // The others, from the soonest, each card opening its first ticket (M6, M7).
    await expect(page.getByRole("heading", { name: "Mais próximos" })).toBeVisible();
    const others = page.getByRole("tabpanel").getByRole("listitem").filter({ visible: true });
    await expect(others).toHaveCount(3);
    await expect(others.nth(0)).toContainText("Noite de Jazz");
    await expect(others.nth(1)).toContainText("Feira Criativa");
    await expect(others.nth(2)).toContainText("Encontro de Makers");
    await expect(others.nth(0)).toContainText("1 ingresso");
    await expect(page.getByText("Show de Verão")).toHaveCount(0);

    await others.nth(0).getByRole("link").click();
    await expect(page).toHaveURL(`/me/tickets/${ticketId(1, 0)}`);
  });

  test("a ticket opens and closes without asking the server, and the list stays where it was", async ({
    page,
  }, info) => {
    await useBuyer(page, "full", info);
    await page.goto("/me/tickets");
    const strip = page.getByRole("link", { name: /Encontro de Makers/ });
    await expect(strip).toBeVisible();
    await page.waitForLoadState("networkidle");
    // Playwright scrolls the strip into view to click it: where the list was is read at the click.
    await page.evaluate(() => {
      const list = window as typeof window & { clickedAt?: number };
      document.addEventListener("click", () => (list.clickedAt = window.scrollY), {
        capture: true,
        once: true,
      });
    });
    const reads = serverReads(page);

    await strip.click();
    await expect(page).toHaveURL(`/me/tickets/${ticketId(3, 0)}`);
    await expect(page).toHaveTitle("Ingresso · Access");
    await expect(qrCode(page)).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    await back(page).click();
    await expect(page).toHaveURL("/me/tickets");
    await expect(page).toHaveTitle("Meus ingressos · Access");
    await expect(strip).toBeFocused();
    const [scroll, clickedAt] = await page.evaluate(() => [
      window.scrollY,
      (window as { clickedAt?: number }).clickedAt,
    ]);
    expect(scroll).toBe(clickedAt);

    // The browser's back and forward lead to the same screens.
    await page.goBack();
    await expect(page).toHaveURL(`/me/tickets/${ticketId(3, 0)}`);
    await expect(qrCode(page)).toBeVisible();
    await page.goForward();
    await expect(page.getByRole("heading", { level: 1, name: "Meus ingressos" })).toBeVisible();
    expect(reads).toEqual([]);
  });

  test("on the day, the stub goes straight to the QR code", async ({ page }, info) => {
    await useBuyer(page, "today", info);
    await page.goto("/me/tickets");
    const ticket = page.getByRole("article", { name: "Festival de Inverno" });
    await expect(ticket.getByText("Acontecendo agora")).toBeVisible();
    await expect(page.getByRole("link", { name: "Mostrar ingresso" })).toHaveCount(0);

    const show = ticket.getByRole("button", { name: "Mostrar na entrada" });
    await show.click();
    await expect(door(page)).toHaveAccessibleName("Festival de Inverno");
    await expect(
      door(page).getByRole("img", { name: "QR Code do ingresso AX-0042" }),
    ).toBeVisible();
    await expect(door(page).getByText("Ingresso 1 de 2")).toBeVisible();
    await expect(page).toHaveURL("/me/tickets");

    await page.keyboard.press("Escape");
    await expect(door(page)).toHaveCount(0);
    await expect(show).toBeFocused();

    // The rest of the ticket still opens it.
    await ticket.getByRole("link", { name: "Abrir 2 ingressos de Festival de Inverno" }).click();
    await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 0)}`);
  });

  test("tickets being issued wait with no button, and are ready by themselves", async ({
    page,
  }, info) => {
    test.setTimeout(60_000);
    await useBuyer(page, "issuing-all", info);
    await page.goto("/me/tickets");
    const ticket = page.getByRole("article", { name: "Festival de Inverno" });
    await expect(ticket.getByText("Emitindo")).toBeVisible();
    await expect(page.getByRole("link", { name: "Mostrar ingresso" })).toHaveCount(0);
    await expect(ticket.getByRole("link", { name: "Mostrar ingresso" })).toBeVisible({
      timeout: 25_000,
    });
    await expect(ticket.getByText("Emitindo")).toHaveCount(0);
  });

  test("with less motion asked for, nothing moves and everything opens", async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      const start = document.startViewTransition?.bind(document);
      const scenes = window as typeof window & { scenes?: number };
      scenes.scenes = 0;
      if (start !== undefined) {
        document.startViewTransition = (change) => {
          scenes.scenes = (scenes.scenes ?? 0) + 1;
          return start(change);
        };
      }
    });
    await useBuyer(page, "full", info);
    await page.goto("/me/tickets");
    await page.getByRole("link", { name: "Mostrar ingresso" }).click();
    await expect(qrOf(page, "AX-0042")).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL("/me/tickets");
    expect(await page.evaluate(() => (window as { scenes?: number }).scenes)).toBe(0);
  });

  test("Anteriores lists cancelled and past events, latest first, and keeps the tab in the URL", async ({
    page,
  }, info) => {
    await useBuyer(page, "full", info);
    await page.goto("/me/tickets");

    await page.getByRole("tab", { name: "Anteriores" }).click();
    await expect(page).toHaveURL("/me/tickets?aba=anteriores");
    const cards = page.getByRole("tabpanel").getByRole("listitem").filter({ visible: true });
    await expect(cards).toHaveCount(4);
    await expect(cards.nth(0)).toContainText("Workshop de Foto");
    await expect(cards.nth(0)).toContainText("Cancelado");
    // A past event without check-in: faded, without a badge (M3).
    await expect(cards.nth(1)).toContainText("Show de Verão");
    await expect(cards.nth(1)).not.toContainText(/Cancelado|Utilizado/);
    await expect(cards.nth(2)).toContainText("Festa Junina");
    await expect(cards.nth(3)).toContainText("Noite de Poesia");
    await expect(cards.nth(1).getByRole("link")).toHaveAttribute(
      "href",
      `/me/tickets/${ticketId(4, 0)}`,
    );

    await page.reload();
    await expect(page.getByRole("tab", { name: "Anteriores" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByRole("tab", { name: "Próximos" }).click();
    await expect(page).toHaveURL("/me/tickets");
  });

  test("an unknown tab opens Próximos", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto("/me/tickets?aba=outra");
    await expect(page.getByRole("tab", { name: "Próximos" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("without tickets, both tabs explain it", async ({ page }, info) => {
    await useBuyer(page, "empty", info);
    await page.goto("/me/tickets");
    await expect(page.getByRole("heading", { name: "Nenhum ingresso por aqui" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explorar eventos" }).first()).toHaveAttribute(
      "href",
      "/explore",
    );
    await page.getByRole("tab", { name: "Anteriores" }).click();
    await expect(page.getByRole("heading", { name: "Nenhum evento anterior" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link")).toHaveCount(0);
  });

  test("with only past tickets, Próximos points to Anteriores", async ({ page }, info) => {
    await useBuyer(page, "past", info);
    await page.goto("/me/tickets");
    await expect(page.getByRole("heading", { name: "Nenhum evento pela frente" })).toBeVisible();
    await expect(
      visible(page, "Os ingressos de eventos que já passaram estão em Anteriores."),
    ).toBeVisible();
  });

  test("a failed read offers Tentar de novo", async ({ page }, info) => {
    await useBuyer(page, "failure-once", info);
    await page.goto("/me/tickets");
    await expect(visible(page, "Sem conexão")).toBeVisible();
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(visible(page, "Festival de Inverno")).toBeVisible();
  });

  test("a refused session asks for the code again", async ({ page }, info) => {
    await useBuyer(page, "expired", info);
    await page.goto("/me/tickets");
    await expect(page.getByRole("dialog", { name: "Entre no Access" })).toBeVisible();
  });
});

test.describe("opened ticket", () => {
  test("shows the event's tickets, changes between them and goes back", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(0, 0)}`);

    await expect(
      page.getByRole("heading", { level: 1, name: "Festival de Inverno" }),
    ).toBeAttached();
    await expect(qrOf(page, "AX-0042")).toBeVisible();

    if (isPhone(page)) {
      await expect(visible(page, "Ingresso 1 de 2")).toBeVisible();
      // Swipe to the second ticket: the route follows (M11).
      await swipeLeft(page);
      await expect(visible(page, "Ingresso 2 de 2")).toBeVisible();
      await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);
      await expect(qrOf(page, "AX-0043")).toBeVisible();
      // No tabs on the opened ticket (SPEC-016 S4).
      await expect(page.getByRole("navigation", { name: "Navegação" })).toHaveCount(0);
    } else {
      await expect(page.getByRole("heading", { name: "Seus 2 ingressos" })).toBeVisible();
      await expect(page.getByRole("link", { name: /^Ingresso 1/ })).toHaveAttribute(
        "aria-current",
        "page",
      );
      await page.getByRole("link", { name: /^Ingresso 2/ }).click();
      await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);
      await expect(qrOf(page, "AX-0043")).toBeVisible();
      await expect(page.getByRole("link", { name: /^Ingresso 2/ })).toHaveAttribute(
        "aria-current",
        "page",
      );
    }
    // Only the stub in view answers; the poster and the event stay (M22).
    await expect(stub(page, "AX-0042")).toHaveAttribute("inert");
    await expect(stub(page, "AX-0043")).not.toHaveAttribute("inert");
    await back(page).click();
    await expect(page).toHaveURL("/me/tickets");
  });

  test("the QR code takes the screen at the door, and goes on to the next ticket", async ({
    page,
  }, info) => {
    await page.addInitScript(() => {
      const locks = window as typeof window & { asked?: number; released?: number };
      locks.asked = 0;
      locks.released = 0;
      const lock = Object.assign(new EventTarget(), {
        release: () => {
          locks.released = (locks.released ?? 0) + 1;
          return Promise.resolve();
        },
      });
      Object.defineProperty(navigator, "wakeLock", {
        configurable: true,
        value: {
          request: () => {
            locks.asked = (locks.asked ?? 0) + 1;
            return Promise.resolve(lock);
          },
        },
      });
    });
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(0, 0)}`);
    const plate = page.getByRole("button", {
      name: "Mostrar o QR Code do ingresso 1 em tela cheia",
    });
    await plate.click();

    await expect(door(page)).toHaveAccessibleName("Festival de Inverno");
    await expect(door(page)).toHaveAttribute("data-theme", "light");
    const code = door(page).getByRole("img", { name: "QR Code do ingresso AX-0042" });
    await expectWholeAndCentered(page, code);
    await expect(
      door(page).getByText("Aproxime o código do leitor. A tela fica acesa."),
    ).toBeVisible();

    // The next ticket, and the screen under it follows.
    await door(page).getByRole("region", { name: "Seus 2 ingressos" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(door(page).getByText("Ingresso 2 de 2")).toBeVisible();
    await expectWholeAndCentered(
      page,
      door(page).getByRole("img", { name: "QR Code do ingresso AX-0043" }),
    );
    await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);

    await door(page).getByRole("button", { name: "Fechar" }).click();
    await expect(door(page)).toHaveCount(0);
    await expect(qrOf(page, "AX-0043")).toBeInViewport();
    // The keyboard goes back to the code of the ticket now in view.
    await expect(
      page.getByRole("button", { name: "Mostrar o QR Code do ingresso 2 em tela cheia" }),
    ).toBeFocused();
    const locks = await page.evaluate(() => {
      const { asked, released } = window as { asked?: number; released?: number };
      return { asked, released };
    });
    expect(locks.asked).toBeGreaterThan(0);
    expect(locks.released).toBe(locks.asked);
  });

  test("a phone held sideways still shows the whole code at the door", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(0, 0)}`);
    await page
      .getByRole("button", { name: /em tela cheia/ })
      .first()
      .click();
    const code = door(page).getByRole("img", { name: "QR Code do ingresso AX-0042" });
    for (const size of [
      { width: 780, height: 360 },
      { width: 568, height: 320 },
    ]) {
      await page.setViewportSize(size);
      await expect(code).toBeInViewport({ ratio: 1 });
      // At least 200 a side, for the reader.
      expect((await code.boundingBox())?.width).toBeGreaterThan(200);
      await expect(door(page).getByText("AX-0042", { exact: true })).toBeInViewport({ ratio: 1 });
    }
  });

  test("without the wake lock, the door says nothing about the screen", async ({ page }, info) => {
    await page.addInitScript(() => {
      Reflect.deleteProperty(Navigator.prototype, "wakeLock");
    });
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(1, 0)}`);
    await page.getByRole("button", { name: /em tela cheia/ }).click();
    await expect(
      door(page).getByText("Aproxime o código do leitor.", { exact: true }),
    ).toBeVisible();
    await expect(door(page).getByText("Seu ingresso, AX-0052")).toBeVisible();
  });

  test("the history brings back the ticket that was in view", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(0, 0)}`);
    await expect(qrOf(page, "AX-0042")).toBeVisible();
    if (isPhone(page)) {
      await swipeLeft(page);
      await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);
    } else {
      await page.getByRole("link", { name: /^Ingresso 2/ }).click();
      await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);
    }
    await back(page).click();
    await expect(page).toHaveURL("/me/tickets");
    await page.goBack();
    await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);
    await expect(qrOf(page, "AX-0043")).toBeVisible();
    if (isPhone(page)) {
      await expect(visible(page, "Ingresso 2 de 2")).toBeVisible();
    } else {
      await expect(page.getByRole("link", { name: /^Ingresso 2/ })).toHaveAttribute(
        "aria-current",
        "page",
      );
    }
  });

  test("moves between the tickets with the keyboard", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(0, 0)}`);
    await expect(qrOf(page, "AX-0042")).toBeVisible();
    if (isPhone(page)) {
      await page.getByRole("region", { name: "Seus 2 ingressos" }).focus();
      await page.keyboard.press("ArrowRight");
      await expect(visible(page, "Ingresso 2 de 2")).toBeVisible();
    } else {
      await page.getByRole("link", { name: /^Ingresso 2/ }).focus();
      await page.keyboard.press("Enter");
    }
    await expect(page).toHaveURL(`/me/tickets/${ticketId(0, 1)}`);
  });

  test("a failed list offers Tentar de novo instead of a ticket without its event's others", async ({
    page,
  }, info) => {
    await useBuyer(page, "failure-once", info);
    await page.goto(`/me/tickets/${ticketId(0, 0)}`);
    await expect(visible(page, "Sem conexão")).toBeVisible();
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(qrOf(page, "AX-0042")).toBeVisible();
    if (isPhone(page)) {
      await expect(visible(page, "Ingresso 1 de 2")).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { name: "Seus 2 ingressos" })).toBeVisible();
    }
  });

  test("goes back to Anteriores from a past event, whose ticket stays valid", async ({
    page,
  }, info) => {
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(4, 0)}`);
    await expect(qrCode(page)).toBeVisible();
    await expect(visible(page, "Já aconteceu")).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL("/me/tickets?aba=anteriores");
  });

  test("a cancelled event's ticket is Cancelado and never shows the QR", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto(`/me/tickets/${ticketId(5, 0)}`);
    await expect(visible(page, "Evento cancelado")).toBeVisible();
    await expect(visible(page, "Fale com quem organiza sobre o reembolso.")).toBeVisible();
    // The API signs its token anyway; the screen does not draw it (M3).
    await expect(qrCode(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /em tela cheia/ })).toHaveCount(0);
    if (!isPhone(page)) {
      await expect(
        visible(page, "Este evento foi cancelado. Fale com quem organiza sobre o reembolso."),
      ).toBeVisible();
    }
  });

  test("a ticket being issued is read again until it is ready", async ({ page }, info) => {
    test.setTimeout(60_000);
    await useBuyer(page, "issuing", info);
    await page.goto(`/me/tickets/${ticketId(0, 1)}`);
    await expect(stub(page, "Leva alguns segundos")).toBeInViewport();
    await expect(qrOf(page, "Leva alguns segundos")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Mostrar o QR Code do ingresso 2 em tela cheia" }),
    ).toHaveCount(0);
    // Ready on its third read, five seconds apart; its code shows in the list too on the desktop.
    await expect(qrOf(page, "AX-0043")).toBeVisible({ timeout: 20_000 });
    if (!isPhone(page)) {
      await expect(page.getByRole("link", { name: /^Ingresso 2/ })).toContainText("AX-0043");
    }
  });

  test("another person's ticket and an invalid id answer 404", async ({ page }, info) => {
    await useBuyer(page, "full", info);
    await page.goto("/me/tickets/9d000000-0000-4000-8000-0000000fffff");
    await expect(
      page.getByRole("heading", { level: 1, name: "Esta página não existe" }),
    ).toBeVisible();
    await page.goto("/me/tickets/nao-e-um-id");
    await expect(
      page.getByRole("heading", { level: 1, name: "Esta página não existe" }),
    ).toBeVisible();
  });
});
