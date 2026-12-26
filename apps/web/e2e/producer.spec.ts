import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

// The producer system's frame of SPEC-015 15B, signed in through the test session as the producer
// of a scenario of the simulated API (e2e/mock-api.mjs): the navigation, the account, the
// profile and the events.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

async function signIn(page: Page, scenario = "ready"): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem("access-e2e-session", value);
  }, scenario);
}

const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

async function openAccount(page: Page): Promise<void> {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Conta" }).click();
    await expect(page.getByRole("dialog", { name: "Casa Fluida" })).toBeVisible();
  } else {
    await page.getByRole("button", { name: /Casa Fluida/ }).click();
    await expect(page.getByRole("menu")).toBeVisible();
  }
}

test("opens the system with the producer's navigation and account", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");

  const navigation = page.getByRole("navigation", { name: "Navegação" }).filter({ visible: true });
  await expect(navigation.getByRole("link", { name: /Eventos/ })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(navigation.getByRole("link", { name: "Painel" })).toHaveAttribute(
    "href",
    "/producer",
  );
  await expect(navigation.getByRole("link", { name: "Recebimento" })).toHaveAttribute(
    "href",
    "/producer/receiving",
  );
  if (isPhone(page)) {
    await expect(page.getByRole("button", { name: "Conta" })).toBeVisible();
  } else {
    // What is on sale plus the drafts.
    await expect(navigation.getByRole("link", { name: /Eventos/ })).toContainText("3");
    await expect(page.getByRole("button", { name: /Casa Fluida/ })).toContainText("voce@email.com");
  }
});

test("goes to the profile from the account and back", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");
  await openAccount(page);
  if (isPhone(page)) {
    await page.getByRole("link", { name: "Perfil do produtor" }).click();
  } else {
    await page.getByRole("menuitem", { name: "Perfil do produtor" }).click();
  }

  await expect(page).toHaveURL(/\/producer\/profile$/);
  await expect(visible(page, "Casa Fluida")).toBeVisible();
  if (isPhone(page)) {
    // An inner page: back instead of the tabs.
    await expect(page.getByRole("navigation", { name: "Navegação" })).toBeHidden();
    await expect(page.getByRole("link", { name: /Recebimento/ })).toHaveAttribute(
      "href",
      "/producer/receiving",
    );
    await page.getByRole("button", { name: "Voltar" }).click();
    await expect(page).toHaveURL(/\/producer\/events$/);
  } else {
    await expect(page.getByRole("heading", { name: "Perfil do produtor" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Ver detalhes" })).toHaveAttribute(
      "href",
      "/producer/receiving",
    );
  }
});

test("Sair ends the session and goes to the site", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");
  await openAccount(page);
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Sair" }).click();
  } else {
    await page.getByRole("menuitem", { name: "Sair" }).click();
  }
  await expect(page).toHaveURL(/\/$/);
});

test("the account leads to the site's places", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");
  await openAccount(page);
  const role = isPhone(page) ? "link" : "menuitem";
  await expect(page.getByRole(role, { name: "Meus ingressos" })).toHaveAttribute(
    "href",
    "/me/tickets",
  );
  await expect(page.getByRole(role, { name: "Ir para o site" })).toHaveAttribute("href", "/");
});

test("remembers the sidebar closed, and ⌘B opens it again", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");
  if (isPhone(page)) {
    // The phone has the Barra de abas instead of the sidebar.
    await expect(page.getByRole("button", { name: "Recolher barra lateral" })).toBeHidden();
    return;
  }

  await page.getByRole("button", { name: "Recolher barra lateral" }).click();
  await expect(page.getByRole("button", { name: "Abrir barra lateral" })).toBeVisible();
  // Collapsed, the items keep their names for screen readers.
  await expect(
    page.getByRole("navigation", { name: "Navegação" }).getByRole("link", { name: /Eventos/ }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Abrir barra lateral" })).toBeVisible();
  await page.keyboard.press("ControlOrMeta+b");
  const close = page.getByRole("button", { name: "Recolher barra lateral" });
  await expect(close).toBeVisible();

  // Closed, the tab that opens it comes out of the sidebar's edge, in sight without the mouse (L10).
  await close.click();
  const open = page.getByRole("button", { name: "Abrir barra lateral" });
  const sidebar = page.getByRole("complementary", { name: "Sistema do produtor" });
  await expect
    .poll(async () => {
      const [tab, bar] = await Promise.all([open.boundingBox(), sidebar.boundingBox()]);
      return tab!.x - (bar!.x + bar!.width);
    })
    .toBe(0);
  await open.click();
  await expect(close).toBeVisible();
});

test("sends an account without a producer profile to Criar perfil", async ({ page }) => {
  await signIn(page, "no-producer");
  await page.goto("/producer/events");
  await expect(page).toHaveURL(/\/producer\/start$/);
});

test("lists the events by tab, with the search on the desktop", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");

  await expect(visible(page, "Festival de Inverno")).toBeVisible();
  await expect(visible(page, "Feira Criativa")).toBeVisible();
  await expect(page.getByText("Noite de Jazz").filter({ visible: true })).toHaveCount(0);

  await page.getByRole("tab", { name: /Rascunhos/ }).click();
  await expect(visible(page, "Noite de Jazz")).toBeVisible();
  await expect(visible(page, "Rascunho")).toBeVisible();

  await page.getByRole("tab", { name: /Encerrados/ }).click();
  for (const name of [
    "Sunset Session",
    "Baile de Primavera",
    "Mostra de Curtas",
    "Feira de Outono",
  ]) {
    await expect(visible(page, name)).toBeVisible();
  }

  await page.getByRole("tab", { name: /À venda/ }).click();
  if (isPhone(page)) {
    await expect(page.getByRole("searchbox", { name: "Buscar evento" })).toBeHidden();
    return;
  }
  await page.getByRole("searchbox", { name: "Buscar evento" }).fill("inverno");
  await expect(visible(page, "Festival de Inverno")).toBeVisible();
  await expect(page.getByText("Feira Criativa").filter({ visible: true })).toHaveCount(0);
});

test("shows the system loading and offers to try again when it fails", async ({ page }) => {
  await signIn(page, `failure-once~${randomUUID().slice(0, 8)}`);
  await page.goto("/producer/events");

  await expect(visible(page, "Sem conexão")).toBeVisible();
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(visible(page, "Festival de Inverno")).toBeVisible();
});

test("says what each empty tab means, and starts the first event", async ({ page }) => {
  await signIn(page, "first-event");
  await page.goto("/producer/events");

  await expect(visible(page, "Crie seu primeiro evento")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Criar evento" }).filter({ visible: true }).last(),
  ).toHaveAttribute("href", "/producer/events/new");
  await page.getByRole("tab", { name: /Rascunhos/ }).click();
  await expect(visible(page, "Nenhum rascunho")).toBeVisible();
  await page.getByRole("tab", { name: /Encerrados/ }).click();
  await expect(visible(page, "Nenhum evento encerrado")).toBeVisible();
});

test("ends the past events and opens an event from its line", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");

  await expect(
    page.getByRole("link", { name: "Festival de Inverno" }).filter({ visible: true }),
  ).toHaveAttribute("href", "/producer/events/festival-de-inverno");

  await page.getByRole("tab", { name: /Encerrados/ }).click();
  await expect(page.getByText("Encerrado", { exact: true }).filter({ visible: true })).toHaveCount(
    3,
  );
  await expect(page.getByText("Cancelado", { exact: true }).filter({ visible: true })).toHaveCount(
    1,
  );
});

test("the row menu edits, opens the page and copies the link", async ({ page, context }) => {
  await signIn(page);
  await page.goto("/producer/events");
  if (isPhone(page)) {
    // The phone opens the event from its line; the menu is the desktop's.
    await expect(page.getByRole("button", { name: /Ações de/ })).toHaveCount(0);
    return;
  }
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await page.getByRole("button", { name: "Ações de Festival de Inverno" }).click();
  await expect(page.getByRole("menuitem", { name: "Editar" })).toHaveAttribute(
    "href",
    "/producer/events/festival-de-inverno",
  );
  await expect(page.getByRole("menuitem", { name: "Ver página" })).toHaveAttribute(
    "href",
    "/e/festival-de-inverno",
  );
  await page.getByRole("menuitem", { name: "Copiar link" }).click();
  await expect(page.getByRole("menuitem", { name: "Link copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${new URL(page.url()).origin}/e/festival-de-inverno`,
  );
  await expect(page.getByRole("menu")).toBeHidden();

  // A draft has no page yet.
  await page.getByRole("tab", { name: /Rascunhos/ }).click();
  await page.getByRole("button", { name: "Ações de Noite de Jazz" }).click();
  await expect(page.getByRole("menuitem")).toHaveText(["Editar"]);
});

test("says when the search finds nothing", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer/events");
  if (isPhone(page)) {
    await expect(page.getByRole("searchbox", { name: "Buscar evento" })).toBeHidden();
    return;
  }
  await page.getByRole("searchbox", { name: "Buscar evento" }).fill("rock");
  await expect(visible(page, "Nenhum evento encontrado")).toBeVisible();
});

const receivingStates = [
  ["setup", null, "Termine a configuração para receber pelas vendas.", "Falta configurar"],
  ["verifying", "Em análise", "Seus dados estão em análise na BlindPay.", "Dados enviados"],
  ["rfi", "Pendência", "A BlindPay pediu mais informações.", "Responder pedido"],
  [
    "rejected",
    "Recusado",
    "A verificação foi recusada. Corrija os dados e envie de novo.",
    "Verificação recusada",
  ],
  ["releasing", "Aprovado", "Verificação aprovada. Liberando o recebimento…", "Liberando a conta…"],
  ["ready", "Aprovado", "Conta ativa e verificação aprovada.", "Conta ativa"],
] as const;

for (const [scenario, status, detail, short] of receivingStates) {
  test(`the profile sums up Recebimento: ${scenario}`, async ({ page }) => {
    await signIn(page, scenario);
    await page.goto("/producer/profile");
    await expect(visible(page, isPhone(page) ? short : detail)).toBeVisible();
    const badge = page.getByText(status ?? "Aprovado", { exact: true }).filter({ visible: true });
    await expect(badge).toHaveCount(status === null ? 0 : 1);
  });
}

const metric = (page: Page, name: string) =>
  page.getByRole("radiogroup", { name: "Número do gráfico" }).getByRole("radio", { name });
const choosePeriod = (page: Page, name: string) =>
  page.getByRole("radiogroup", { name: "Período" }).getByRole("radio", { name }).click();
const nextEvent = (page: Page) => page.getByRole("region", { name: "Próximo evento" });
const arch = (page: Page) => nextEvent(page).getByRole("progressbar", { name: "Vendidos" });
const lastSales = (page: Page) =>
  page.getByRole("region", { name: "Últimas vendas" }).getByRole("listitem");

test("the Painel shows the period's numbers, the next event and the last sales", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  await page.goto("/producer");

  await expect(page.getByRole("heading", { name: "Olá, Casa Fluida" })).toBeVisible();
  await expect(
    visible(page, isPhone(page) ? /· 6 ingressos hoje$/ : /vendidos hoje$/),
  ).toBeVisible();
  await expect(metric(page, "Vendas")).toContainText("21.840");
  await expect(metric(page, "Vendas")).toContainText("8%");
  await expect(metric(page, "Ingressos")).toContainText("182");
  await expect(metric(page, "Ingressos")).toContainText("12%");
  await expect(lastSales(page)).toHaveCount(4);
  await expect(lastSales(page).first()).toContainText("2 × Pista");
  await expect(lastSales(page).first()).toContainText("há 5 min");
  await expect(lastSales(page).first()).toContainText("R$ 240");

  const next = nextEvent(page);
  await expect(next.getByRole("heading", { name: "Festival de Inverno" })).toBeVisible();
  await expect(next.getByText("120 de 300")).toBeVisible();
  await expect(arch(page)).toHaveAttribute("aria-valuenow", "40");
  await next.getByRole("button", { name: "Copiar link" }).click();
  await expect(next.getByRole("button", { name: "Link copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `${new URL(page.url()).origin}/e/festival-de-inverno`,
  );
  await expect(next.getByRole("link", { name: "Ver página" })).toHaveAttribute(
    "href",
    "/e/festival-de-inverno",
  );

  // The others on sale and the drafts; the whole list is in Eventos (SPEC-015 L6).
  const others = page.getByRole("region", { name: "Outros eventos" });
  await expect(others.getByRole("listitem")).toHaveCount(2);
  await expect(others.getByRole("listitem").first()).toContainText("62 de 150");
  await expect(others.getByRole("listitem").last()).toContainText("Rascunho");
  await expect(others.getByRole("link", { name: "Noite de Jazz" })).toHaveAttribute(
    "href",
    "/producer/events/noite-de-jazz",
  );
  await expect(others.getByRole("link", { name: "Ver todos" })).toHaveAttribute(
    "href",
    "/producer/events",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("the Painel changes the period of its numbers", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer");
  await expect(metric(page, "Vendas")).toContainText("21.840");

  await choosePeriod(page, "7 dias");
  await expect(metric(page, "Vendas")).toContainText("5.096");
  await expect(plot(page).locator("[data-slot=sales-bar]")).toHaveCount(7);
});

const plot = (page: Page) => page.getByRole("slider", { name: /^(Vendas|Ingressos) por/ });
const reading = (page: Page) => page.locator("[data-slot=sales-reading]").filter({ visible: true });

test("the sales chart reads the day pointed at, and goes back to the best one", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/producer");
  await expect(reading(page)).toContainText("R$ 4.320");
  await expect(reading(page)).toContainText("36 ingressos · melhor dia");
  await expect(visible(page, "Média de R$ 728 por dia")).toBeVisible();

  const box = await plot(page).boundingBox();
  if (box === null) {
    throw new Error("The chart has no box.");
  }
  // The last day is still open.
  await page.mouse.move(box.x + box.width - 2, box.y + box.height / 2);
  await expect(reading(page)).toContainText("Hoje, até agora");
  await expect(reading(page)).toContainText("R$ 720");
  await page.mouse.move(box.x + box.width / 2, box.y - 200);
  await expect(reading(page)).toContainText("melhor dia");

  // The same by the arrows, said to a screen reader.
  await plot(page).focus();
  await page.keyboard.press("ArrowRight");
  await expect(reading(page)).toContainText("R$ 960");
  await expect(plot(page)).toHaveAttribute(
    "aria-valuetext",
    /: R\$ 960, 8 ingressos · 32% acima da média$/,
  );
  await page.keyboard.press("Home");
  await expect(plot(page)).toHaveAttribute("aria-valuenow", "0");
  await page.keyboard.press("Escape");
  await expect(reading(page)).toContainText("melhor dia");

  await visible(page, "Ver em tabela").click();
  const rows = page.getByRole("row").filter({ hasText: "R$" });
  await expect(rows.filter({ hasText: "Hoje, até agora" })).toContainText("R$ 720");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("the same chart draws the tickets", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer");
  await expect(metric(page, "Vendas")).toBeChecked();
  await expect(plot(page)).toHaveAccessibleName("Vendas por dia");

  await metric(page, "Ingressos").click();
  await expect(metric(page, "Ingressos")).toBeChecked();
  await expect(plot(page)).toHaveAccessibleName("Ingressos por dia");
  await expect(reading(page)).toContainText("36 ingressos");
  await expect(reading(page)).toContainText("R$ 4.320 · melhor dia");
  await expect(visible(page, "Média de 6,1 ingressos por dia")).toBeVisible();
  await expect(plot(page).locator("[data-slot=sales-bar]")).toHaveCount(30);
});

test("90 days of sales go by week", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer");
  const bars = () => plot(page).locator("[data-slot=sales-bar]");
  await expect(bars()).toHaveCount(30);

  await choosePeriod(page, "90 dias");
  await expect(plot(page)).toHaveAccessibleName("Vendas por semana");
  await expect(bars()).toHaveCount(13);
  await plot(page).focus();
  await page.keyboard.press("End");
  await expect(reading(page)).toContainText("Esta semana");
});

// --- The Painel live (SPEC-015 L3, L4). The tests sell in their own session of the simulated API.
const salesControl = async (page: Page, session: string, step?: "sell" | "fail" | "work") => {
  const response = await page.request.get(
    `http://localhost:3101/__test/sales/${encodeURIComponent(session)}${step === undefined ? "" : `/${step}`}`,
  );
  return ((await response.json()) as { reads: number }).reads;
};

test("a sale arrives on the open Painel by itself", async ({ page }) => {
  const session = `ready~${randomUUID().slice(0, 8)}`;
  await page.clock.install();
  await signIn(page, session);
  await page.goto("/producer");
  await expect(metric(page, "Vendas")).toContainText("21.840");
  await expect(arch(page)).toHaveAttribute("aria-valuenow", "40");

  await salesControl(page, session, "sell");
  await page.clock.runFor(31_000);
  await expect(page.locator("[data-slot=sale-added]")).toHaveText("+ R$ 240");
  await expect(reading(page)).toContainText("Hoje, até agora");
  await expect(reading(page)).toContainText("R$ 960");
  await expect(page.getByText("Nova venda: 2 × Pista, R$ 240")).toBeAttached();
  await expect(lastSales(page)).toHaveCount(4);
  await expect(lastSales(page).first()).toContainText("agora");
  await expect(lastSales(page).first()).toHaveAttribute("data-arrived", "true");
  await expect(page.locator("[data-arrived]")).toHaveCount(1);

  // Then everything is just there, and the chart goes back to the best day.
  await page.clock.runFor(4_000);
  await expect(metric(page, "Vendas")).toContainText("22.080");
  await expect(metric(page, "Ingressos")).toContainText("184");
  await expect(nextEvent(page).getByText("122 de 300")).toBeVisible();
  await expect(arch(page)).toHaveAttribute("aria-valuenow", "41");
  await expect(reading(page)).toContainText("melhor dia");
  await expect(page.locator("[data-slot=sale-added]")).toHaveCount(0);
  await expect(page.getByText(/^Novas? vendas?:/)).toHaveCount(0);
});

test("a reading that fails takes nothing from the Painel, and the next one goes on", async ({
  page,
}) => {
  const session = `ready~${randomUUID().slice(0, 8)}`;
  await page.clock.install();
  await signIn(page, session);
  await page.goto("/producer");
  await expect(metric(page, "Vendas")).toContainText("21.840");

  await salesControl(page, session, "sell");
  await salesControl(page, session, "fail");
  const failed = page.waitForResponse((response) => response.status() === 503);
  await page.clock.runFor(31_000);
  await failed;
  await expect(metric(page, "Vendas")).toContainText("21.840");
  await expect(lastSales(page)).toHaveCount(4);

  await salesControl(page, session, "work");
  await page.clock.runFor(31_000);
  await expect(page.locator("[data-slot=sale-added]")).toHaveText("+ R$ 240");
});

test("nothing is read while the Painel is out of view", async ({ page }) => {
  const session = `ready~${randomUUID().slice(0, 8)}`;
  await page.clock.install();
  await signIn(page, session);
  await page.goto("/producer");
  await expect(metric(page, "Vendas")).toContainText("21.840");
  const show = (state: "visible" | "hidden") =>
    page.evaluate((value) => {
      Object.defineProperty(document, "visibilityState", { value, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);

  await show("hidden");
  const before = await salesControl(page, session);
  await page.clock.runFor(120_000);
  expect(await salesControl(page, session)).toBe(before);

  // Back to it, the numbers are read at once.
  await salesControl(page, session, "sell");
  await show("visible");
  await page.clock.runFor(1_000);
  await expect(page.locator("[data-slot=sale-added]")).toHaveText("+ R$ 240");
});

test("with less motion asked, a sale only changes the numbers", async ({ page }) => {
  const session = `ready~${randomUUID().slice(0, 8)}`;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await signIn(page, session);
  await page.goto("/producer");
  await expect(metric(page, "Vendas")).toContainText("21.840");

  await salesControl(page, session, "sell");
  await page.clock.runFor(31_000);
  await expect(metric(page, "Vendas")).toContainText("22.080");
  await expect(lastSales(page).first()).toHaveAttribute("data-arrived", "true");
  // No number on its way, no line lit, no bar rising: nothing of the Painel is animated.
  expect(
    await page.evaluate(
      () =>
        document.getAnimations().filter((animation) => animation.playState === "running").length,
    ),
  ).toBe(0);
});

test("the Painel welcomes the ready producer once", async ({ page }) => {
  await signIn(page);
  await page.goto("/producer");

  await expect(visible(page, "Tudo pronto para vender")).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByText("Tudo pronto para vender")).toHaveCount(0);
  await page.reload();
  await expect(visible(page, "21.840")).toBeVisible();
  await expect(page.getByText("Tudo pronto para vender")).toHaveCount(0);
});

test("the Painel of a producer without events yet", async ({ page }) => {
  await signIn(page, "first-event");
  await page.goto("/producer");

  const overview = page.getByRole("region", { name: "Visão geral" });
  await expect(overview.getByRole("heading", { name: "Crie seu primeiro evento" })).toBeVisible();
  await expect(overview.getByRole("link", { name: "Criar evento" })).toHaveAttribute(
    "href",
    "/producer/events/new",
  );
  // Nothing to choose, and nothing else to show, before the first sale.
  await expect(page.getByRole("radiogroup", { name: "Período" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Últimas vendas" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: /eventos|Rascunhos/ })).toHaveCount(0);
});

test("the Painel leads to the first sale: publish the draft, then share the link", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, "drafts-only");
  await page.goto("/producer");
  await expect(page.getByRole("heading", { name: "A primeira venda aparece aqui" })).toBeVisible();
  await expect(visible(page, "Publique seu evento para começar a vender.")).toBeVisible();
  const draft = page.getByRole("region", { name: "Seu rascunho" });
  await expect(draft.getByRole("link", { name: "Continuar" })).toHaveAttribute(
    "href",
    "/producer/events/noite-de-jazz",
  );
  await expect(page.getByRole("region", { name: "Últimas vendas" })).toHaveCount(0);

  await signIn(page, "unsold");
  await page.goto("/producer");
  await page.getByRole("button", { name: "Copiar link do evento" }).click();
  await expect(
    page.getByRole("region", { name: "Visão geral" }).getByRole("button", { name: "Link copiado" }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
    /\/e\/festival-de-inverno$/,
  );
  await expect(arch(page)).toHaveAttribute("aria-valuenow", "0");
  await expect(visible(page, "Nenhuma ainda. Cada venda entra aqui na hora.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Rascunhos" })).toBeVisible();
});

test("the first sale puts the chart in the place of the invitation", async ({ page }) => {
  const session = `unsold~${randomUUID().slice(0, 8)}`;
  await page.clock.install();
  await signIn(page, session);
  await page.goto("/producer");
  await expect(page.getByRole("heading", { name: "A primeira venda aparece aqui" })).toBeVisible();

  await salesControl(page, session, "sell");
  await page.clock.runFor(31_000);
  await expect(page.getByRole("heading", { name: "A primeira venda aparece aqui" })).toHaveCount(0);
  await expect(reading(page)).toContainText("Hoje, até agora");
  await expect(lastSales(page)).toHaveCount(1);
  await expect(page.getByRole("radiogroup", { name: "Período" })).toBeVisible();
});

test("a producer whose events are all over is led to the next one", async ({ page }) => {
  await signIn(page, "ended-unsold");
  await page.goto("/producer");
  await expect(page.getByRole("heading", { name: "Crie o próximo evento" })).toBeVisible();
});

test("the Painel pauses the sales while a request for information is open", async ({ page }) => {
  await signIn(page, "rfi");
  await page.goto("/producer");

  await expect(visible(page, "Vendas pausadas")).toBeVisible();
  await expect(nextEvent(page).getByText("Vendas pausadas")).toBeVisible();
  await expect(page.getByRole("link", { name: "Responder agora" })).toHaveAttribute(
    "href",
    "/producer/receiving",
  );
});

test("the Painel warns about a request that lets the sales go on", async ({ page }) => {
  await signIn(page, "approved-rfi");
  await page.goto("/producer");

  await expect(visible(page, "A BlindPay pediu informações")).toBeVisible();
  await expect(visible(page, /Responda até 3 de novembro\./)).toBeVisible();
});

test("the Painel shows the setup until the producer can sell", async ({ page }) => {
  await signIn(page, "setup");
  await page.goto("/producer");

  const setup = page.getByRole("region", { name: "Configuração" });
  await expect(
    setup.getByRole("heading", { name: "Termine a configuração para vender" }),
  ).toBeVisible();
  await expect(setup.getByRole("progressbar", { name: "Configuração" })).toHaveAttribute(
    "aria-valuetext",
    "1 de 5 etapas",
  );
  // The steps as Configuração pendente (298:3589, 298:4040) has them, one button for the one of now.
  await expect(setup.getByRole("listitem")).toHaveCount(5);
  await expect(setup.getByRole("listitem").nth(1)).toHaveAttribute("aria-current", "step");
  await expect(setup.getByRole("listitem").nth(1)).toContainText("Agora");
  await expect(setup.getByRole("listitem").last()).toContainText("Depois do envio");
  await expect(setup.getByRole("link")).toHaveCount(1);
  await expect(setup.getByRole("link", { name: "Continuar" })).toHaveAttribute(
    "href",
    "/producer/receiving",
  );
  await expect(
    page.getByRole("region", { name: "Seu rascunho" }).getByRole("link", { name: "Criar outro" }),
  ).toHaveAttribute("href", "/producer/events/new");
  // No numbers before the producer can sell.
  await expect(page.getByRole("radiogroup", { name: "Período" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Visão geral" })).toHaveCount(0);
});
