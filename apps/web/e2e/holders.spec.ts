import { expect, test } from "@playwright/test";

import {
  fill,
  isPhone,
  openScenarios,
  people,
  primaryAction,
  toHolders,
  toReview,
  visible,
} from "./buying";

// Who uses each ticket, before the payment (SPEC-019 19B), against the simulated API.

test("asks for each ticket in turn, with the name on it as it is typed", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Pista", 3);
  const first = page.getByRole("group", { name: "Ingresso 1" });
  const second = page.getByRole("group", { name: "Ingresso 2" });
  await expect(
    page.getByRole("timer", { name: "Tempo da reserva" }).filter({ visible: true }),
  ).toHaveText(/^(10:00|9:\d\d)$/);

  // Nothing typed: each field says what it needs, and the first one gets the focus.
  await primaryAction(page, "Próximo ingresso").click();
  await expect(visible(page, "Digite o nome.")).toBeVisible();
  await expect(visible(page, "Digite o sobrenome.")).toBeVisible();
  await expect(visible(page, "Confira o e-mail.")).toBeVisible();
  const name = page.getByRole("textbox", { name: "Nome", exact: true });
  await expect(name).toBeFocused();

  await name.fill("MARINA 2");
  await expect(page.getByText("Digite o nome.")).toHaveCount(0);
  await expect(first).toContainText("MARINA 2");
  await fill(page, { Sobrenome: "dos santos", "E-mail": "marina@example.com" });
  await primaryAction(page, "Próximo ingresso").click();
  await expect(visible(page, "Use só letras, como no documento.")).toBeVisible();
  await name.fill("MARINA");
  // Enter goes on, as the button does.
  await name.press("Enter");

  // The next ticket opens with its first field ready to type; the first one keeps its name, tidied.
  await expect(first).toContainText("Marina dos Santos");
  await expect(first).toContainText("marina@example.com");
  await expect(name).toBeFocused();
  await expect(name).toHaveValue("");
  await fill(page, people[1]);
  await expect(second).toContainText("João Pedro Teixeira");
  await primaryAction(page, "Próximo ingresso").click();

  // Back to one that is ready, and forward again: only the missing ones are left.
  await page.getByRole("button", { name: "Editar o ingresso 1, Marina dos Santos" }).click();
  await fill(page, { Sobrenome: "Alves" });
  await primaryAction(page, "Próximo ingresso").click();
  await fill(page, people[2]);
  await primaryAction(page, "Revisar pedido").click();

  const listed = page
    .getByRole("region")
    .or(page.locator("section"))
    .filter({ hasText: "Titulares" })
    .first();
  for (const text of ["Marina Alves", "João Pedro Teixeira", "Ana Sá", "ana@example.com"]) {
    await expect(listed).toContainText(text);
  }
  await expect(visible(page, "Os 3 ingressos ficam salvos nessa conta")).toBeVisible();
  // They are saved: the review comes back as it was.
  await page.reload();
  await expect(visible(page, "João Pedro Teixeira")).toBeVisible();
  await expect(primaryAction(page, "Gerar Pix")).toBeVisible();
});

test("one of them is of who buys, with the account's data", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Pista", 2);
  const mine = page.getByRole("switch", { name: "Este é meu" });

  await mine.click();
  await expect(mine).toBeChecked();
  await expect(page.getByRole("textbox", { name: "Nome", exact: true })).toHaveValue("Marina");
  await expect(page.getByRole("textbox", { name: "Sobrenome" })).toHaveValue("Alves");
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue("comprador@example.com");
  await primaryAction(page, "Próximo ingresso").click();
  // Only one is.
  await expect(mine).toHaveCount(0);

  await page.getByRole("button", { name: /^Editar o ingresso 1/ }).click();
  await mine.click();
  await expect(page.getByRole("textbox", { name: "E-mail" })).toHaveValue("");
});

test("the review sends back to the ticket to correct, and to the event from there", async ({
  page,
}) => {
  await openScenarios(page);
  await toReview(page, "Pista", 2);

  await page.getByRole("button", { name: "Editar o ingresso 2, João Pedro Teixeira" }).click();
  await expect(page.getByRole("textbox", { name: "Nome", exact: true })).toHaveValue("João Pedro");
  await fill(page, { Nome: "Bruno" });
  await primaryAction(page, "Revisar pedido").click();
  await expect(visible(page, "Bruno Teixeira")).toBeVisible();

  await primaryAction(page, "Voltar aos titulares").click();
  await expect(page.getByRole("heading", { name: "Quem vai usar cada ingresso?" })).toBeVisible();
  // Who buys is told where the data goes (SPEC-012 P2).
  await expect(page.getByText(/^O organizador recebe esses dados/)).toBeVisible();
  await primaryAction(page, "Voltar ao evento").click();
  await expect(page).toHaveURL(/\/e\/festival-de-cenarios-/);
});

test("an event that asks for the CPF takes each one once", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Com CPF", 2);
  const document = page.getByRole("textbox", { name: "CPF" });

  await fill(page, { ...people[0], CPF: "52998224724" });
  await expect(document).toHaveValue("529.982.247-24");
  await primaryAction(page, "Próximo ingresso").click();
  await expect(visible(page, "CPF inválido. Confira os números.")).toBeVisible();
  await expect(document).toBeFocused();
  await document.fill("52998224725");
  await primaryAction(page, "Próximo ingresso").click();

  await fill(page, { ...people[1], CPF: "529.982.247-25" });
  await primaryAction(page, "Revisar pedido").click();
  await expect(visible(page, "Este CPF já está em outro ingresso.")).toBeVisible();

  // Someone else's order already has this one: only the API knows, and the ticket opens again.
  await document.fill("111.444.777-35");
  await primaryAction(page, "Revisar pedido").click();
  await expect(visible(page, "Este CPF já está em outro ingresso.")).toBeVisible();
  await document.fill("123.456.789-09");
  await primaryAction(page, "Revisar pedido").click();
  await expect(visible(page, "marina@example.com · CPF •••.982.247-••")).toBeVisible();
  await expect(page.getByText("52998224725")).toHaveCount(0);
});

test("a reservation that ended is made again with what was typed", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Setor A", 2);
  const first = page.url();
  await fill(page, people[0]);
  await primaryAction(page, "Próximo ingresso").click();
  await fill(page, people[1]);
  await primaryAction(page, "Revisar pedido").click();

  await expect(visible(page, "Marina Alves")).toBeVisible();
  await expect(primaryAction(page, "Gerar Pix")).toBeVisible();
  expect(page.url()).not.toBe(first);
  await primaryAction(page, "Gerar Pix").click();
  await expect(page.getByRole("region", { name: "Pague com Pix" })).toBeVisible();
});

test("when it ended and the tickets are gone, the screen says so", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Setor B");
  await fill(page, people[0]);
  await primaryAction(page, "Revisar pedido").click();

  await expect(visible(page, /acabaram depois que a sua reserva venceu/)).toBeVisible();
  await primaryAction(page, "Escolher outro ingresso").click();
  await expect(page).toHaveURL(/\/e\/festival-de-cenarios-/);
});

test("without connection, nothing typed is lost", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Setor C");
  await fill(page, people[0]);
  await primaryAction(page, "Revisar pedido").click();

  await expect(visible(page, "Sem conexão")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Nome", exact: true })).toHaveValue("Marina");
  await primaryAction(page, "Tentar de novo").click();
  await expect(primaryAction(page, "Gerar Pix")).toBeVisible();
});

test("the end of the reservation is told while the person fills in", async ({ page }) => {
  await openScenarios(page);
  await toHolders(page, "Setor D");

  await expect(visible(page, "O tempo da reserva acabou")).toBeVisible();
  await expect(
    page.getByRole("timer", { name: "Tempo da reserva" }).filter({ visible: true }),
  ).toHaveText("0:00");
  // One ticket: the words are of one.
  await expect(page.getByRole("heading", { name: "Quem vai usar o ingresso?" })).toBeVisible();
  const sideScroll = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(sideScroll).toBe(0);
  if (isPhone(page)) {
    // The action is in reach without scrolling.
    await expect(primaryAction(page, "Revisar pedido")).toBeInViewport();
  }
});
