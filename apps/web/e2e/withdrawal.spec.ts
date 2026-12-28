import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

// The producer's balance and withdrawal by Pix (SPEC-011 11B), signed in through the test session as the
// producer of a scenario of the simulated API (e2e/mock-api.mjs).

/** A scenario with its own money, so tests running side by side never share a state. */
async function open(page: Page, scenario: string, path = "/producer/receiving"): Promise<void> {
  await page.addInitScript(
    (value) => window.localStorage.setItem("access-e2e-session", value),
    `${scenario}~${randomUUID().slice(0, 8)}`,
  );
  await page.goto(path);
}

const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name }).filter({ visible: true });
const link = (page: Page, name: string) =>
  page.getByRole("link", { name }).filter({ visible: true });
const balance = (page: Page) => page.getByRole("region", { name: "Saldo", exact: true });
const withdrawals = (page: Page) => page.getByRole("region", { name: "Saques" });
const amount = (page: Page) => page.getByLabel("Quanto você quer receber?");
const summary = (page: Page) => page.getByRole("region", { name: "Resumo" });
const notice = (page: Page, title: string) =>
  page.locator('[data-slot="alert"]').filter({ hasText: title });
const withdrawPath = "/producer/receiving/withdraw";
// The scene reads the withdrawal every 3 s, and the simulated one moves a step at each reading.
const onItsWay = { timeout: 15_000 };

test.describe("Saldo", () => {
  test("the money in reais, the digital dollars under it and the withdrawals", async ({ page }) => {
    await open(page, "ready");
    await expect(balance(page)).toContainText("R$ 926,91");
    await expect(balance(page)).toContainText("163,24 em dólar digital");
    await expect(balance(page)).toContainText("CPF •••.982.247-••");
    await expect(withdrawals(page).getByRole("listitem")).toHaveCount(2);
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("R$ 420,00");
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("Pago");
    await expect(
      page.getByRole("region", { name: "Seu dinheiro fica em dólar digital" }),
    ).toContainText("R$ 5,68");
    await expect(link(page, "Sacar por Pix")).toHaveAttribute("href", withdrawPath);
    await expect(page.getByRole("region", { name: "Etapas" })).toHaveCount(0);
  });

  test("before the first sale there is nothing to withdraw", async ({ page }) => {
    await open(page, "money-empty");
    await expect(balance(page)).toContainText("R$ 0,00");
    await expect(balance(page)).toContainText("O dinheiro da primeira venda aparece aqui.");
    await expect(button(page, "Sacar por Pix")).toBeDisabled();
    await expect(withdrawals(page)).toContainText("Você ainda não sacou.");
    // Nor by the address.
    await page.goto(withdrawPath);
    await expect(page).toHaveURL(/\/producer\/receiving$/);
  });

  test("below the minimum, what is missing", async ({ page }) => {
    await open(page, "money-low");
    await expect(balance(page)).toContainText("Falta pouco");
    await expect(balance(page)).toContainText("O saque mínimo é de US$ 10, hoje R$ 56,79");
    await expect(button(page, "Sacar por Pix")).toBeDisabled();
  });

  test("without a rate, the dollars and no invented value", async ({ page }) => {
    await open(page, "money-no-rate");
    await expect(balance(page)).toContainText("US$ 163,24");
    await expect(balance(page)).toContainText("Em reais assim que a cotação voltar.");
    await expect(balance(page)).not.toContainText("R$ ");
  });

  test("a failure to read it is never a zero", async ({ page }) => {
    let failing = true;
    await page.route("**/api/producers/me/balance", (route) =>
      failing
        ? route.fulfill({
            status: 503,
            headers: { "Access-Control-Allow-Origin": "*" },
            json: { code: "balance_unavailable", message: "" },
          })
        : route.fallback(),
    );
    await open(page, "ready");
    const failure = notice(page, "Não deu para carregar seu saldo");
    await expect(failure).toContainText("Seu dinheiro continua na sua conta.");
    await expect(balance(page)).toHaveCount(0);
    failing = false;
    await failure.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(balance(page)).toContainText("R$ 926,91");
  });

  test("a Pix the bank refused asks for another one", async ({ page }) => {
    await open(page, "money-returned");
    const refused = notice(page, "O banco não aceitou seu Pix de R$ 500,00");
    await expect(refused).toContainText("Confira se o seu CPF está cadastrado como chave Pix");
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("Devolvido");
    await refused.getByRole("link", { name: "Sacar de novo" }).click();
    await expect(page).toHaveURL(new RegExp(`${withdrawPath}$`));
  });

  test("money that stayed with BlindPay has its code to copy", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await open(page, "money-failed");
    const unfinished = notice(page, "Seu saque de R$ 500,00 não foi concluído");
    await expect(unfinished).toContainText("não volta sozinho");
    await unfinished.getByRole("button", { name: "Copiar código" }).click();
    await expect(unfinished.getByRole("button", { name: "Código copiado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("po_pQ36Q4lwqan0");
  });

  test("a withdrawal BlindPay is checking is in the list", async ({ page }) => {
    await open(page, "money-review");
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("Em análise");
  });

  test("a request of BlindPay pauses the withdrawals, and the money stays in sight", async ({
    page,
  }) => {
    await open(page, "money-paused");
    const paused = notice(page, "Saques pausados");
    await expect(paused).toContainText("Responda até 3 de novembro para voltar a sacar.");
    await expect(balance(page)).toContainText("R$ 926,91");
    await expect(button(page, "Sacar por Pix")).toBeDisabled();
    await paused.getByRole("button", { name: "Responder" }).click();
    await expect(page).toHaveURL(/\/producer\/receiving\/rfi$/);
  });

  test("an approved account keeps withdrawing while a request is open", async ({ page }) => {
    await open(page, "approved-rfi");
    await expect(notice(page, "A BlindPay pediu mais informações")).toContainText(
      "As vendas e os saques continuam enquanto isso.",
    );
    await expect(link(page, "Sacar por Pix")).toBeVisible();
  });
});

test.describe("Sacar", () => {
  test("the first time: the CPF, the amount, the Pix, and the balance that is left", async ({
    page,
  }) => {
    await open(page, "money-new");
    await expect(balance(page)).toContainText("Você confirma o CPF no primeiro saque");
    await link(page, "Sacar por Pix").click();

    await expect(page.getByRole("heading", { name: "Confirme seu CPF", level: 1 })).toBeVisible();
    const cpf = page.getByLabel("CPF", { exact: true });
    await cpf.fill("52998224726");
    await expect(visible(page, "CPF inválido. Confira os números.")).toBeVisible();
    await expect(button(page, "Continuar")).toBeDisabled();
    await cpf.fill("11144477735");
    await button(page, "Continuar").click();
    await expect(visible(page, "Este não é o CPF da sua verificação.")).toBeVisible();
    await cpf.fill("52998224725");
    await expect(cpf).toHaveValue("529.982.247-25");
    await cpf.press("Enter");

    await expect(page.getByRole("heading", { name: "Sacar por Pix", level: 1 })).toBeVisible();
    await expect(button(page, "Sacar")).toHaveCount(2);
    await amount(page).pressSequentially("50000");
    await expect(amount(page)).toHaveValue("500,00");
    await expect(summary(page)).toContainText("R$ 501,10");
    await expect(summary(page)).toContainText("em dólar digital");
    await expect(visible(page, /Valor garantido por 4:/)).toBeVisible();
    await button(page, "Sacar R$ 500,00").click();

    await expect(page.getByRole("heading", { name: "Seu Pix está a caminho" })).toBeVisible();
    await expect(page).toHaveURL(/\?saque=/);
    await expect(page.getByRole("heading", { name: "Pix enviado" })).toBeVisible(onItsWay);
    await expect(page.getByRole("progressbar", { name: "Andamento do saque" })).toHaveAttribute(
      "aria-valuetext",
      "3 de 3 etapas prontas",
    );
    await expect(visible(page, "CPF •••.982.247-••")).toBeVisible();
    await link(page, "Voltar ao recebimento").click();
    await expect(balance(page)).toContainText("R$ 425,");
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("R$ 500,00");
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("Hoje");
  });

  test("everything: the amount is the one BlindPay answered", async ({ page }) => {
    await open(page, "ready", withdrawPath);
    await button(page, "Sacar tudo").click();
    await expect(amount(page)).toHaveValue("925,42");
    await expect(summary(page)).toContainText("163,24 em dólar digital");
    await expect(button(page, "Sacar R$ 925,42")).toBeEnabled();
    // Typing again leaves "tudo".
    await amount(page).fill("30000");
    await expect(button(page, "Sacar R$ 300,00")).toBeEnabled();
  });

  test("more than there is, and less than the minimum", async ({ page }) => {
    await open(page, "ready", withdrawPath);
    await amount(page).fill("95000");
    await expect(visible(page, "Você pode receber até R$ 925,42")).toBeVisible();
    await expect(amount(page)).toHaveAttribute("aria-invalid", "true");
    await amount(page).fill("1000");
    await expect(visible(page, "O mínimo é US$ 10, hoje R$ 56,79")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Sacar$/ }).first()).toBeDisabled();
  });

  test("typing asks for one quote, not one for each digit", async ({ page }) => {
    let quotes = 0;
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/producers/me/withdrawals")) {
        quotes += 1;
      }
    });
    await open(page, "ready", withdrawPath);
    await amount(page).pressSequentially("50000", { delay: 40 });
    await expect(button(page, "Sacar R$ 500,00")).toBeEnabled();
    expect(quotes).toBe(1);
  });

  test("a quote that ended is asked again, and nothing goes by itself", async ({ page }) => {
    await open(page, "money-stale", withdrawPath);
    await amount(page).fill("50000");
    await button(page, "Sacar R$ 500,00").click();
    await expect(notice(page, "A cotação mudou")).toContainText("Nada saiu do seu saldo.");
    await expect(page).toHaveURL(new RegExp(`${withdrawPath}$`));
    await button(page, "Sacar R$ 500,00").click();
    await expect(page.getByRole("heading", { name: "Pix enviado" })).toBeVisible(onItsWay);
  });

  test("an answer that got lost is followed, not asked again", async ({ page }) => {
    let signatures = 0;
    page.on("request", (request) => {
      signatures += request.method() === "POST" && request.url().endsWith("/signature") ? 1 : 0;
    });
    await open(page, "money-lost", withdrawPath);
    await amount(page).fill("50000");
    await button(page, "Sacar R$ 500,00").click();
    await expect(page.getByRole("heading", { name: "Pix enviado" })).toBeVisible(onItsWay);
    expect(signatures).toBe(1);
  });

  test("a withdrawal BlindPay refused says that nothing left", async ({ page }) => {
    await open(page, "money-refused", withdrawPath);
    await amount(page).fill("50000");
    await button(page, "Sacar R$ 500,00").click();
    await expect(notice(page, "O saque não foi enviado")).toContainText("Nada saiu do seu saldo.");
    await expect(button(page, "Sacar R$ 500,00")).toBeEnabled();
  });

  test("a Pix the bank refuses on the way goes back to the Recebimento", async ({ page }) => {
    await open(page, "money-bounced", withdrawPath);
    await amount(page).fill("50000");
    await button(page, "Sacar R$ 500,00").click();
    await expect(notice(page, "O banco não aceitou seu Pix de R$ 500,00")).toBeVisible(onItsWay);
    await expect(page).toHaveURL(/\/producer\/receiving$/);
    await expect(balance(page)).toContainText("R$ 926,91");
  });

  test("a withdrawal in review can be left alone, and a reload keeps following it", async ({
    page,
  }) => {
    await open(page, "money-held", withdrawPath);
    await amount(page).fill("50000");
    await button(page, "Sacar R$ 500,00").click();
    await expect(page.getByRole("heading", { name: "Seu saque está em análise" })).toBeVisible(
      onItsWay,
    );
    await page.reload();
    await expect(page.getByRole("heading", { name: "Seu saque está em análise" })).toBeVisible();
    await link(page, "Voltar ao recebimento").click();
    await expect(withdrawals(page).getByRole("listitem").first()).toContainText("Em análise");
  });

  test("BlindPay not answering the quote offers to try again", async ({ page }) => {
    await open(page, "money-quote-failure", withdrawPath);
    await amount(page).fill("50000");
    const failure = notice(page, "Não deu para calcular o saque");
    await failure.getByRole("button", { name: "Tentar de novo" }).click();
    await expect(button(page, "Sacar R$ 500,00")).toBeEnabled();
    await expect(failure).toHaveCount(0);
  });

  test("a withdrawal of nobody leads back to the Recebimento", async ({ page }) => {
    await open(page, "ready", `${withdrawPath}?saque=${randomUUID()}`);
    await expect(page).toHaveURL(/\/producer\/receiving$/);
  });
});
