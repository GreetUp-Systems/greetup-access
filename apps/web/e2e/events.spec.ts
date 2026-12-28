import { randomUUID } from "node:crypto";

import { expect, type Locator, type Page, test } from "@playwright/test";

// The event of SPEC-015 15G: the six questions, the event page edited by touching its parts, and the
// publication, signed in through the test session as the producer of a scenario of the simulated API
// (e2e/mock-api.mjs), which keeps each session's events.
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

const mockApi = "http://localhost:3101/api";

// The example events of the Figma screens (e2e/mock-api.mjs, fixtureIds).
const exampleDraft = "e5000000-0000-4000-8000-000000000001";
const draftWithoutCover = "e5000000-0000-4000-8000-000000000002";
const published = "e5000000-0000-4000-8000-000000000003";

/** A scenario with its own events, so tests running side by side never share a state. */
const own = (scenario: string): string => `${scenario}~${randomUUID().slice(0, 8)}`;

async function signIn(page: Page, session: string): Promise<void> {
  await page.addInitScript((value) => {
    window.localStorage.setItem("access-e2e-session", value);
  }, session);
}

const visible = (page: Page, text: string | RegExp) =>
  page.getByText(text).filter({ visible: true }).first();

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name }).filter({ visible: true });

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });

/** Nothing below the fold: the form fits the screen with its action (design guide, R10). */
async function expectNoScroll(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
    .toBeLessThanOrEqual(0);
}

/** A window or a sheet fits the screen too, without scrolling inside. */
async function expectDialogFits(dialog: Locator): Promise<void> {
  await expect
    .poll(() =>
      dialog.evaluate((element) => {
        const box = element.getBoundingClientRect();
        // Only the parts that scroll (the sheet's content), not what is merely clipped (sr-only).
        const inner = [element, ...element.querySelectorAll("*")].some(
          (node) =>
            ["auto", "scroll"].includes(getComputedStyle(node).overflowY) &&
            node.scrollHeight > node.clientHeight + 1,
        );
        return box.top >= 0 && box.bottom <= window.innerHeight && !inner;
      }),
    )
    .toBe(true);
}

/** Touches a day of next month in the calendar on the screen. */
async function chooseNextMonth(page: Page, day: number): Promise<void> {
  const shown = page.locator("button[data-day]").filter({ visible: true }).first();
  const before = await shown.getAttribute("data-day");
  await button(page, "Próximo mês").click();
  await expect(shown).not.toHaveAttribute("data-day", before!);
  await page.locator(`button[data-day$="-${String(day).padStart(2, "0")}"]`).click();
}

// A small PNG, a cover the simulated R2 serves back.
const png = (name: string) => ({
  name,
  mimeType: "image/png",
  buffer: Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAABAAAAAJCAIAAAC0SDtlAAAAGklEQVR4nGP8z8BQz0AEYBxVSFUBAJq0Afuw4ByDAAAAAElFTkSuQmCC",
    "base64",
  ),
});

async function chooseCover(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
): Promise<void> {
  await page.locator('input[type="file"]').first().setInputFiles(file);
}

/** The session's events, as the simulated API keeps them. */
async function sessionEvents(
  page: Page,
  session: string,
): Promise<
  Array<{ id: string; name: string; status: string; capacity: number; coverUrl: string | null }>
> {
  const response = await page.request.get(`${mockApi}/events`, {
    headers: { Authorization: `Bearer e2e-session-token:${session}` },
  });
  return (await response.json()) as Array<{
    id: string;
    name: string;
    status: string;
    capacity: number;
    coverUrl: string | null;
  }>;
}

const nameField = (page: Page) => page.getByRole("textbox", { name: "Nome do evento" });
const question = (page: Page, title: string) =>
  page.getByRole("heading", { level: 1, name: title });

/** The draft's three questions, up to the cover's. */
async function createDraft(page: Page, name: string): Promise<string> {
  await page.goto("/producer/events/new");
  await nameField(page).fill(name);
  await page.getByText("Festivais", { exact: true }).click();
  await button(page, "Continuar").click();
  await expect(question(page, "Quando vai ser?")).toBeVisible();
  await chooseNextMonth(page, 15);
  await field(page, "Horário de início").fill("21:00");
  await button(page, "Continuar").click();
  await field(page, "Quantas pessoas cabem").fill("300");
  // Enter twice in a row creates one draft.
  await field(page, "Quantas pessoas cabem").press("Enter");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/producer\/events\/[0-9a-f-]{36}\/details$/);
  await expect(question(page, "Qual é a cara dele?")).toBeVisible();
  return /\/events\/([0-9a-f-]{36})\//.exec(page.url())![1]!;
}

test.describe("Criar evento", () => {
  test("asks the draft's three questions, with the errors of each one", async ({ page }) => {
    const session = own("events");
    await signIn(page, session);
    await page.goto("/producer/events/new");
    await expect(page.getByRole("navigation", { name: "Pergunta 1 de 6" })).toBeVisible();

    // 1 Nome: what to write and what to choose. Enter goes on.
    await button(page, "Continuar").click();
    await expect(visible(page, "Escreva o nome do evento.")).toBeVisible();
    await expect(visible(page, "Escolha uma categoria.")).toBeVisible();
    await expectNoScroll(page);
    await nameField(page).fill("Festival de Primavera");
    await page.getByText("Festivais", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "Festivais" })).toBeChecked();
    await expect(page.getByText("Escreva o nome do evento.")).toHaveCount(0);
    await nameField(page).press("Enter");

    // 2 Quando: the day, the time, and a start that already passed (681:14593).
    await expect(page).toHaveURL(/\/producer\/events\/new\?passo=2$/);
    await expect(question(page, "Quando vai ser?")).toBeFocused();
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha o dia.")).toBeVisible();
    await page.locator("button[data-day]:not([disabled])").first().click();
    await button(page, "Continuar").click();
    await expect(visible(page, "Escolha a hora em que começa.")).toBeVisible();
    await field(page, "Horário de início").fill("0000");
    await button(page, "Continuar").click();
    await expect(visible(page, "Já passou. Use uma data futura.")).toBeVisible();
    await expectNoScroll(page);
    await chooseNextMonth(page, 15);
    await field(page, "Horário de início").fill("2100");
    await expect(field(page, "Horário de início")).toHaveValue("21:00");

    // The end, by its time alone, falls on the next day; touched before the start, it is wrong.
    await field(page, "Horário de término").fill("0200");
    await expect(button(page, /^Termina: .+, 16 /)).toBeVisible();
    await expect(visible(page, "Dura 5 h")).toBeVisible();
    await page.locator('button[data-day$="-15"]').click();
    await button(page, "Continuar").click();
    await expect(visible(page, "O término precisa ser depois do início.")).toBeVisible();
    await button(page, "Tirar o término").click();
    await expect(button(page, "Termina: Opcional")).toBeVisible();
    await expectNoScroll(page);
    await button(page, "Continuar").click();

    // 3 Onde: the city from the IBGE base (681:15126), and how many people fit.
    await expect(page).toHaveURL(/\?passo=3$/);
    await page.getByRole("textbox", { name: "Local", exact: true }).fill("Casa Fluida");
    await page.getByRole("combobox", { name: "Cidade" }).fill("Camp");
    await page.getByRole("option", { name: "Campinas, SP" }).click();
    await expect(page.getByRole("combobox", { name: "Cidade" })).toHaveValue("Campinas, SP");
    await field(page, "Endereço").fill("Rua Augusta, 1200");
    await button(page, "Criar rascunho").click();
    await expect(visible(page, "Informe quantas pessoas o evento comporta.")).toBeVisible();
    await expectNoScroll(page);
    await field(page, "Quantas pessoas cabem").fill("100");
    await button(page, "Mais pessoas").click();
    await expect(field(page, "Quantas pessoas cabem")).toHaveValue("150");
    await button(page, "Criar rascunho").click();

    await expect(page).toHaveURL(/\/producer\/events\/[0-9a-f-]{36}\/details$/);
    await expect(page.getByRole("navigation", { name: "Pergunta 4 de 6" })).toBeVisible();
    await expect(
      visible(
        page,
        isPhone(page) ? "Rascunho salvo. O resto pode ficar para depois." : "Rascunho salvo",
      ),
    ).toBeVisible();
    await expectNoScroll(page);
    const created = (await sessionEvents(page, session)).filter(
      (event) => event.name === "Festival de Primavera",
    );
    expect(created).toEqual([
      expect.objectContaining({
        status: "draft",
        capacity: 150,
        venueName: "Casa Fluida",
        address: "Rua Augusta, 1200",
        city: expect.objectContaining({ name: "Campinas" }) as unknown,
      }),
    ]);
  });

  test("keeps what is typed as soon as a question shows", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto("/producer/events/new");
    await nameField(page).fill("Baile");
    await page.getByText("Festas", { exact: true }).click();
    await button(page, "Continuar").click();
    await chooseNextMonth(page, 10);
    await field(page, "Horário de início").fill("22:00");
    await button(page, "Continuar").click();
    // Not waiting for the movement to end.
    await page.getByRole("combobox", { name: "Cidade" }).pressSequentially("Camp");
    await page.getByRole("option", { name: "Campinas, SP" }).click();
    await expect(page.getByRole("combobox", { name: "Cidade" })).toHaveValue("Campinas, SP");
  });

  test("shows the event taking shape while it is answered", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto("/producer/events/new");
    const preview = page.locator('[data-slot="event-preview"]').filter({ visible: true });
    await expect(preview).toHaveText("");
    await nameField(page).fill("Noite de Jazz");
    await expect(preview).toContainText("Noite de Jazz");
    await page.getByText("Shows", { exact: true }).click();
    await expect(preview.locator('[data-slot="event-art-icon"] svg')).toBeVisible();
    await button(page, "Continuar").click();
    await chooseNextMonth(page, 15);
    await field(page, "Horário de início").fill("21:00");
    await button(page, "Continuar").click();
    await expect(preview).toContainText(/, 15 \p{L}{3} · 21:00/u);
    await page.getByRole("textbox", { name: "Local", exact: true }).fill("Casa Fluida");
    await expect(preview).toContainText("Casa Fluida");
  });

  test("the calendar and the times answer to the keyboard", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto("/producer/events/new");
    await nameField(page).fill("Baile");
    await page.getByText("Festas", { exact: true }).click();
    await button(page, "Continuar").click();
    await chooseNextMonth(page, 10);
    await page.locator('button[data-day$="-10"]').press("ArrowRight");
    await expect(page.locator('button[data-day$="-11"]')).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(button(page, /^Começa: .+, 11 /)).toBeVisible();

    await field(page, "Horário de início").fill("21:00");
    const times = page.getByRole("radiogroup", { name: "Horários de início" });
    await times.getByText("21:00", { exact: true }).press("ArrowRight");
    await expect(times.getByText("21:30", { exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(field(page, "Horário de início")).toHaveValue("21:30");
    await expect(times.getByText("21:30", { exact: true })).toBeInViewport();
  });

  test("a question not yet open leads to the first pending one", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto("/producer/events/new?passo=3");
    await expect(page).toHaveURL(/\/producer\/events\/new$/);
    await expect(question(page, "Como se chama o evento?")).toBeVisible();
  });

  test("goes back to the draft's questions without another draft", async ({ page }) => {
    const session = own("events");
    await signIn(page, session);
    await createDraft(page, "Festival de Outono");

    // Back from the cover: what was saved, and Continuar saves the changes.
    await page.goBack();
    await expect(page).toHaveURL(/\/producer\/events\/new\?passo=3$/);
    await expect(field(page, "Quantas pessoas cabem")).toHaveValue("300");
    await expect(button(page, "Criar rascunho")).toHaveCount(0);
    await field(page, "Quantas pessoas cabem").fill("350");
    await button(page, "Continuar").click();
    await expect(page).toHaveURL(/\/details$/);

    // The progress is the way back to any question.
    await button(page, "Pergunta 1: Nome").click();
    await expect(nameField(page)).toHaveValue("Festival de Outono");

    const drafts = (await sessionEvents(page, session)).filter(
      (event) => event.name === "Festival de Outono",
    );
    expect(drafts).toEqual([expect.objectContaining({ capacity: 350 })]);
  });

  test("sends the cover, the ticket types and the texts, up to the event page", async ({
    page,
  }) => {
    const session = own("events");
    await signIn(page, session);
    const id = await createDraft(page, "Festival de Verão");

    // 4 Capa: a file too large, another type, then the cover and its swap (682:16254).
    await expect(button(page, "Deixar para depois")).toBeVisible();
    await chooseCover(page, {
      name: "capa-grande.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.alloc(Math.round(8.4 * 1024 * 1024)),
    });
    await expect(visible(page, "Ela tem 8,4 MB. O limite é 5 MB.")).toBeVisible();
    await expect(button(page, "Escolher outra imagem")).toBeVisible();
    await expectNoScroll(page);
    await chooseCover(page, {
      name: "capa.gif",
      mimeType: "image/gif",
      buffer: Buffer.from("GIF89a"),
    });
    await expect(visible(page, "Use uma imagem JPG, PNG ou WebP.")).toBeVisible();
    await chooseCover(page, png("capa.png"));
    await expect(button(page, "Trocar capa")).toBeVisible();
    await expect(visible(page, "Onde ela aparece")).toBeVisible();
    await expectNoScroll(page);
    const first = (await sessionEvents(page, session)).find((event) => event.id === id)!.coverUrl;
    expect(first).toMatch(new RegExp(`/__r2/events/${id}/[0-9a-f-]{36}\\.png$`));
    await chooseCover(page, png("outra-capa.png"));
    await expect
      .poll(
        async () => (await sessionEvents(page, session)).find((event) => event.id === id)!.coverUrl,
      )
      .not.toBe(first);
    await expect(button(page, "Trocar capa")).toBeVisible();
    await button(page, "Continuar").click();

    // 5 Ingressos: the minimum and what fits, then the type in the list and in the bar.
    await expect(page).toHaveURL(/\/details\?passo=2$/);
    await button(page, "Criar o primeiro ingresso").click();
    const dialog = page.getByRole("dialog", { name: "Novo ingresso" });
    await field(page, "Nome").fill("Pista");
    await field(page, "Preço").fill("40");
    await field(page, "Quantidade").fill("400");
    await dialog.getByRole("button", { name: "Adicionar" }).click();
    await expect(dialog.getByText("O mínimo é R$ 60.")).toBeVisible();
    await expect(dialog.getByText("Passa da lotação: use até 300.")).toBeVisible();
    await expectDialogFits(dialog);
    await field(page, "Preço").fill("120");
    await field(page, "Quantidade").fill("120");
    // The ticket seen while it is written.
    await expect(dialog.locator('[data-slot="ticket-type-preview"]')).toHaveText(
      /Pista120 ingressosR\$120/,
    );
    await dialog.getByRole("button", { name: "Adicionar" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(visible(page, "120 de 300 lugares")).toBeVisible();
    await expect(button(page, "Editar Pista, 120 ingressos, R$ 120")).toBeVisible();
    await button(page, "Outro tipo de ingresso").click();
    await field(page, "Nome").fill("Camarote");
    await field(page, "Preço").fill("240,50");
    await button(page, "Usar os 180 que cabem").click();
    await expect(field(page, "Quantidade")).toHaveValue("180");
    await dialog.getByRole("button", { name: "Adicionar" }).click();
    await expect(visible(page, "Lotação completa")).toBeVisible();
    await expect(page).toHaveURL(/\/details\?passo=2$/);
    await expectNoScroll(page);
    await button(page, "Continuar").click();

    // 6 Sobre, then the event page.
    await expect(page).toHaveURL(/\/details\?passo=3$/);
    await expect(button(page, "Deixar para depois")).toBeVisible();
    await field(page, "Descrição").fill("Uma tarde de música ao ar livre.");
    await field(page, "Política de reembolso").fill(
      "Reembolso integral até 7 dias antes do evento.",
    );
    await expectNoScroll(page);
    await button(page, "Concluir").click();

    await expect(page).toHaveURL(new RegExp(`/producer/events/${id}$`));
    await expect(question(page, "Festival de Verão")).toBeVisible();
    await expect(visible(page, "300 de 300 lugares")).toBeVisible();
    await expect(visible(page, "Reembolso integral até 7 dias antes do evento.")).toBeVisible();
    await expect(visible(page, "Falta a cidade")).toBeVisible();
  });

  test("takes a cover dropped on the field", async ({ page }) => {
    await signIn(page, own("events"));
    await createDraft(page, "Festival de Rua");
    const file = png("capa.png");
    const dataTransfer = await page.evaluateHandle(
      ({ name, type, content }) => {
        const transfer = new DataTransfer();
        const bytes = Uint8Array.from(atob(content), (letter) => letter.charCodeAt(0));
        transfer.items.add(new File([bytes], name, { type }));
        return transfer;
      },
      { name: file.name, type: file.mimeType, content: file.buffer.toString("base64") },
    );
    const cover = page.locator('[data-slot="cover-field"]');
    await cover.dispatchEvent("dragover", { dataTransfer });
    await cover.dispatchEvent("drop", { dataTransfer });
    await expect(button(page, "Trocar capa")).toBeVisible();
  });

  test("everything after the draft can stay for later", async ({ page }) => {
    await signIn(page, own("events"));
    const id = await createDraft(page, "Festival Simples");
    for (const title of ["Quais ingressos você vende?", "O que o público precisa saber?"]) {
      await button(page, "Deixar para depois").click();
      await expect(question(page, title)).toBeVisible();
    }
    await button(page, "Deixar para depois").click();
    await expect(page).toHaveURL(new RegExp(`/producer/events/${id}$`));
    if (!isPhone(page)) {
      await page.goto(`/producer/events/${id}/details`);
      await page.getByRole("link", { name: "Terminar depois" }).click();
      await expect(page).toHaveURL(/\/producer\/events\?aba=rascunhos$/);
      await expect(page.getByRole("tab", { name: "Rascunhos" })).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(page.getByRole("link", { name: "Festival Simples" })).toBeVisible();
    }
  });

  test("any question after the draft opens straight, also on a reload", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}/details?passo=2`);
    await expect(question(page, "Quais ingressos você vende?")).toBeVisible();
    await page.reload();
    await expect(question(page, "Quais ingressos você vende?")).toBeVisible();

    // Past the last question, the last one.
    await page.goto(`/producer/events/${exampleDraft}/details?passo=9`);
    await expect(page).toHaveURL(new RegExp(`/${exampleDraft}/details\\?passo=3$`));
  });
});

test.describe("Eventos", () => {
  test("opens an event from its row and comes back to the same tab", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto("/producer/events");
    await expect(visible(page, /^120 de 300 vendidos$/)).toBeVisible();
    await page.getByRole("tab", { name: "Rascunhos" }).click();
    await expect(page).toHaveURL(/\?aba=rascunhos$/);
    await page.getByRole("link", { name: "Festival de Inverno" }).first().click();
    await expect(page).toHaveURL(/\/producer\/events\/[0-9a-f-]{36}$/);
    await expect(question(page, "Festival de Inverno")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("tab", { name: "Rascunhos" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});

test.describe("Página do evento", () => {
  test("edits a part over the page, and Cancelar or the back discard", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}`);

    await button(page, /^Editar Data e horário/).click();
    await expect(page).toHaveURL(new RegExp(`/${exampleDraft}\\?editar=data$`));
    const schedule = page.getByRole("dialog", { name: "Data e horário" });
    await expectDialogFits(schedule);
    await field(page, "Horário de início").fill("22:30");
    await schedule.getByRole("button", { name: "Salvar" }).click();
    await expect(schedule).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/${exampleDraft}$`));
    await expect(visible(page, /· 22:30$/)).toBeVisible();

    await button(page, /^Editar Lotação/).click();
    const capacity = page.getByRole("dialog", { name: "Lotação" });
    await field(page, "Quantas pessoas cabem").fill("900");
    await capacity.getByRole("button", { name: isPhone(page) ? "Fechar" : "Cancelar" }).click();
    await expect(capacity).toHaveCount(0);
    await expect(visible(page, "300 pessoas")).toBeVisible();

    // The browser's back closes the window, and the next time it starts over.
    await button(page, /^Editar Lotação/).click();
    await expect(field(page, "Quantas pessoas cabem")).toHaveValue("300");
    await page.goBack();
    await expect(capacity).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/${exampleDraft}$`));
  });

  test("keeps the capacity above the types", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${published}?editar=capacidade`);
    await field(page, "Quantas pessoas cabem").fill("100");
    await button(page, "Salvar").click();
    await expect(visible(page, "Os tipos já somam 150 lugares. Use 150 ou mais.")).toBeVisible();
  });

  test("asks for the CPF of who goes, and stops asking", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}`);
    const open = (detail: string) =>
      button(page, `Editar Dados de quem vai: ${detail}, Dados de quem vai`).click();
    const dialog = page.getByRole("dialog", { name: "Dados de quem vai" });
    const cpf = dialog.getByRole("switch", { name: "CPF" });

    await open("Nome, sobrenome e e-mail");
    await expectDialogFits(dialog);
    await expect(cpf).not.toBeChecked();
    await cpf.click();
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(dialog).toHaveCount(0);

    await open("Nome, sobrenome, e-mail e CPF");
    await expect(cpf).toBeChecked();
    await cpf.click();
    await expect(dialog).toContainText("os CPFs que já foram informados são apagados");
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(visible(page, "Nome, sobrenome e e-mail")).toBeVisible();
  });

  test("does not ask for the CPF once someone reserved or bought", async ({ page }) => {
    await signIn(page, own("events"));
    const dialog = page.getByRole("dialog", { name: "Dados de quem vai" });
    const late = /quem comprou não informou o CPF/;

    // Sold: known before trying.
    await page.goto(`/producer/events/${published}?editar=titulares`);
    await expect(dialog.getByRole("switch", { name: "CPF" })).toBeDisabled();
    await expect(dialog).toContainText(late);

    // Reserved a moment ago: only the API knows.
    await page.route(`**/api/events/${exampleDraft}`, (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({
            status: 409,
            headers: { "Access-Control-Allow-Origin": "*" },
            json: { code: "event_has_sales", message: "" },
          })
        : route.fallback(),
    );
    await page.goto(`/producer/events/${exampleDraft}?editar=titulares`);
    await dialog.getByRole("switch", { name: "CPF" }).click();
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(dialog.getByRole("alert")).toContainText(late);
    await expect(dialog.getByRole("switch", { name: "CPF" })).not.toBeChecked();
  });

  test("edits a ticket type from its ticket", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}`);
    await button(page, /^Editar Pista/).click();
    const dialog = page.getByRole("dialog", { name: "Editar ingresso" });
    await expect(field(page, "Preço")).toHaveValue("120");
    await field(page, "Preço").fill("90");
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(button(page, "Editar Pista, 120 ingressos, R$ 90")).toBeVisible();
  });
});

/** What is missing to publish: the desktop's card, or the sheet that the phone's bar opens. */
async function openPending(page: Page): Promise<Locator> {
  if (isPhone(page)) {
    await button(page, /\d de 6 itens$/).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet).toBeVisible();
    return sheet;
  }
  return page.getByRole("region", { name: /Quase lá|Falta/ });
}

const verificationStates = [
  {
    scenario: "events-verifying",
    line: "Verificação em análise",
    detail: "Publicar fica liberado quando a BlindPay aprovar.",
    action: null,
    title: "Quase lá",
  },
  {
    scenario: "events-rfi",
    line: "Pedido de informações da BlindPay",
    detail: "Responda para a verificação seguir.",
    action: "Responder",
    title: "Falta 1 item",
  },
  {
    scenario: "events-rejected",
    line: "Verificação recusada",
    detail: "Corrija os dados e envie de novo.",
    action: "Corrigir",
    title: "Falta 1 item",
  },
  {
    scenario: "events-releasing",
    line: "Liberando o recebimento",
    detail: "Publicar fica liberado em instantes.",
    action: null,
    title: "Quase lá",
  },
  {
    scenario: "events-setup",
    line: "Verificação pendente",
    detail: "Termine a configuração do recebimento.",
    action: "Configurar",
    title: "Falta 1 item",
  },
  {
    scenario: "events-account-failed",
    line: "Conta de recebimento com erro",
    detail: "Prepare a conta de novo no Recebimento.",
    action: "Resolver",
    title: "Falta 1 item",
  },
] as const;

test.describe("Publicação", () => {
  for (const state of verificationStates) {
    test(`is blocked while ${state.line.toLowerCase()} (E6)`, async ({ page }) => {
      await signIn(page, own(state.scenario));
      await page.goto(`/producer/events/${exampleDraft}`);
      if (isPhone(page)) {
        // The bar has the way to solve it, or a button that waits.
        await expect(
          state.action === null
            ? button(page, "Publicar")
            : page.getByRole("link", { name: new RegExp(`^${state.action}`) }),
        ).toBeVisible();
      } else {
        await expect(button(page, "Publicar evento")).toBeDisabled();
        await expect(page.getByRole("progressbar", { name: /Itens prontos/ })).toContainText(
          "5 de 6",
        );
      }
      const pending = await openPending(page);
      await expect(pending.getByText(state.title)).toBeVisible();
      await expect(pending.getByText(state.line)).toBeVisible();
      await expect(pending.getByText(state.detail)).toBeVisible();
      if (state.action === null) {
        await expect(pending.getByRole("link")).toHaveCount(0);
      } else {
        await expect(
          pending.getByRole("link", { name: new RegExp(`^${state.action}`) }),
        ).toHaveAttribute("href", "/producer/receiving");
      }
    });
  }

  test("says what the event still misses and leads to it (683:17371)", async ({ page }) => {
    await signIn(page, own("events-verifying"));
    await page.goto(`/producer/events/${draftWithoutCover}`);
    if (isPhone(page)) {
      await expect(visible(page, "Falta a capa")).toBeVisible();
    }
    const pending = await openPending(page);
    await expect(pending.getByText("Faltam 2 itens")).toBeVisible();
    await pending.getByRole("button", { name: "Enviar: Capa do evento" }).click();
    await expect(page).toHaveURL(new RegExp(`/${draftWithoutCover}\\?editar=capa$`));
    const cover = page.getByRole("dialog", { name: "Capa" });
    await chooseCover(page, png("capa.png"));
    await expect(cover.getByRole("button", { name: "Trocar capa" })).toBeVisible();
    await cover.getByRole("button", { name: "Concluir" }).click();
    await expect(cover).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`/${draftWithoutCover}$`));
    await expect(button(page, "Trocar capa")).toBeVisible();
  });

  test("asks before publishing, and then shares the link", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}`);
    const publish = button(page, isPhone(page) ? "Publicar" : "Publicar evento");

    // There is no way back, so it can be left for later (C10).
    await publish.click();
    const confirm = page.getByRole("dialog", { name: "Publicar o evento?" });
    await expect(confirm.getByText(/não volta a ser rascunho/)).toBeVisible();
    await expectDialogFits(confirm);
    await confirm.getByRole("button", { name: isPhone(page) ? "Fechar" : "Agora não" }).click();
    await expect(confirm).toHaveCount(0);
    await expect(visible(page, "Rascunho")).toBeVisible();

    // Touched twice, it is published once and the scene stays.
    await publish.click();
    await confirm.getByRole("button", { name: "Publicar evento" }).dblclick();
    const live = page.getByRole("dialog", { name: "Seu evento está no ar" });
    await expect(live).toBeVisible();
    await expect(live.getByRole("link", { name: "Ver página" })).toHaveAttribute(
      "href",
      "/e/festival-de-inverno",
    );
    await live.getByRole("button", { name: "Copiar link" }).click();
    await expect(live.getByRole("button", { name: "Link copiado" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${new URL(page.url()).origin}/e/festival-de-inverno`,
    );
    await expectDialogFits(live);
    await live.getByRole("button", { name: "Ir para o evento" }).click();
    await expect(live).toHaveCount(0);

    await expect(visible(page, "Publicado")).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Vendas" }).filter({ visible: true }),
    ).toContainText("0 de 300");
    await expect(button(page, "Copiar link")).toBeVisible();
    await expect(page.getByText("Publicar evento")).toHaveCount(0);
  });

  test("a producer no longer ready is read again and blocks it", async ({ page }) => {
    await signIn(page, own("events-not-ready"));
    await page.goto(`/producer/events/${exampleDraft}`);
    await button(page, isPhone(page) ? "Publicar" : "Publicar evento").click();
    await page
      .getByRole("dialog", { name: "Publicar o evento?" })
      .getByRole("button", { name: "Publicar evento" })
      .click();
    const pending = await openPending(page);
    await expect(pending.getByText("Verificação em análise")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Seu evento está no ar" })).toHaveCount(0);
  });

  test("a publication that did not go says so and tries again", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}`);
    await page.route("**/publish", (route) => route.abort());
    await button(page, isPhone(page) ? "Publicar" : "Publicar evento").click();
    await page
      .getByRole("dialog", { name: "Publicar o evento?" })
      .getByRole("button", { name: "Publicar evento" })
      .click();
    await expect(visible(page, "Sem conexão")).toBeVisible();
    await page.unroute("**/publish");
    await button(page, "Tentar de novo").click();
    await expect(page.getByRole("dialog", { name: "Seu evento está no ar" })).toBeVisible();
  });
});

test.describe("On a tablet, with the sidebar open", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test("what stands beside goes over the question, and nothing leaves the page", async ({
    page,
  }) => {
    await signIn(page, own("events"));
    const sideways = () =>
      page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const preview = page.locator('[data-slot="event-preview"]').filter({ visible: true });
    for (const passo of [1, 2, 3]) {
      await page.goto(`/producer/events/${exampleDraft}/details?passo=${passo}`);
      await expect(page.getByRole("navigation", { name: /^Pergunta/ })).toBeVisible();
      expect(await sideways()).toBeLessThanOrEqual(0);
      if (passo > 1) {
        const strip = await preview.boundingBox();
        const title = await page.getByRole("heading", { level: 1 }).boundingBox();
        expect(strip!.y + strip!.height).toBeLessThanOrEqual(title!.y);
      }
    }

    // The publication comes right after the cover, and the list says every name.
    await page.goto(`/producer/events/${exampleDraft}`);
    const card = await page.getByRole("region", { name: "Pronto para publicar" }).boundingBox();
    const name = await question(page, "Festival de Inverno").boundingBox();
    expect(card!.y + card!.height).toBeLessThanOrEqual(name!.y);
    await page.goto("/producer/events?aba=rascunhos");
    const link = page.getByRole("link", { name: "Festival de Inverno" }).first();
    expect(await link.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  });
});

test.describe("With less movement asked for", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("the questions and the publication change at once", async ({ page }) => {
    await signIn(page, own("events"));
    await page.goto(`/producer/events/${exampleDraft}`);
    await page.evaluate(() => {
      document.startViewTransition = () => {
        throw new Error("no scene with less movement");
      };
    });
    await button(page, isPhone(page) ? "Publicar" : "Publicar evento").click();
    await page
      .getByRole("dialog", { name: "Publicar o evento?" })
      .getByRole("button", { name: "Publicar evento" })
      .click();
    await expect(page.getByRole("dialog", { name: "Seu evento está no ar" })).toBeVisible();
    await button(page, "Ir para o evento").click();
    await button(page, "Voltar para Eventos").click();
    await expect(page).toHaveURL(/\/producer\/events$/);
  });
});
