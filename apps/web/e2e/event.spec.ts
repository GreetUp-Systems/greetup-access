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
});
