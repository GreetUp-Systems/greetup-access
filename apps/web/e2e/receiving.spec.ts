import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";

// Criar perfil and the Recebimento's configuration of SPEC-015 15C, signed in through the test
// session as the producer of a scenario of the simulated API (e2e/mock-api.mjs). ViaCEP and
// BlindPay's page of the terms are answered here, in the browser.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

/** A scenario with its own counters, so tests running side by side never share a state. */
const own = (scenario: string): string => `${scenario}~${randomUUID().slice(0, 8)}`;

async function signIn(page: Page, scenario: string): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem("access-e2e-session", value);
  }, scenario);
}

const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name }).filter({ visible: true });

/** A field by its exact label ("Celular", not the form "Qual é o seu celular?"). */
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });

/** "Voltar" of the header, on both sizes; the desktop has it beside the button too. */
const back = (page: Page) => button(page, "Voltar").first();

/** The question on the screen, by its title. */
const question = (page: Page, title: string) =>
  page.getByRole("heading", { name: title, level: 1 });

/** The progress says which question of the step is on. */
const progress = (page: Page, current: number, total: number) =>
  page.getByRole("navigation", { name: `Pergunta ${current} de ${total}` });

/** Touches one of the answers in sight. */
const answer = (page: Page, label: string) =>
  page.locator('[data-slot="answer-option"]').getByText(label, { exact: true }).click();

const option = (page: Page, label: string) => page.getByRole("radio", { name: label, exact: true });

// ViaCEP from the browser: 01310-100 is found; any other CEP is not (`erro`, as ViaCEP answers).
async function answerViaCep(page: Page): Promise<void> {
  await page.route("https://viacep.com.br/ws/**", (route) => {
    const found = route.request().url().includes("/ws/01310100/");
    return route.fulfill({
      status: 200,
      headers: { "Access-Control-Allow-Origin": "*" },
      json: found
        ? {
            cep: "01310-100",
            logradouro: "Avenida Paulista",
            bairro: "Bela Vista",
            localidade: "São Paulo",
            uf: "SP",
          }
        : { erro: "true" },
    });
  });
}

// BlindPay's page of the terms: accepting goes back to the Recebimento with `tos_id`.
async function answerBlindPayTerms(page: Page): Promise<void> {
  await page.route("https://blindpay.e2e/**", (route) => {
    const redirect = new URL(route.request().url()).searchParams.get("redirect") ?? "";
    return route.fulfill({
      status: 200,
      contentType: "text/html",
      body: `<!doctype html><html lang="en"><body>
        <a href="${redirect}?tos_id=to_e2e_aceite">Aceitar os termos</a>
        <a href="${redirect}">Voltar sem aceitar</a>
      </body></html>`,
    });
  });
}

/** Nothing below the fold: the form fits the screen with its action (design guide, R10). */
async function expectNoScroll(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
    .toBeLessThanOrEqual(0);
}

const photo = (name: string) => ({ name, mimeType: "image/jpeg", buffer: Buffer.from(`${name}`) });

async function chooseFile(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await page.locator('input[type="file"]').first().setInputFiles(file);
}

/** Back from BlindPay with the terms accepted: Seus dados, passo 1. */
async function acceptTerms(page: Page): Promise<void> {
  await page.goto("/producer/receiving/data?tos_id=to_e2e_aceite");
  await expect(question(page, "Quem é você?")).toBeVisible();
  await expect(page).toHaveURL(/\/producer\/receiving\/data$/);
}

async function fillWho(page: Page): Promise<void> {
  await field(page, "Nome").fill("Ana");
  await field(page, "Sobrenome").fill("Souza");
  await field(page, "CPF").fill("12345678909");
  await field(page, "Data de nascimento").fill("15031990");
}

/** The last five questions of Seus dados, one choice each. */
async function fillProfile(page: Page): Promise<void> {
  const choices = [
    ["O que você faz?", "Negócio próprio ou autônomo"],
    ["Quanto você ganha por ano?", "Até US$ 100 mil"],
    ["Quanto espera receber por mês?", "De US$ 1 mil a US$ 5 mil"],
    ["De onde vem esse dinheiro?", "Renda do meu negócio"],
    ["Como você formou seu patrimônio?", "Lucros de empresa"],
  ] as const;
  for (const [title, label] of choices) {
    await expect(question(page, title)).toBeVisible();
    await answer(page, label);
    await button(page, "Continuar").click();
  }
}

/** The eight questions of Seus dados, with the CEP found, up to Documentos. */
async function fillData(page: Page): Promise<void> {
  await acceptTerms(page);
  await fillWho(page);
  await button(page, "Continuar").click();
  await field(page, "Celular").fill("11912345678");
  await button(page, "Continuar").click();
  await field(page, "CEP").fill("01310100");
  await expect(field(page, "Rua")).toHaveValue("Avenida Paulista");
  await field(page, "Número").fill("1200");
  await button(page, "Continuar").click();
  await fillProfile(page);
  await expect(question(page, "Qual documento você vai usar?")).toBeVisible();
}

/** What the frame of a file says once it is in. */
const sent = (page: Page, name: string) => page.getByText(`${name} enviado.`);

/** The proof of address: what it is and its file. */
async function sendProof(page: Page): Promise<void> {
  await expect(question(page, "Um comprovante de endereço")).toBeVisible();
  await answer(page, "Conta de luz, água ou internet");
  await chooseFile(page, {
    name: "conta-de-luz.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF"),
  });
  await expect(sent(page, "conta-de-luz.pdf")).toBeAttached();
  await button(page, "Continuar").click();
}

/** RG with its number, front, back, selfie and the proof of address, up to Confira e envie; each file once its question is on screen. */
async function sendRg(page: Page): Promise<void> {
  await answer(page, "RG");
  await field(page, "Número do RG").fill("12.345.678-9");
  await button(page, "Continuar").click();
  for (const [title, name] of [
    ["A frente do RG", "rg-frente.jpg"],
    ["Agora, o verso", "rg-verso.jpg"],
    ["Uma selfie sua", "selfie.jpg"],
  ] as const) {
    await expect(question(page, title)).toBeVisible();
    await chooseFile(page, photo(name));
    await expect(sent(page, name)).toBeAttached();
    await button(page, "Continuar").click();
  }
  await sendProof(page);
  await expect(question(page, "Confira e envie")).toBeVisible();
}

test.describe("Criar perfil", () => {
  test("an account without a profile creates it and lands on the Recebimento", async ({ page }) => {
    await signIn(page, own("new-producer"));
    await page.goto("/producer/events");
    await expect(page).toHaveURL(/\/producer\/start$/);
    await expect(visible(page, "Crie seu perfil de produtor")).toBeVisible();

    // Nome vazio: the field says what to write.
    await button(page, "Criar perfil").click();
    await expect(visible(page, "Escreva o nome que vai aparecer para quem compra.")).toBeVisible();
    await expectNoScroll(page);

    await field(page, "Nome do produtor").fill("Casa Fluida");
    await expect(
      visible(page, "Aparece como “Organizado por Casa Fluida” na página de cada evento."),
    ).toBeVisible();
    await button(page, "Criar perfil").click();

    await expect(page).toHaveURL(/\/producer\/receiving$/);
    await expect(visible(page, "Termos da BlindPay")).toBeVisible();
    // The receiving account, started by Criar perfil and signed with the test's wallet.
    await expect(visible(page, "Pronta")).toBeVisible();
    await expect(visible(page, "Falta aceitar os termos")).toBeVisible();
    await expect(page.getByRole("link", { name: "Continuar" })).toHaveAttribute(
      "href",
      "/producer/receiving/terms",
    );
  });

  test("offers to try again when the profile could not be created", async ({ page }) => {
    await signIn(page, own("new-producer-failure"));
    await page.goto("/producer/start");
    await field(page, "Nome do produtor").fill("Casa Fluida");
    await button(page, "Criar perfil").click();

    await expect(visible(page, "Não deu para criar o perfil")).toBeVisible();
    await expectNoScroll(page);
    await button(page, "Tentar de novo").click();
    await expect(page).toHaveURL(/\/producer\/receiving$/);
  });

  test("says which account is in use, and refuses an e-mail as the name", async ({ page }) => {
    await signIn(page, own("new-producer"));
    await page.goto("/producer/start");
    await expect(visible(page, "Você está na conta")).toBeVisible();
    await expect(visible(page, "voce@email.com")).toBeVisible();

    await field(page, "Nome do produtor").fill("voce@email.com");
    await button(page, "Criar perfil").click();
    await expect(
      visible(page, "E-mail não serve aqui. Escreva o nome que o público vê."),
    ).toBeVisible();
    await expect(field(page, "Nome do produtor")).toBeFocused();
    await expect(page).toHaveURL(/\/producer\/start$/);
    await expectNoScroll(page);

    // The message goes as soon as the name is one.
    await field(page, "Nome do produtor").fill("Casa Fluida");
    await expect(visible(page, "Aparece como “Organizado por Casa Fluida”")).toBeVisible();
  });

  test("leaves the account in use for another one", async ({ page }) => {
    await signIn(page, own("new-producer"));
    await page.goto("/producer/start");
    await button(page, "Usar outra conta").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(visible(page, "Você está na conta")).toHaveCount(0);
  });

  test("an account that already has a profile goes to the Painel", async ({ page }) => {
    await signIn(page, "ready");
    await page.goto("/producer/start");
    await expect(page).toHaveURL(/\/producer$/);
  });

  test("has its exit: the site on the desktop, back on the phone", async ({ page }) => {
    await signIn(page, own("new-producer"));
    await page.goto("/producer/start");
    if (isPhone(page)) {
      await expect(visible(page, "Vender ingressos")).toBeVisible();
      await expect(button(page, "Voltar")).toBeVisible();
    } else {
      await expect(page.getByRole("link", { name: "Voltar ao site" })).toHaveAttribute("href", "/");
    }
  });
});

test.describe("Termos", () => {
  test("accepted on BlindPay's page, they come back to Seus dados", async ({ page }) => {
    await answerBlindPayTerms(page);
    await signIn(page, own("setup"));
    await page.goto("/producer/receiving");
    // The root is the summary on both sizes; the terms open from it, and go back to it (F2).
    await expect(page.getByRole("progressbar", { name: "Etapas" })).toHaveAttribute(
      "aria-valuetext",
      "1 de 5 etapas prontas",
    );
    await page.getByRole("link", { name: "Continuar" }).click();
    await expect(page).toHaveURL(/\/producer\/receiving\/terms$/);
    await expect(question(page, "Primeiro, os termos da BlindPay")).toBeVisible();
    await back(page).click();
    await expect(page).toHaveURL(/\/producer\/receiving$/);
    await page.getByRole("link", { name: "Continuar" }).click();
    await expectNoScroll(page);
    await button(page, /Ler e aceitar os termos/).click();
    await page.getByRole("link", { name: "Aceitar os termos" }).click();

    // The acceptance is kept and taken out of the address.
    await expect(page).toHaveURL(/\/producer\/receiving\/data$/);
    await expect(question(page, "Quem é você?")).toBeVisible();
    await expect(progress(page, 1, 8)).toBeVisible();
  });

  test("coming back without the acceptance says so on the terms", async ({ page }) => {
    await answerBlindPayTerms(page);
    await signIn(page, own("setup"));
    await page.goto("/producer/receiving/terms");
    await button(page, /Ler e aceitar os termos/).click();
    await page.getByRole("link", { name: "Voltar sem aceitar" }).click();

    await expect(page).toHaveURL(/\/producer\/receiving\/terms$/);
    await expect(visible(page, "Os termos não foram aceitos")).toBeVisible();
    await expectNoScroll(page);
  });

  test("a failure to open them offers to try again", async ({ page }) => {
    await answerBlindPayTerms(page);
    await signIn(page, own("setup-terms-failure"));
    await page.goto("/producer/receiving/terms");
    await button(page, /Ler e aceitar os termos/).click();

    await expect(visible(page, "Não deu para abrir os termos")).toBeVisible();
    await expectNoScroll(page);
    await button(page, "Tentar de novo").click();
    await expect(page.getByRole("link", { name: "Aceitar os termos" })).toBeVisible();
  });

  test("Seus dados and Documentos wait for the acceptance", async ({ page }) => {
    await signIn(page, own("setup"));
    await page.goto("/producer/receiving/documents?passo=3");
    await expect(page).toHaveURL(/\/producer\/receiving\/terms$/);
  });
});

test.describe("Seus dados", () => {
  test("goes question by question, checks the fields and keeps them going back", async ({
    page,
  }) => {
    await answerViaCep(page);
    await signIn(page, own("setup"));
    await acceptTerms(page);
    await expectNoScroll(page);

    // Continuar with the fields empty, then a CPF that is not one.
    await button(page, "Continuar").click();
    await expect(page.getByText("Preencha este campo.").filter({ visible: true })).toHaveCount(4);
    await expect(field(page, "Nome")).toBeFocused();
    await expectNoScroll(page);
    await fillWho(page);
    await field(page, "CPF").fill("12345678900");
    await field(page, "Data de nascimento").focus();
    await expect(visible(page, "CPF inválido. Confira os números.")).toBeVisible();
    await field(page, "CPF").fill("12345678909");
    await expect(field(page, "CPF")).toHaveValue("123.456.789-09");
    await expect(page.getByText("CPF inválido. Confira os números.")).toHaveCount(0);
    await expectNoScroll(page);
    await button(page, "Continuar").click();

    await expect(page).toHaveURL(/\/data\?passo=2$/);
    await expect(question(page, "Qual é o seu celular?")).toBeVisible();
    await expect(visible(page, /voce@email\.com/)).toBeVisible();
    await field(page, "Celular").fill("119123");
    await button(page, "Continuar").click();
    await expect(visible(page, "Telefone inválido. Use DDD e número.")).toBeVisible();
    await field(page, "Celular").fill("11912345678");
    await expect(field(page, "Celular")).toHaveValue("(11) 91234-5678");
    await expectNoScroll(page);
    await button(page, "Continuar").click();

    // Continuar says what is missing instead of being off (F10).
    await expect(page).toHaveURL(/\/data\?passo=3$/);
    await button(page, "Continuar").click();
    await expect(visible(page, "Digite os 8 números do CEP.")).toBeVisible();
    await expect(field(page, "CEP")).toBeFocused();
    await field(page, "CEP").fill("01310100");
    await expect(field(page, "Rua")).toHaveValue("Avenida Paulista");
    // The city is the CEP's: a line, not a field (F9).
    await expect(visible(page, "São Paulo, SP")).toBeVisible();
    await expect(field(page, "Cidade")).toHaveCount(0);
    await button(page, "Continuar").click();
    await expect(visible(page, "Preencha este campo.")).toBeVisible();
    await expect(field(page, "Número")).toBeFocused();
    await field(page, "Número").fill("1200");
    await field(page, "Complemento").fill("Apto 42");
    await expectNoScroll(page);
    await button(page, "Continuar").click();

    // The answers come without a choice, and say so when it is missing (R12, F10).
    await expect(page).toHaveURL(/\/data\?passo=4$/);
    await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha uma opção.")).toBeVisible();
    await expect(option(page, "Emprego em empresa")).toBeFocused();
    // The arrows go from one answer to the next, as in any radio.
    await page.keyboard.press("ArrowDown");
    await expect(option(page, "Serviço público")).toBeChecked();
    await expect(page.getByText("Escolha uma opção.")).toHaveCount(0);
    await answer(page, "Estudante");
    await expectNoScroll(page);
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/data\?passo=5$/);
    await expectNoScroll(page);
    await answer(page, "Até US$ 100 mil");
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/data\?passo=6$/);
    await expect(visible(page, /Pessoa física recebe até US\$ 10 mil por mês\./)).toBeVisible();
    await expectNoScroll(page);
    await page.goBack();
    await page.goBack();
    await expect(option(page, "Estudante")).toBeChecked();
    await fillProfile(page);
    await expect(page).toHaveURL(/\/producer\/receiving\/documents$/);

    // The browser's back goes one question at a time, with everything answered.
    await page.goBack();
    await expect(option(page, "Lucros de empresa")).toBeChecked();
    await expectNoScroll(page);
    await page.goBack();
    await expect(option(page, "Renda do meu negócio")).toBeChecked();
    await expectNoScroll(page);

    // The progress leads straight to a question already answered, and Voltar goes on from there.
    await page.getByRole("button", { name: "Pergunta 3: Endereço" }).click();
    await expect(page).toHaveURL(/\/data\?passo=3$/);
    await expect(field(page, "Número")).toHaveValue("1200");
    await expect(field(page, "Rua")).toHaveValue("Avenida Paulista");
    await back(page).click();
    await expect(page).toHaveURL(/\/data\?passo=2$/);
    await expect(field(page, "Celular")).toHaveValue("(11) 91234-5678");
    await page.goBack();
    await expect(field(page, "Nome")).toHaveValue("Ana");
    await expect(field(page, "Data de nascimento")).toHaveValue("15/03/1990");
  });

  test("the registration fills in beside the questions, and leaving keeps the answers", async ({
    page,
  }) => {
    await signIn(page, own("setup"));
    await acceptTerms(page);
    await fillWho(page);
    const card = page.locator('[data-slot="registration-card"]');
    if (isPhone(page)) {
      await expect(card).toBeHidden();
      await back(page).click();
    } else {
      await expect(card).toContainText("Seu cadastro");
      await expect(card).toContainText("Ana Souza");
      // Only the middle of the CPF (F11).
      await expect(card).toContainText("•••.456.789-••");
      await expect(card).not.toContainText("123.456");
      await expect(card).toContainText("15/03/1990");
      await button(page, "Sair").click();
    }
    await expect(page).toHaveURL(/\/producer\/receiving$/);
    await page.getByRole("link", { name: "Continuar" }).click();
    await expect(field(page, "Nome")).toHaveValue("Ana");
  });

  test("a CEP not found opens the address to be filled by hand", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup"));
    await acceptTerms(page);
    await fillWho(page);
    await button(page, "Continuar").click();
    await field(page, "Celular").fill("11912345678");
    await button(page, "Continuar").click();

    await field(page, "CEP").fill("01319100");
    await expect(
      visible(page, "Não achamos esse CEP. Confira ou preencha o endereço."),
    ).toBeVisible();
    await expect(field(page, "Rua")).toHaveValue("");
    await button(page, "Continuar").click();
    await expect(page.getByText("Preencha este campo.").filter({ visible: true })).toHaveCount(3);
    await expect(visible(page, "Escolha uma opção.")).toBeVisible();
    await expect(field(page, "Rua")).toBeFocused();
    await expectNoScroll(page);

    await field(page, "Rua").fill("Rua Nova");
    await field(page, "Número").fill("10");
    await field(page, "Cidade").fill("São Paulo");
    await field(page, "Estado").selectOption("SP");
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/data\?passo=4$/);
  });

  test("a reload without the data in memory starts Seus dados over", async ({ page }) => {
    await signIn(page, own("setup"));
    await acceptTerms(page);
    await fillWho(page);
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/data\?passo=2$/);
    await page.reload();
    await expect(page).toHaveURL(/\/producer\/receiving\/data$/);
    await expect(field(page, "Nome")).toHaveValue("");
  });

  test("a new attempt brings the refused attempt's data back (R2)", async ({ page }) => {
    await signIn(page, own("rejected"));
    await page.goto("/producer/receiving/terms");
    await expect(visible(page, /Cada verificação pede um novo aceite/)).toBeVisible();

    await acceptTerms(page);
    await expect(visible(page, "Seus dados da última vez")).toBeVisible();
    await expect(field(page, "Nome")).toHaveValue("Ana");
    // BlindPay gives back only the middle of the CPF: it is typed again, not half filled.
    await expect(field(page, "CPF")).toHaveValue("");
    await expectNoScroll(page);

    // Filled is not done: the new attempt goes through Seus dados again, from the root too.
    await back(page).click();
    await expect(page).toHaveURL(/\/producer\/receiving$/);
    await expect(visible(page, "Agora, seus dados")).toBeVisible();
    await expect(visible(page, /Seus dados da última vez voltam preenchidos/)).toBeVisible();
    await expect(visible(page, "Enviar de novo")).toBeVisible();
  });

  test("a new attempt whose data could not be read starts empty, and says so", async ({ page }) => {
    await signIn(page, own("rejected-draft-failure"));
    await acceptTerms(page);
    await expect(visible(page, "Não deu para trazer seus dados da última vez")).toBeVisible();
    await expect(field(page, "Nome")).toHaveValue("");
    await expect(field(page, "Nome")).toBeEnabled();
    await expectNoScroll(page);
  });
});

test.describe("Documentos", () => {
  // Many questions on the way here: Seus dados goes through them with the movement, these without it.
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("one screen per item, with the files' errors, up to the review", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup"));
    await fillData(page);
    await expect(progress(page, 1, 6)).toBeVisible();
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha uma opção.")).toBeVisible();
    await expectNoScroll(page);

    // The document asks for its number, and another document asks for its own (R13).
    await answer(page, "CNH");
    await button(page, "Continuar").click();
    await expect(visible(page, "Preencha este campo.")).toBeVisible();
    await field(page, "Número de registro da CNH").fill("01234567890");
    await answer(page, "RG");
    await expect(field(page, "Número do RG")).toHaveValue("");
    await field(page, "Número do RG").fill("12.345.678-9");
    await expectNoScroll(page);
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/documents\?passo=2$/);
    await expect(question(page, "A frente do RG")).toBeVisible();

    // Nothing yet, a type outside the list, then BlindPay's refusal: each says what to do.
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha um arquivo.")).toBeVisible();
    await chooseFile(page, {
      name: "documento.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("x"),
    });
    await expect(visible(page, "O documento precisa ser PDF, JPG ou PNG.")).toBeVisible();
    await chooseFile(page, photo("rg-frente-recusado.jpg"));
    await expect(
      visible(page, "A BlindPay não aceitou este arquivo. Escolha outro."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/documents\?passo=2$/);
    await expectNoScroll(page);
    await chooseFile(page, photo("rg-frente.jpg"));
    await expect(sent(page, "rg-frente.jpg")).toBeAttached();
    await expect(button(page, /^Trocar/)).toBeVisible();
    await button(page, "Continuar").click();

    await expect(question(page, "Agora, o verso")).toBeVisible();
    await chooseFile(page, photo("rg-verso.jpg"));
    await expect(sent(page, "rg-verso.jpg")).toBeAttached();
    await button(page, "Continuar").click();

    await expect(progress(page, 4, 6)).toBeVisible();
    await chooseFile(page, {
      name: "selfie.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF"),
    });
    await expect(visible(page, "A selfie precisa ser uma foto em JPG ou PNG.")).toBeVisible();
    await expectNoScroll(page);
    await chooseFile(page, photo("selfie.jpg"));
    await expect(sent(page, "selfie.jpg")).toBeAttached();
    await button(page, "Continuar").click();

    // The proof says what it is before its file.
    await expect(page).toHaveURL(/\/documents\?passo=5$/);
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha uma opção.")).toBeVisible();
    await answer(page, "Extrato bancário");
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha um arquivo.")).toBeVisible();
    await expectNoScroll(page);
    await sendProof(page);

    await expect(page).toHaveURL(/\/documents\?passo=6$/);
    await expect(question(page, "Confira e envie")).toBeVisible();
    await expect(visible(page, /tem nacionalidade brasileira/)).toBeVisible();
    for (const line of [
      /Ana Souza.*123\.456\.789-09/,
      /Avenida Paulista, 1200.*São Paulo, SP/,
      /RG.*Frente e verso/,
      /Comprovante de endereço.*Conta de luz/,
    ]) {
      await expect(button(page, line)).toBeVisible();
    }
    await expectNoScroll(page);
  });

  test("the file rises while it is sent, and Continuar waits for it", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup"));
    await fillData(page);
    await answer(page, "RG");
    await field(page, "Número do RG").fill("12.345.678-9");
    await button(page, "Continuar").click();
    await expect(question(page, "A frente do RG")).toBeVisible();

    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/producers/onboarding/files", async (route) => {
      await held;
      await route.continue();
    });
    await chooseFile(page, photo("rg-frente.jpg"));
    await expect(visible(page, /^Enviando \d+%$/)).toBeVisible();
    await button(page, "Continuar").click();
    await expect(visible(page, "Espere o envio terminar.")).toBeVisible();
    release();
    await expect(sent(page, "rg-frente.jpg")).toBeAttached();
    await expect(page.getByText("Espere o envio terminar.")).toHaveCount(0);
    await button(page, "Continuar").click();
    await expect(question(page, "Agora, o verso")).toBeVisible();
  });

  test("the passport skips the back", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup"));
    await fillData(page);

    await answer(page, "Passaporte");
    await field(page, "Número do passaporte").fill("FX123456");
    await button(page, "Continuar").click();
    await expect(progress(page, 2, 5)).toBeVisible();
    await expect(question(page, "A página com a foto")).toBeVisible();
    await chooseFile(page, photo("passaporte.jpg"));
    await expect(sent(page, "passaporte.jpg")).toBeAttached();
    await button(page, "Continuar").click();

    await expect(progress(page, 3, 5)).toBeVisible();
    await chooseFile(page, photo("selfie.jpg"));
    await expect(sent(page, "selfie.jpg")).toBeAttached();
    await button(page, "Continuar").click();

    await sendProof(page);

    await expect(page).toHaveURL(/\/documents\?passo=5$/);
    await expect(progress(page, 5, 5)).toBeVisible();
    await expect(button(page, /Passaporte.*Página com a foto/)).toBeVisible();
  });

  test("Corrigir opens the question and comes back to the review (F13)", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup"));
    await fillData(page);
    await sendRg(page);

    await button(page, /^Ana Souza/).click();
    await expect(page).toHaveURL(/\/producer\/receiving\/data$/);
    await field(page, "Nome").fill("Ana Clara");
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/documents\?passo=6$/);
    await expect(button(page, /^Ana Clara Souza/)).toBeVisible();

    // The document's row goes through its two sides.
    await button(page, /^RG/).click();
    await expect(question(page, "A frente do RG")).toBeVisible();
    await button(page, "Continuar").click();
    await expect(question(page, "Agora, o verso")).toBeVisible();
    await button(page, "Continuar").click();
    await expect(question(page, "Confira e envie")).toBeVisible();

    // Another document asks for its pictures again, and keeps the rest.
    await page.getByRole("button", { name: "Pergunta 1: Documento" }).click();
    await answer(page, "CNH");
    await field(page, "Número de registro da CNH").fill("01234567890");
    await button(page, "Continuar").click();
    for (const [title, name] of [
      ["A frente da CNH", "cnh-frente.jpg"],
      ["Agora, o verso", "cnh-verso.jpg"],
    ] as const) {
      await expect(question(page, title)).toBeVisible();
      await expect(button(page, /^Trocar/)).toHaveCount(0);
      await chooseFile(page, photo(name));
      await expect(sent(page, name)).toBeAttached();
      await button(page, "Continuar").click();
    }
    await expect(question(page, "Uma selfie sua")).toBeVisible();
    await expect(sent(page, "selfie.jpg")).toBeAttached();
  });
});

test.describe("Enviar para verificação", () => {
  // Many questions on the way here: Seus dados goes through them with the movement, these without it.
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("an earlier submission still in progress (409)", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup-busy"));
    await fillData(page);
    await sendRg(page);
    await button(page, "Enviar para verificação").click();

    await expect(visible(page, "Seu envio anterior ainda está em processamento")).toBeVisible();
    await expect(page).toHaveURL(/\/documents\?passo=6$/);
    await expectNoScroll(page);
  });

  test("BlindPay's refusal (422) leads back to Seus dados, filled", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup-refused"));
    await fillData(page);
    await sendRg(page);
    await button(page, "Enviar para verificação").click();

    await expect(visible(page, "A BlindPay não aceitou o envio")).toBeVisible();
    await expectNoScroll(page);
    await button(page, "Revisar dados").click();
    await expect(page).toHaveURL(/\/producer\/receiving\/data$/);
    await expect(field(page, "Nome")).toHaveValue("Ana");
  });

  test("a failure (503) is tried again with the same request, then the root", async ({ page }) => {
    await answerViaCep(page);
    await signIn(page, own("setup-failure"));
    await fillData(page);
    await sendRg(page);
    await button(page, "Enviar para verificação").click();

    await expect(visible(page, "Não deu para enviar")).toBeVisible();
    await expectNoScroll(page);
    // The simulated API takes the repeat only with the first Idempotency-Key.
    await button(page, "Tentar de novo").click();
    // The scene of what was sent, with the summary already behind it (F14).
    await expect(page.getByRole("dialog")).toContainText("Enviado para verificação");
    await expect(page).toHaveURL(/\/producer\/receiving$/);
    await button(page, "Ver o andamento").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(visible(page, "Seus dados estão em análise")).toBeVisible();
    // After the submission the steps lead back to the root.
    await page.goto("/producer/receiving/documents?passo=5");
    await expect(page).toHaveURL(/\/producer\/receiving$/);
  });
});
