import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

// The checkout of SPEC-014 9C.2 and 9C.3, signed in through the test session, against the
// simulated API.
// Every test opens its own scenario event (e2e/mock-api.mjs), so tests never share a state.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

async function openScenarios(page: Page): Promise<void> {
  await page.addInitScript(() => window.localStorage.setItem("access-e2e-session", "1"));
  await page.goto(`/e/festival-de-cenarios-${randomUUID().slice(0, 8)}`);
  // The header shows the account once the test session is on (SPEC-016 S2, S19).
  await expect(
    isPhone(page)
      ? page.getByRole("button", { name: "Conta" })
      : page.getByRole("button", { name: "Menu da conta" }),
  ).toBeVisible();
}

function chooser(page: Page) {
  return isPhone(page)
    ? page.getByRole("dialog", { name: "Escolha seu ingresso" })
    : page.getByRole("complementary").getByRole("region", { name: "Comprar ingresso" });
}

async function choose(page: Page, ticketType: string, quantity = 1): Promise<void> {
  if (isPhone(page)) {
    await page.getByRole("button", { name: "Comprar ingresso" }).click();
  }
  const panel = chooser(page);
  await panel.getByRole("radio", { name: new RegExp(ticketType) }).click();
  for (let count = 1; count < quantity; count += 1) {
    await panel.getByRole("button", { name: "Aumentar a quantidade" }).click();
  }
}

function continueButton(page: Page) {
  return chooser(page).getByRole("button", {
    name: isPhone(page) ? "Continuar" : "Comprar ingresso",
  });
}

async function toReview(page: Page, ticketType: string, quantity = 1): Promise<void> {
  await choose(page, ticketType, quantity);
  await continueButton(page).click();
  await expect(page).toHaveURL(/\/checkout\/[0-9a-f-]{36}$/);
}

const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

function primaryAction(page: Page, name: string | RegExp) {
  return page.getByRole("button", { name }).filter({ visible: true });
}

test("reviews the order with its fee, survives a reload and shows the Pix", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openScenarios(page);
  await toReview(page, "Pista", 2);

  await expect(visible(page, "2 × Pista")).toBeVisible();
  await expect(visible(page, "Taxa de serviço")).toBeVisible();
  await expect(visible(page, "R$ 264,00")).toBeVisible();
  if (!isPhone(page)) {
    // The checkout keeps its focused header, the logo and the account, not the site's (S20).
    await expect(page.getByRole("button", { name: "comprador@example.com" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Menu da conta" })).toHaveCount(0);
  }

  await page.reload();
  await expect(visible(page, "2 × Pista")).toBeVisible();

  await primaryAction(page, "Gerar Pix").click();
  await expect(page.getByRole("region", { name: "Pague com Pix" })).toBeVisible();
  await expect(visible(page, "Aguardando")).toBeVisible();
  await expect(page.getByRole("img", { name: "QR Code do Pix" })).toBeVisible();

  await page.getByRole("button", { name: "Copiar código" }).click();
  await expect(page.getByRole("button", { name: "Código copiado" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/^00020126/);
});

// The browsers inside other apps may refuse the clipboard: the button never stays silent.
for (const [refused, button, copied] of [
  ["the clipboard", "Código copiado", true],
  ["every way to copy", "Não deu para copiar", false],
] as const) {
  test(`with ${refused} refused, the Pix code says what happened`, async ({ page }) => {
    await page.addInitScript((lastWay) => {
      navigator.clipboard.writeText = () => Promise.reject(new DOMException("", "NotAllowedError"));
      const run = document.execCommand.bind(document);
      document.execCommand = (command) => lastWay && run(command);
    }, copied);
    await openScenarios(page);
    await toReview(page, "Pista", 1);
    await primaryAction(page, "Gerar Pix").click();

    await page.getByRole("button", { name: "Copiar código" }).click();
    await expect(page.getByRole("button", { name: button })).toBeVisible();
    if (!copied) {
      // The whole code is left selected, even cut on the screen, to be copied by hand.
      await expect(visible(page, /O código está selecionado acima/)).toBeVisible();
      expect(await page.evaluate(() => window.getSelection()?.toString())).toMatch(/^00020126/);
    }
  });
}

test("a total below the Pix minimum stays on the chooser until the choice changes", async ({
  page,
}) => {
  await openScenarios(page);
  await choose(page, "Meia");
  await continueButton(page).click();

  await expect(visible(page, /O Pix não aceita um pedido tão baixo agora/)).toBeVisible();
  await expect(continueButton(page)).toBeDisabled();

  await chooser(page).getByRole("button", { name: "Aumentar a quantidade" }).click();
  await expect(continueButton(page)).toBeEnabled();
  await expect(page.getByText(/O Pix não aceita um pedido tão baixo agora/)).toHaveCount(0);
});

test("a total above the Pix maximum asks for less", async ({ page }) => {
  await openScenarios(page);
  await choose(page, "Mesa");
  await continueButton(page).click();

  await expect(visible(page, /O Pix não aceita um pedido tão alto/)).toBeVisible();
  await expect(continueButton(page)).toBeDisabled();
});

test("a type that sold out on continuing shows as sold out", async ({ page }) => {
  await openScenarios(page);
  await choose(page, "Lote 1");
  await continueButton(page).click();

  await expect(visible(page, "Ingressos esgotados")).toBeVisible();
  await expect(visible(page, /Os ingressos de Lote 1 acabaram/)).toBeVisible();
  await expect(chooser(page).getByRole("radio", { name: /Lote 1/ })).toBeDisabled();
});

test("an order that could not be created can be tried again", async ({ page }) => {
  await openScenarios(page);
  await choose(page, "Lote 2");
  await continueButton(page).click();

  await expect(visible(page, "Não deu para continuar")).toBeVisible();
  await expect(continueButton(page)).toBeEnabled();
});

test("a new total is shown before the Pix, and confirmed", async ({ page }) => {
  await openScenarios(page);
  await toReview(page, "Lote 3");
  await expect(visible(page, "R$ 132,00")).toBeVisible();

  await primaryAction(page, "Gerar Pix").click();
  await expect(visible(page, "O total mudou")).toBeVisible();
  await expect(visible(page, "R$ 133,80")).toBeVisible();

  await primaryAction(page, "Gerar Pix").click();
  await expect(page.getByRole("region", { name: "Pague com Pix" })).toBeVisible();
});

test("a connection error keeps the order and tries again", async ({ page }) => {
  await openScenarios(page);
  await toReview(page, "Lote 4");

  await primaryAction(page, "Gerar Pix").click();
  await expect(visible(page, "Sem conexão")).toBeVisible();

  await primaryAction(page, "Tentar de novo").click();
  await expect(page.getByRole("region", { name: "Pague com Pix" })).toBeVisible();
});

test("an expired reservation is created again with the same choice", async ({ page }) => {
  await openScenarios(page);
  await toReview(page, "Lote 5");
  const first = page.url();

  await primaryAction(page, "Gerar Pix").click();
  await expect(page.getByRole("region", { name: "Pague com Pix" })).toBeVisible();
  expect(page.url()).not.toBe(first);
});

test("an expired reservation whose type sold out offers another choice", async ({ page }) => {
  await openScenarios(page);
  await toReview(page, "Lote 6");

  await primaryAction(page, "Gerar Pix").click();
  await expect(
    visible(page, /acabaram enquanto você revisava o pedido. Nada foi cobrado./),
  ).toBeVisible();

  await primaryAction(page, isPhone(page) ? "Escolher outro" : "Escolher outro ingresso").click();
  await expect(page).toHaveURL(/\/e\/festival-de-cenarios-/);
});

test("a payment that did not complete starts a new order", async ({ page }) => {
  await openScenarios(page);
  await toReview(page, "Lote 7");
  const first = page.url();

  await primaryAction(page, "Gerar Pix").click();
  await expect(visible(page, "Não concluído")).toBeVisible();

  await page.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(page).not.toHaveURL(first);
  await expect(primaryAction(page, "Gerar Pix")).toBeVisible();
});

// --- Following the paid order (9C.3). The tests move the order forward on the simulated API, as
// the BlindPay webhook and the mint would.
// The simulated API (playwright.config.ts).
const mockApi = "http://localhost:3101";

const purchaseId = (page: Page): string => new URL(page.url()).pathname.split("/").pop() ?? "";

type Step = "receive" | "pay" | "issue" | "fail" | "refund" | "timeout";

const controlUrl = (page: Page, step: Step): string =>
  `${mockApi}/__test/purchases/${purchaseId(page)}/${step}`;

async function advance(page: Page, step: Exclude<Step, "timeout">): Promise<void> {
  const response = await page.request.post(controlUrl(page, step));
  expect(response.ok()).toBe(true);
}

async function toPix(page: Page, ticketType: string, quantity = 1): Promise<void> {
  await openScenarios(page);
  await toReview(page, ticketType, quantity);
  await primaryAction(page, "Gerar Pix").click();
  await expect(page.getByRole("region", { name: "Pague com Pix" })).toBeVisible();
}

test("follows the paid order until the tickets are ready, across a reload", async ({ page }) => {
  await toPix(page, "Pista", 2);

  // The Pix arrived, but the tickets wait for its delivery: nothing left to pay, or to copy.
  await advance(page, "receive");
  await expect(page.getByRole("heading", { name: "Pagamento recebido" })).toBeVisible();
  await expect(visible(page, "Não precisa pagar de novo.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar código" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "QR Code do Pix" })).toHaveCount(0);

  await advance(page, "pay");
  await expect(page.getByRole("heading", { name: "Emitindo ingresso" })).toBeVisible();
  await expect(visible(page, /Leva só alguns segundos\./)).toBeVisible();
  if (!isPhone(page)) {
    await expect(visible(page, /Estamos emitindo seus 2 ingressos\./)).toBeVisible();
    await expect(visible(page, "Pagamento recebido")).toBeVisible();
    await expect(visible(page, "Emitindo seus 2 ingressos")).toBeVisible();
  }

  // A reload while issuing picks the order up where it was.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Emitindo ingresso" })).toBeVisible();

  await advance(page, "issue");
  await expect(page.getByRole("heading", { name: "Ingresso pronto" })).toBeVisible();
  await expect(visible(page, "Os 2 ingressos estão na sua conta.")).toBeVisible();
  await expect(page.getByRole("img", { name: "QR Code do ingresso" })).toBeVisible();
  await expect(visible(page, /^AX-\d{4}$/)).toBeVisible();
  await expect(visible(page, "Aproxime o código do leitor na entrada.")).toBeVisible();
  if (isPhone(page)) {
    await expect(visible(page, "Ingresso 1 de 2")).toBeVisible();
  } else {
    await expect(primaryAction(page, "Voltar ao evento")).toBeVisible();
  }
  await expect(primaryAction(page, "Ver meus ingressos")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Ingresso pronto" })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR Code do ingresso" })).toBeVisible();
});

test("a payment that does not complete while waiting is shown on the Pix", async ({ page }) => {
  await toPix(page, "Pista");

  await advance(page, "fail");
  await expect(visible(page, "Não concluído")).toBeVisible();
  await expect(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
});

test("a Pix sent back after it arrived says so", async ({ page }) => {
  await toPix(page, "Pista");

  await advance(page, "receive");
  await expect(page.getByRole("heading", { name: "Pagamento recebido" })).toBeVisible();
  await advance(page, "refund");
  await expect(visible(page, "Não concluído")).toBeVisible();
  await expect(visible(page, /O Pix foi devolvido para você\./)).toBeVisible();
});

test("after the stream times out, the order is still read until it is paid", async ({ page }) => {
  await toPix(page, "Pista");

  await expect
    .poll(async () => (await page.request.post(controlUrl(page, "timeout"))).status())
    .toBe(200);
  await advance(page, "pay");
  // No stream anymore: the next read, within a few seconds, finds the payment.
  await expect(page.getByRole("heading", { name: "Emitindo ingresso" })).toBeVisible({
    timeout: 10_000,
  });
});

// --- The purchase in motion (9E).

/** Every scene the page shows from now on, in order. */
async function recordScenes(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const root = document.querySelector("[data-purchase-scene]");
    if (root === null) {
      throw new Error("No scene on the page.");
    }
    const scenes: string[] = [root.getAttribute("data-purchase-scene") ?? ""];
    new MutationObserver(() => {
      scenes.push(root.getAttribute("data-purchase-scene") ?? "");
    }).observe(root, { attributeFilter: ["data-purchase-scene"] });
    Object.assign(window, { accessScenes: scenes });
  });
  return () => page.evaluate(() => (window as unknown as { accessScenes: string[] }).accessScenes);
}

const sideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test("a slow Pix waits on the plate, in the card's final size", async ({ page }) => {
  await openScenarios(page);
  await toReview(page, "Pista");
  let answer: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    answer = resolve;
  });
  await page.route("**/purchases/*/pix", async (route) => {
    await held;
    await route.continue();
  });

  await primaryAction(page, "Gerar Pix").click();
  const card = page.getByRole("region", { name: "Pague com Pix" });
  await expect(visible(page, "Gerando")).toBeVisible();
  await expect(visible(page, "Gerando seu código. Leva um instante.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar código" })).toHaveCount(0);
  const waiting = await card.boundingBox();

  answer();
  await expect(visible(page, "Aguardando")).toBeVisible();
  await expect(visible(page, "Abra o app do seu banco e escolha Pix.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Copiar código" })).toBeVisible();
  expect(await card.boundingBox()).toEqual(waiting);
});

test("a payment and its tickets arriving together are still seen one by one", async ({ page }) => {
  await toPix(page, "Pista");
  const scenes = await recordScenes(page);

  await advance(page, "pay");
  await advance(page, "issue");
  await expect(page.getByRole("heading", { name: "Pagamento recebido" })).toBeVisible();
  expect(await sideScroll(page)).toBe(0);
  await expect(page.getByRole("heading", { name: "Ingresso pronto" })).toBeVisible();
  expect(await sideScroll(page)).toBe(0);
  expect(await scenes()).toEqual(["waiting", "received", "issuing", "ready"]);

  // The code is built and then stays still, for the reader at the door.
  await expect(page.locator("[data-slot=qr-plate] canvas")).toHaveCount(0);
  await expect(page.locator("[data-slot=qr-plate] [data-slot=qr-code]")).toHaveCSS("opacity", "1");

  // Opened again, the order is simply ready.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Ingresso pronto" })).toBeVisible();
  const reopened = await recordScenes(page);
  expect(await reopened()).toEqual(["ready"]);
});

test("a long wait changes the words, before and after the payment", async ({ page }) => {
  await page.clock.install();
  await toPix(page, "Pista");
  await expect(visible(page, "Abra o app do seu banco e escolha Pix.")).toBeVisible();

  await page.clock.fastForward(30_000);
  await expect(visible(page, /Esperando a confirmação do seu banco\./)).toBeVisible();
  await page.clock.fastForward(90_000);
  await expect(visible(page, /Ainda não recebemos o Pix\./)).toBeVisible();

  await advance(page, "receive");
  await expect(visible(page, "Não precisa pagar de novo.")).toBeVisible();
  await page.clock.fastForward(120_000);
  await expect(visible(page, /Está demorando mais que o normal\./)).toBeVisible();
});

test("with less motion asked, nothing repeats and no code is assembled", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await toPix(page, "Pista");
  const loops = () =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((animation) => animation.effect?.getTiming().iterations === Infinity).length,
    );
  await expect(page.locator("[data-slot=qr-plate] canvas")).toHaveCount(0);
  expect(await loops()).toBe(0);

  await advance(page, "pay");
  await expect(page.getByRole("heading", { name: "Emitindo ingresso" })).toBeVisible();
  expect(await loops()).toBe(0);
});

test("an order that is not the buyer's is not found", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("access-e2e-session", "1"));
  await page.goto(`/checkout/${randomUUID()}`);
  await expect(
    page.getByRole("heading", { level: 1, name: "Esta página não existe" }),
  ).toBeVisible();
});
