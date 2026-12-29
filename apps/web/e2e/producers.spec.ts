import { expect, type Page, test } from "@playwright/test";

// Para produtores (SPEC-016 16D), rendered with the simulated API's numbers.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

const heading = (page: Page, name: string) => page.getByRole("heading", { name });
const start = "Começar a vender";

/** How many of these links a person sees now, without scrolling. */
const inSight = (page: Page, name: string): Promise<number> =>
  page.getByRole("link", { name }).evaluateAll(
    (links) =>
      links.filter((link) => {
        const { top, bottom } = link.getBoundingClientRect();
        return (
          link.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
          top >= 0 &&
          bottom <= window.innerHeight
        );
      }).length,
  );

async function open(page: Page, session = "anonymous"): Promise<void> {
  await page.addInitScript(
    (value) => window.localStorage.setItem("access-e2e-session", value),
    session,
  );
  await page.goto("/producers");
}

test("the page says what it is, and never scrolls sideways", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("Venda ingressos com recebimento a cada venda · Access");
  await expect(
    page.getByRole("heading", { level: 1, name: "Venda ingressos e receba sem esperar o evento" }),
  ).toBeVisible();
  for (const name of [
    "Para eventos de todos os portes",
    "Segurança para o seu dinheiro e para o seu público",
    "Custos claros, sem mensalidade",
    "Perguntas frequentes",
    "Coloque seu próximo evento à venda",
  ]) {
    await heading(page, name).scrollIntoViewIfNeeded();
    await expect(heading(page, name)).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(
    0,
  );
});

test("the way in is always in sight, once at a time", async ({ page }) => {
  await open(page);
  for (const link of await page.getByRole("link", { name: start, includeHidden: true }).all()) {
    await expect(link).toHaveAttribute("href", "/producer/start");
  }
  await expect.poll(() => inSight(page, start)).toBe(1);
  await heading(page, "Custos claros, sem mensalidade").scrollIntoViewIfNeeded();
  await expect.poll(() => inSight(page, start)).toBe(1);
  await page
    .getByRole("region", { name: "Coloque seu próximo evento à venda" })
    .getByRole("link", { name: start })
    .scrollIntoViewIfNeeded();
  await expect.poll(() => inSight(page, start)).toBe(1);
});

test("the phone of the story changes its screen with the scroll", async ({ page }) => {
  await open(page);
  const screen = page.locator('#como-funciona [data-slot="device"] img[data-state="current"]');
  await expect(screen).toHaveAttribute("alt", /Página de vendas/);
  const moments = page.locator("#como-funciona ol > li");
  for (const [index, alt] of [
    [2, /Ingresso em nome de Marina Alves/],
    [4, /Saldo disponível/],
    [1, /Painel do produtor/],
  ] as const) {
    await moments.nth(index).evaluate((moment) => {
      const { top, height } = moment.getBoundingClientRect();
      window.scrollBy({ top: top + height / 2 - window.innerHeight / 2, behavior: "instant" });
    });
    await expect(screen).toHaveCount(1);
    await expect(screen).toHaveAttribute("alt", alt);
    // The phone and its words stay in sight together.
    await expect(screen).toBeInViewport();
  }
  if (isPhone(page)) {
    await expect(
      page.locator("#como-funciona").getByText("Pagamento por Pix, vendas sob controle").first(),
    ).toBeInViewport();
  }
});

test("the simulation follows the price and the public, by the keyboard too", async ({ page }) => {
  await open(page);
  const costs = page.getByRole("region", { name: "Custos claros, sem mensalidade" });
  await expect(costs).toContainText("R$ 24.000");
  const price = costs.getByRole("slider", { name: "Preço do ingresso" });
  await expect(price).toHaveAttribute("aria-valuetext", "R$ 120");
  await price.focus();
  await price.press("ArrowRight");
  await expect(price).toHaveAttribute("aria-valuetext", "R$ 130");
  await expect(costs).toContainText("R$ 26.000");
  await costs.getByRole("slider", { name: "Ingressos" }).press("End");
  await expect(costs).toContainText("R$ 130.000");
  await expect(costs).toContainText("US$ 10 mil, hoje cerca de R$ 56 mil.");
  await price.press("Home");
  await expect(price).toHaveAttribute("aria-valuetext", "R$ 60");
});

test("the questions open one at a time, with the numbers of the API", async ({ page }) => {
  await open(page);
  await expect(page.getByText("Não há mensalidade nem custo para publicar.")).toBeVisible();
  await page.getByRole("button", { name: "Como faço o saque?" }).click();
  await expect(page.getByText("O saque mínimo é de US$ 10.")).toBeVisible();
  await expect(page.getByText("Não há mensalidade nem custo para publicar.")).toBeHidden();
  await page.getByRole("button", { name: "Existe valor mínimo por ingresso?" }).click();
  await expect(page.getByText("a partir de R$ 60.")).toBeVisible();
});

test("a producer goes to the Painel instead", async ({ page }) => {
  await open(page, "ready");
  await expect.poll(() => inSight(page, "Ir para o Painel")).toBe(1);
  await expect(page.getByRole("link", { name: "Ir para o Painel" }).first()).toHaveAttribute(
    "href",
    "/producer",
  );
  await expect(page.getByRole("link", { name: start, includeHidden: true })).toHaveCount(0);
});

test("the sections are reached from the header, and the site leads to the page", async ({
  page,
}) => {
  test.skip(isPhone(page), "The phone has no links to the sections");
  await open(page);
  await page
    .getByRole("navigation", { name: "Nesta página" })
    .getByRole("link", { name: "Segurança" })
    .click();
  await expect(
    heading(page, "Segurança para o seu dinheiro e para o seu público"),
  ).toBeInViewport();
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "Para produtores" }).click();
  await expect(page).toHaveURL(/\/producers$/);
});

test("with less motion, everything is in its place", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(page.locator(".strip")).toHaveCSS("transform", "none");
  await expect(page.locator(".stage-notice")).toHaveCSS("opacity", "1");
});
