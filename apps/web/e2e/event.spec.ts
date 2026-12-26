import { expect, type Page, test } from "@playwright/test";

// The event page and the ticket choice (SPEC-014 9C.1), on the phone sheet and the desktop card.
// The phone bar and the desktop card both exist in the page; only one is visible per width.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

async function openChoice(page: Page): Promise<void> {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Comprar ingresso" }).click();
  }
}

/** The chooser in view: the sheet on the phone, the side card on the desktop. */
function chooser(page: Page) {
  return isPhone(page)
    ? page.getByRole("dialog", { name: "Escolha seu ingresso" })
    : page.getByRole("complementary").getByRole("region", { name: "Comprar ingresso" });
}

test("shows the event and the cheapest available price", async ({ page }) => {
  await page.goto("/e/festival-de-inverno");

  await expect(page.getByRole("heading", { level: 1, name: "Festival de Inverno" })).toBeVisible();
  await expect(page.getByText("Organizado por Casa Fluida")).toBeVisible();
  await expect(page.getByText("A partir de").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText("R$ 60,00").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Política de reembolso" })).toBeVisible();
  // The city is on the page and in the map's search, or it could open another city's street.
  await expect(
    page.getByText("Rua Augusta, 1200 · São Paulo, SP").filter({ visible: true }),
  ).toBeVisible();
  const map = page.getByRole("link", { name: /Casa Fluida/ }).filter({ visible: true });
  expect(new URL((await map.getAttribute("href"))!).searchParams.get("query")).toBe(
    "Casa Fluida, Rua Augusta, 1200, São Paulo, SP",
  );
  await expect(page).toHaveTitle("Festival de Inverno · Access");
});

test("shows the event's cover: a card under the top bar on the phone, the poster on the desktop", async ({
  page,
}) => {
  await page.goto("/e/festival-de-inverno");

  const image = page.locator('[data-slot="event-cover"] img');
  await expect(image).toHaveAttribute("src", /\/covers\/inverno\.svg$/);
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);

  // Figma: 600:3351 (328 × 184.5, 24 above the title) and 387:4114 (740 × 440, 40 above it).
  const cover = (await image.boundingBox())!;
  const title = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  if (isPhone(page)) {
    const bar = (await page.locator('[data-slot="top-bar"]').boundingBox())!;
    expect(cover).toMatchObject({ x: 16, y: bar.y + bar.height, width: 328, height: 184.5 });
    expect(title.y - (cover.y + cover.height)).toBe(24);
  } else {
    // The column is 736 wide: the theme's nearest gap to Figma's 60 is 64.
    expect(cover).toMatchObject({ x: 120, y: 104 });
    expect(cover.width).toBeCloseTo(736, 0);
    expect(cover.width / cover.height).toBeCloseTo(740 / 440, 2);
    expect(title.y - (cover.y + cover.height)).toBe(40);
  }
});

test("an event without a cover keeps the brand's art", async ({ page }) => {
  await page.goto("/e/festival-comecou");

  const image = page.locator('[data-slot="event-cover"] img');
  await expect(image).not.toHaveAttribute("src", /\/covers\//);
  // On the phone it fills the top of the screen, behind the top bar.
  expect(await image.boundingBox()).toMatchObject(
    isPhone(page) ? { x: 0, y: 0, width: 360, height: 380 } : { x: 120, y: 104 },
  );
});

test("chooses a ticket type and a quantity up to what is available", async ({ page }) => {
  await page.goto("/e/festival-de-inverno");
  await openChoice(page);
  const panel = chooser(page);

  // A sold-out type cannot be chosen.
  await expect(panel.getByRole("radio", { name: /Meia-entrada/ })).toBeDisabled();
  await expect(panel.getByText("Esgotado")).toBeVisible();

  await panel.getByRole("radio", { name: /Camarote/ }).click();
  await expect(panel.getByRole("radio", { name: /Camarote/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  const more = panel.getByRole("button", { name: "Aumentar a quantidade" });
  await more.click();
  await expect(panel.getByText("R$ 240,00")).toBeVisible();
  // Only 2 Camarote tickets are left.
  await expect(more).toBeDisabled();
});

test("the choice sheet floats over the page and keeps its button in view", async ({ page }) => {
  test.skip(!isPhone(page), "The sheet is the phone's.");
  // Twelve ticket types: more than the screen holds.
  await page.goto("/e/festival-de-cenarios-lista");
  await openChoice(page);
  const panel = chooser(page);

  // Settled: space/4 from the sides and from the bottom, never over the top of the screen.
  await expect
    .poll(async () => {
      const box = await panel.boundingBox();
      return box === null ? null : [box.x, box.width, Math.round(box.y), Math.round(box.height)];
    })
    .toEqual([16, 328, 16, 748]);
  await expect(panel.getByRole("button", { name: "Continuar" })).toBeInViewport({ ratio: 1 });
  await expect(panel.getByText("Subtotal")).toBeInViewport({ ratio: 1 });

  const last = panel.getByRole("radio").last();
  await expect(last).not.toBeInViewport();
  await last.scrollIntoViewIfNeeded();
  await last.click();
  await expect(last).toBeChecked();
  await expect(panel.getByRole("button", { name: "Continuar" })).toBeInViewport({ ratio: 1 });
});

test("a cancelled event shows the closed sales and no purchase", async ({ page }) => {
  await page.goto("/e/festival-cancelado");

  await expect(page.getByText("Cancelado").filter({ visible: true }).first()).toBeVisible();
  await expect(
    page
      .getByText(isPhone(page) ? "Vendas encerradas" : "Evento cancelado")
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Comprar ingresso" })).toHaveCount(0);
});

test("an event that has started no longer sells", async ({ page }) => {
  await page.goto("/e/festival-comecou");

  await expect(
    page.getByText("O evento já começou").filter({ visible: true }).first(),
  ).toBeVisible();
  await expect(page.getByText("Vendas encerradas").filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Comprar ingresso" })).toHaveCount(0);
});

test("an unknown event answers 404", async ({ page }) => {
  const response = await page.goto("/e/nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Esta página não existe");
});

// --- The glass of the phone's purchase bar (SPEC-018 18A).
const bar = (page: Page) => page.locator("[data-slot=floating-bar]");
const glassOf = (page: Page) =>
  bar(page).evaluate((element) => {
    const { backdropFilter, backgroundColor } = getComputedStyle(element);
    return { backdropFilter, backgroundColor };
  });

test("the purchase bar grows into the sheet and comes back", async ({ page }) => {
  test.skip(!isPhone(page), "The bar is the phone's.");
  // Every transition of the page, and whether the browser could run it.
  await page.addInitScript(() => {
    const ran: boolean[] = [];
    Object.assign(window, { accessTransitions: ran });
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) => {
      const transition = start(update);
      transition.ready.then(
        () => ran.push(true),
        () => ran.push(false),
      );
      return transition;
    };
  });
  await page.goto("/e/festival-de-inverno");
  const buy = bar(page).getByRole("button", { name: "Comprar ingresso" });
  await expect(buy).toBeVisible();

  await buy.click();
  const sheet = page.getByRole("dialog", { name: "Escolha seu ingresso" });
  await expect(sheet).toBeVisible();
  // One piece: the bar is not left behind the sheet.
  await expect(bar(page)).toBeHidden();

  await sheet.getByRole("button", { name: "Fechar" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(bar(page)).toBeVisible();

  // Escape too, and the button takes the focus back.
  await buy.click();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(buy).toBeFocused();
  // The browser says that a transition runs a moment after the screen has changed.
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { accessTransitions: boolean[] }).accessTransitions,
      ),
    )
    .toEqual([true, true, true, true]);
});

test("the glass bends its edges, and is solid for who asks for less transparency", async ({
  page,
}) => {
  test.skip(!isPhone(page), "The bar is the phone's.");
  await page.goto("/e/festival-de-inverno");
  await expect
    .poll(async () => (await glassOf(page)).backdropFilter)
    .toMatch(/^url\(.*blur\(4px\)/);

  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Emulation.setEmulatedMedia", {
    features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
  });
  expect(await glassOf(page)).toEqual({
    backdropFilter: "none",
    backgroundColor: "rgb(36, 19, 31)",
  });
});

test("a device short of memory gets the solid glass", async ({ page }) => {
  test.skip(!isPhone(page), "The bar is the phone's.");
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "deviceMemory", { get: () => 2 });
  });
  await page.goto("/e/festival-de-inverno");
  await expect.poll(async () => (await glassOf(page)).backdropFilter).toBe("none");
});
