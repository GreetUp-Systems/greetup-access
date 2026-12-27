import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

// What the tests of the purchase share: a scenario event of their own (e2e/mock-api.mjs), signed in
// through the test session, the choice of the ticket and who uses each one.

export const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

export async function openScenarios(page: Page): Promise<void> {
  await page.addInitScript(() => window.localStorage.setItem("access-e2e-session", "1"));
  await page.goto(`/e/festival-de-cenarios-${randomUUID().slice(0, 8)}`);
  // The header shows the account once the test session is on (SPEC-016 S2, S19).
  await expect(
    isPhone(page)
      ? page.getByRole("button", { name: "Conta" })
      : page.getByRole("button", { name: "Menu da conta" }),
  ).toBeVisible();
}

export function chooser(page: Page) {
  return isPhone(page)
    ? page.getByRole("dialog", { name: "Escolha seu ingresso" })
    : page.getByRole("complementary").getByRole("region", { name: "Comprar ingresso" });
}

export async function choose(page: Page, ticketType: string, quantity = 1): Promise<void> {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Comprar ingresso" }).click();
  }
  const panel = chooser(page);
  await panel.getByRole("radio", { name: new RegExp(ticketType) }).click();
  for (let count = 1; count < quantity; count += 1) {
    await panel.getByRole("button", { name: "Aumentar a quantidade" }).click();
  }
}

export function continueButton(page: Page) {
  return chooser(page).getByRole("button", {
    name: isPhone(page) ? "Continuar" : "Comprar ingresso",
  });
}

export const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

export function primaryAction(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name }).filter({ visible: true });
}

/** From the event to who uses each ticket. */
export async function toHolders(page: Page, ticketType: string, quantity = 1): Promise<void> {
  await choose(page, ticketType, quantity);
  await continueButton(page).click();
  await expect(page).toHaveURL(/\/checkout\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: /^Quem vai usar/ })).toBeVisible();
}

export const people = [
  { Nome: "Marina", Sobrenome: "Alves", "E-mail": "marina@example.com" },
  { Nome: "João Pedro", Sobrenome: "Teixeira", "E-mail": "joao@example.com" },
  { Nome: "Ana", Sobrenome: "Sá", "E-mail": "ana@example.com" },
] as const;

/** Types in the open ticket. */
export async function fill(page: Page, values: Record<string, string>): Promise<void> {
  for (const [label, value] of Object.entries(values)) {
    await page.getByRole("textbox", { name: label, exact: true }).fill(value);
  }
}

/** From the event to the review, with a person in each ticket. */
export async function toReview(page: Page, ticketType: string, quantity = 1): Promise<void> {
  await toHolders(page, ticketType, quantity);
  for (let index = 0; index < quantity; index += 1) {
    await fill(page, people[index % people.length]!);
    await primaryAction(page, index + 1 < quantity ? "Próximo ingresso" : "Revisar pedido").click();
  }
  await expect(primaryAction(page, "Gerar Pix")).toBeVisible();
}
