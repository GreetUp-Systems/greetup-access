import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

// The participants of an event (SPEC-012 §6), 120 tickets of the simulated door.
const eventId = "d0000000-0000-4000-8000-000000000001";
const tomorrowId = "d0000000-0000-4000-8000-000000000003";
const overId = "d0000000-0000-4000-8000-000000000004";
const api = "http://localhost:3101/api";
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

/** 21h42 of October 12 in Brasília: the festival started 42 minutes ago. */
const tonight = new Date("2026-10-13T00:42:00.000Z");

async function open(page: Page, scenario = "door-open", id = eventId): Promise<string> {
  const session = `${scenario}~${randomUUID()}`;
  await page.clock.setFixedTime(tonight);
  await page.addInitScript(
    (value) => window.localStorage.setItem("access-e2e-session", value),
    session,
  );
  await page.goto(`/producer/events/${id}/participants`);
  await expect(page.getByRole("heading", { level: 1, name: "Participantes" })).toBeVisible();
  return session;
}

const list = (page: Page) => page.getByRole("region", { name: "Participantes" });
const people = (page: Page) => list(page).getByRole("button", { name: /AX-|Sendo emitido/ });
const search = (page: Page) => page.getByRole("textbox", { name: "Buscar participante" });
const entry = (page: Page, name: RegExp) =>
  page.getByRole("radiogroup", { name: "Entrada" }).getByRole("radio", { name });

async function expectNoScroll(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

test("the event leads to its list, and the list back to the event", async ({ page }) => {
  await page.clock.setFixedTime(tonight);
  await page.addInitScript(
    (value) => window.localStorage.setItem("access-e2e-session", value),
    `events~${randomUUID()}`,
  );
  await page.goto("/producer/events");
  await page.getByRole("link", { name: "Festival de Inverno" }).filter({ visible: true }).click();
  await page
    .getByRole("link", { name: /^Participantes/ })
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(/\/producer\/events\/[^/]+\/participants$/);
  await expect(page).toHaveTitle("Participantes · Access");
  await page.getByRole("link", { name: "Festival de Inverno" }).click();
  await expect(page).toHaveURL(/\/producer\/events\/[^/]+$/);
});

test("lists everyone by name, with the entry, and the rest as the end gets near", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByText("120 ingressos vendidos · Hoje, 21h")).toBeVisible();
  await expect(people(page).first()).toContainText("Alice Bandeira");
  await expect(people(page).first()).toContainText("Entrou às");
  await expect(entry(page, /Entraram/)).toHaveAccessibleName("Entraram 38");
  await expect(entry(page, /Não entraram/)).toHaveAccessibleName("Não entraram 82");
  await expectNoScroll(page);
  await expect(async () => {
    await page.mouse.wheel(0, 4_000);
    await expect(people(page)).toHaveCount(120, { timeout: 500 });
  }).toPass();
  await expect(people(page).last()).toContainText("comprador.antigo@example.com");
  await expect(list(page).getByText("Sendo emitido").first()).toBeAttached();
});

test("searches by name without accents, by e-mail and by code, and marks what it found", async ({
  page,
}) => {
  await open(page);
  await search(page).fill("santana eri");
  await expect(people(page)).toHaveCount(1);
  await expect(people(page)).toContainText("Érica Santana");
  await expect(list(page).locator("mark").first()).toHaveText("Éri");
  await search(page).fill("AX-0024");
  await expect(people(page)).toHaveCount(1);
  await expect(people(page)).toContainText("João Pedro Teixeira");
  await search(page).fill("ninguem assim");
  await expect(page.getByText("Ninguém com “ninguem assim”")).toBeVisible();
  await page.getByRole("button", { name: "Limpar busca e filtros" }).click();
  await expect(search(page)).toHaveValue("");
  await expect(people(page)).toHaveCount(50);
});

test("filters by entry and by type, and the counts follow", async ({ page }) => {
  await open(page);
  await entry(page, /Não entraram/).click();
  await expect(people(page).first()).toContainText("Não entrou");
  await page.getByRole("button", { name: "Tipo de ingresso: Todos os tipos" }).click();
  await page.getByRole("menuitemradio", { name: /Camarote/ }).click();
  await expect(page.getByRole("button", { name: "Tipo de ingresso: Camarote" })).toBeVisible();
  await expect(entry(page, /Todos/)).toHaveAccessibleName("Todos 30");
  await expect(people(page)).toHaveCount(21);
  for (const row of await people(page).all()) {
    await expect(row).toContainText("Camarote");
  }
});

test("opens a person, with the e-mail and the code to copy", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page);
  await search(page).fill("andre guerra");
  await expect(people(page)).toHaveCount(1);
  await people(page).first().click();
  const person = page.getByRole("dialog", { name: "André Guerra" });
  await expect(person).toContainText(/Entrou às \d\d:\d\d/);
  await expect(person).toContainText("andre.guerra@example.com");
  await expect(person).toContainText("•••.595.411-••");
  await person.getByRole("button", { name: "Copiar e-mail" }).click();
  await expect(person.getByText("Copiado")).toBeAttached();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "andre.guerra@example.com",
  );
  await page.keyboard.press("Escape");
  await expect(person).toBeHidden();
});

test("exports what is on the screen, with the name of the event", async ({ page }) => {
  await open(page);
  await entry(page, /Entraram/)
    .first()
    .click();
  await search(page).fill("alice");
  await expect(entry(page, /Todos/)).toHaveAccessibleName("Todos 4");
  await page.getByRole("button", { name: "Exportar lista" }).filter({ visible: true }).click();
  const window = page.getByRole("dialog", { name: "Exportar lista" });
  await expect(window).toContainText("2 participantes, só quem entrou, busca “alice”");
  await expect(window).toContainText("CPF com parte oculta");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    window.getByRole("button", { name: "Baixar arquivo" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(`participantes-${eventId}.csv`);
  const lines = (await readFile(await download.path(), "utf8")).trim().split("\r\n");
  expect(lines).toHaveLength(3);
  await expect(window).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "Lista exportada" })).toBeAttached();
});

test("who has just gone in appears without a touch", async ({ page, request }) => {
  const session = await open(page);
  await search(page).fill("AX-0077");
  await expect(people(page)).toHaveCount(1);
  await expect(people(page)).toContainText("Não entrou");
  await request.post(`${api}/events/${eventId}/check-ins`, {
    headers: { Authorization: `Bearer e2e-session-token:${session}` },
    data: { attemptId: randomUUID(), code: "AX-0077" },
  });
  await expect(people(page)).toContainText(/Entrou às/, { timeout: 8_000 });
  await expect(entry(page, /Entraram/).first()).toHaveAccessibleName("Entraram 1");
});

test("before the door there is no entry to tell, and after it they did not come", async ({
  page,
}) => {
  await open(page, "door-before", tomorrowId);
  await expect(people(page)).toHaveCount(50);
  await expect(page.getByRole("radiogroup", { name: "Entrada" })).toHaveCount(0);
  await expect(list(page).getByText("Não entrou")).toHaveCount(0);

  await open(page, "door-after", overId);
  await expect(entry(page, /Não vieram/)).toHaveAccessibleName("Não vieram 9");
});

test("an event without sales offers its link, and a cancelled one keeps its list", async ({
  page,
}) => {
  await open(page, "list-empty", tomorrowId);
  await expect(page.getByText("A lista começa na primeira venda")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar link do evento" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Exportar lista" })).toHaveCount(0);

  await open(page, "list-cancelled", tomorrowId);
  await expect(people(page)).toHaveCount(50);
  await expect(page.getByRole("radiogroup", { name: "Entrada" })).toHaveCount(0);
});

test("a failure offers to try again, in the list and in the file", async ({ page }) => {
  await open(page, "list-down");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(people(page)).toHaveCount(50);

  await open(page, "file-down");
  await page.getByRole("button", { name: "Exportar lista" }).filter({ visible: true }).click();
  const button = page.getByRole("button", { name: "Baixar arquivo" });
  await button.click();
  await expect(page.getByText("Não conseguimos gerar o arquivo.")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), button.click()]);
  expect(download.suggestedFilename()).toContain("participantes-");
});

test("an event of someone else goes back to Eventos", async ({ page }) => {
  await page.addInitScript(
    (value) => window.localStorage.setItem("access-e2e-session", value),
    `door-open~${randomUUID()}`,
  );
  await page.goto(`/producer/events/${randomUUID()}/participants`);
  await expect(page).toHaveURL(/\/producer\/events$/);
});

test("the keyboard opens a person and comes back to the same row", async ({ page }) => {
  await open(page);
  await expect(people(page)).toHaveCount(50);
  await people(page).nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: /^Ana |^Alice / })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(people(page).nth(1)).toBeFocused();
});

test("the phone keeps the tabs, and the desktop shows the columns", async ({ page }) => {
  await open(page);
  await expect(people(page)).toHaveCount(50);
  if (isPhone(page)) {
    await expect(page.getByRole("navigation", { name: "Navegação" })).toBeVisible();
    await expect(list(page).getByText("Titular", { exact: true })).toBeHidden();
  } else {
    await expect(list(page).getByText("Titular", { exact: true })).toBeVisible();
    await expect(people(page).first()).toContainText("alice.bandeira@example.com");
  }
});
