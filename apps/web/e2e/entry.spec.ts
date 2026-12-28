import { randomUUID } from "node:crypto";

import { expect, type Page, test } from "@playwright/test";
import encodeQR from "qr";

// Entrada (SPEC-009 §8): the door, the reader and the typed code. The camera is a canvas where the test
// draws real QR codes, read by the same library the browsers without a detector use.
const eventId = "d0000000-0000-4000-8000-000000000001";
const isPhone = (page: Page): boolean => (page.viewportSize()?.width ?? 0) < 768;

/** 21h42 of October 12 in Brasília: the festival started 42 minutes ago. */
const tonight = new Date("2026-10-13T00:42:00.000Z");

const ticketToken = (n: number): string => `AT1.${String(n).padStart(32, "0")}.${"A".repeat(43)}`;

interface FakeCamera {
  show: (modules: boolean[][] | null) => void;
}

async function open(
  page: Page,
  { scenario = "door-open", path = "/producer/entry", camera = "canvas" } = {},
): Promise<void> {
  await page.clock.setFixedTime(tonight);
  await page.addInitScript(
    ({ session, kind }) => {
      window.localStorage.setItem("access-e2e-session", session);
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext("2d")!;
      let shown: boolean[][] | null = null;
      setInterval(() => {
        context.fillStyle = "#6b6460";
        context.fillRect(0, 0, 640, 480);
        if (shown !== null) {
          const side = 300 / shown.length;
          context.fillStyle = "#fbf7ef";
          context.fillRect(170, 90, 300, 300);
          context.fillStyle = "#140b12";
          shown.forEach((row, y) =>
            row.forEach((dark, x) => {
              if (dark) {
                context.fillRect(170 + x * side, 90 + y * side, side + 0.5, side + 0.5);
              }
            }),
          );
        }
      }, 60);
      (window as unknown as { camera: FakeCamera }).camera = {
        show: (modules) => (shown = modules),
      };
      navigator.mediaDevices.getUserMedia = () =>
        kind === "canvas"
          ? Promise.resolve(canvas.captureStream(15))
          : Promise.reject(
              new DOMException("", kind === "blocked" ? "NotAllowedError" : "NotFoundError"),
            );
    },
    { session: `${scenario}~${randomUUID()}`, kind: camera },
  );
  await page.goto(path);
}

/** Holds a code in front of the camera, or takes it away. */
async function show(page: Page, text: string | null): Promise<void> {
  const modules = text === null ? null : encodeQR(text, "raw", { border: 4 });
  await page.evaluate(
    (value) => (window as unknown as { camera: FakeCamera }).camera.show(value),
    modules,
  );
}

const reader = (page: Page) => page.getByRole("dialog", { name: "Festival de Inverno" });
const result = (page: Page) => page.locator('[data-slot="scan-result"]');
const read = (page: Page) => page.getByRole("button", { name: "Ler ingressos" });

test("the door says who went in, by type and the last ones", async ({ page }) => {
  await open(page);

  const door = page.getByRole("region", { name: "Festival de Inverno" });
  await expect(door.getByText("Hoje, 21h · Casa Fluida")).toBeVisible();
  await expect(door.getByRole("progressbar", { name: "Entraram" })).toContainText(
    "38de 120 entraram",
  );
  await expect(door.getByText("29 de 90")).toBeVisible();
  await expect(door.getByText("9 de 30")).toBeVisible();
  const last = page.getByRole("region", { name: "Últimas entradas" });
  await expect(last.getByRole("listitem").filter({ visible: true })).toHaveCount(
    isPhone(page) ? 4 : 6,
  );
  await expect(last.getByRole("listitem").first()).toContainText("AX-0038");
  const navigation = page.getByRole("navigation", { name: "Navegação" }).filter({ visible: true });
  await expect(navigation.getByRole("link", { name: "Entrada" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("a valid ticket goes in by itself, and again it was already used", async ({ page }) => {
  await open(page);
  await read(page).click();
  await expect(page).toHaveURL(new RegExp(`/producer/entry/${eventId}/scan$`));
  await expect(reader(page).getByText("Aponte para o QR Code")).toBeVisible();

  await show(page, ticketToken(39));
  await expect(result(page)).toContainText("Entrada liberada");
  await expect(result(page)).toContainText("AX-0039");
  await expect(reader(page).getByText("39 de 120 entraram").first()).toBeVisible();
  // It leaves alone, and the same phone still in front of the camera is not read again.
  await expect(result(page)).toBeHidden();
  await page.waitForTimeout(600);
  await expect(result(page)).toBeHidden();

  await show(page, null);
  await page.waitForTimeout(1_700);
  await show(page, ticketToken(39));
  await expect(result(page)).toContainText("Já utilizado");
  await expect(result(page)).toContainText("Usado às 21:42");
  await show(page, null);
  await page.keyboard.press("Enter");
  await expect(result(page)).toBeHidden();

  // The browser's back closes the reader over the door, which knows who went in.
  await page.goBack();
  await expect(reader(page)).toBeHidden();
  await expect(page.getByRole("progressbar", { name: "Entraram" })).toContainText("39");
  await expect(page.getByRole("listitem").filter({ hasText: "AX-0039" })).toBeVisible();
});

test("the holder's name stays on the screen, to compare with a document", async ({ page }) => {
  await open(page, { path: `/producer/entry/${eventId}/scan` });

  await show(page, ticketToken(51));
  await expect(result(page)).toContainText("João Pedro Teixeira");
  await expect(result(page)).toContainText("Confira com o documento da pessoa.");
  // Longer than a result without a name stays: only who is at the door goes on.
  await page.waitForTimeout(2_800);
  await expect(result(page)).toContainText("Entrada liberada");
  await show(page, null);
  await result(page).getByRole("button", { name: "Próximo ingresso" }).click();
  await expect(result(page)).toBeHidden();

  await show(page, ticketToken(61));
  await expect(result(page)).toContainText("Este evento pede CPF: confira o nome e o número.");
  await expect(result(page)).toContainText("CPF •••.982.247-••");
  const sheet = await result(page).boundingBox();
  const finder = await page.locator('[data-slot="viewfinder"]').boundingBox();
  expect((finder?.y ?? 0) + (finder?.height ?? 0)).toBeLessThanOrEqual(sheet?.y ?? 0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listitem").filter({ hasText: "AX-0061" })).toContainText(
    "João Pedro Teixeira",
  );
});

test("tells another event's ticket and a code that is not a ticket", async ({ page }) => {
  await open(page, { path: `/producer/entry/${eventId}/scan` });

  await show(page, ticketToken(440));
  await expect(result(page)).toContainText("Outro evento");
  await expect(result(page)).toContainText("Este ingresso é de Noite de Jazz");

  const asked: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/check-ins")) {
      asked.push(request.url());
    }
  });
  await show(page, "https://example.com/menu");
  await result(page).getByRole("button", { name: "Próximo ingresso" }).click();
  await expect(result(page)).toContainText("Ingresso inválido");
  await expect(result(page)).not.toContainText("AX-");
  expect(asked).toEqual([]);

  // Opened by its address, the reader closes onto the door.
  await page.keyboard.press("Escape");
  await expect(reader(page)).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/producer/entry/${eventId}$`));
});

test("a lost answer is asked again as the same reading", async ({ page }) => {
  await open(page);
  const attempts: unknown[] = [];
  await page.route("**/check-ins", async (route) => {
    attempts.push(route.request().postDataJSON());
    if (attempts.length === 1) {
      // The API lets the person in, and its answer never arrives.
      await route.fetch();
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await read(page).click();
  await show(page, ticketToken(39));

  await expect(result(page)).toContainText("Sem conexão");
  await result(page).getByRole("button", { name: "Tentar de novo" }).click();
  await expect(result(page)).toContainText("Entrada liberada");
  expect(attempts).toHaveLength(2);
  expect(attempts[1]).toEqual(attempts[0]);
});

test("a typed code is checked with the person before going in", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Digitar código" }).click();
  const code = page.getByRole("textbox", { name: "Código do ingresso" });

  await code.fill("500");
  await page.getByRole("button", { name: "Conferir" }).click();
  await expect(page.getByText("Não há ingresso AX-0500 neste evento.")).toBeVisible();

  await code.fill("12");
  await code.press("Enter");
  await expect(page.getByRole("dialog", { name: "Este ingresso já entrou" })).toBeVisible();
  await page.getByRole("button", { name: "Digitar outro código" }).click();

  await code.fill("77");
  await code.press("Enter");
  const check = page.getByRole("dialog", { name: "Confira com a pessoa" });
  await expect(check).toContainText("AX-0077");
  await expect(check).toContainText("mar•••@gmail.com");
  await expect(
    page.getByRole("progressbar", { name: "Entraram", includeHidden: true }),
  ).toContainText("38");
  await check.getByRole("button", { name: "Liberar entrada" }).click();
  await expect(check).toBeHidden();
  await expect(page.getByRole("progressbar", { name: "Entraram" })).toContainText("39");
  await expect(page.getByRole("listitem").first()).toBeVisible();
  await expect(page.getByText("AX-0077").first()).toBeVisible();
});

test("a typed code of a ticket with a holder asks for the document", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Digitar código" }).click();
  await page.getByRole("textbox", { name: "Código do ingresso" }).fill("61");
  await page.keyboard.press("Enter");

  const check = page.getByRole("dialog", { name: "Confira com a pessoa" });
  await expect(check).toContainText("João Pedro Teixeira");
  await expect(check).toContainText("•••.982.247-••");
  await expect(check).toContainText("Peça o documento. Se o nome bater com este, pode liberar.");
  await check.getByRole("button", { name: "Liberar entrada" }).click();
  await expect(check).toBeHidden();
  await expect(page.getByRole("listitem").filter({ hasText: "AX-0061" })).toBeVisible();
});

test("without the camera, says why and still takes a typed code", async ({ page }) => {
  await open(page, { camera: "blocked" });
  await read(page).click();
  await expect(reader(page).getByRole("heading", { name: "Libere a câmera" })).toBeVisible();
  await reader(page).getByRole("button", { name: "Digitar código" }).click();
  await page.getByRole("textbox", { name: "Código do ingresso" }).fill("77");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Liberar entrada" }).click();
  await expect(result(page)).toContainText("Entrada liberada");
  await expect(result(page)).toContainText("AX-0077");
});

test("two doors open at once: the producer chooses, and can change", async ({ page }) => {
  await open(page, { scenario: "door-two" });
  await expect(page.getByText(/Dois eventos estão com a porta aberta/)).toBeVisible();
  await page.getByRole("button", { name: /Noite de Jazz/ }).click();
  await expect(page.getByRole("region", { name: "Noite de Jazz" })).toBeVisible();
  await page.getByRole("button", { name: "Trocar evento" }).click();
  await expect(page.getByRole("button", { name: /Festival de Inverno/ })).toBeVisible();
});

test("before the door opens, says when; there is nothing to read", async ({ page }) => {
  await open(page, { scenario: "door-before" });
  await expect(
    page.getByText(
      "Você começa a ler os ingressos em 13 de outubro às 9h, 12 horas antes do evento.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Quem vem" })).toContainText("90 ingressos");
  await expect(read(page)).toBeHidden();
});

test("after the event, says how it was", async ({ page }) => {
  await open(page, { scenario: "door-after" });
  await expect(page.getByRole("progressbar", { name: "Entraram" })).toContainText("111");
  await expect(page.getByRole("region", { name: "Como foi" })).toContainText("Não vieram9");
  await expect(read(page)).toBeHidden();
});

test("without an event, invites to create one", async ({ page }) => {
  await open(page, { scenario: "door-none" });
  await expect(
    page.getByRole("heading", { name: "A porta do seu evento fica aqui" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Criar evento" })).toHaveAttribute(
    "href",
    "/producer/events/new",
  );
});

test("with the door open, the Painel says who went in and leads to the reader", async ({
  page,
}) => {
  await open(page, { path: "/producer" });
  const card = page.getByRole("region", { name: "Porta aberta" });
  await expect(card).toContainText("Festival de Inverno");
  await expect(card).toContainText("Agora");
  await expect(card).toContainText("38 de 120");
  await expect(card).toContainText("21:41");
  await expect(card.getByRole("progressbar", { name: "Entraram" })).toContainText("32%");

  await card.getByRole("link", { name: "Ler ingressos" }).click();
  await expect(page).toHaveURL(new RegExp(`/producer/entry/${eventId}/scan$`));
  await expect(reader(page).getByText("Aponte para o QR Code")).toBeVisible();
});

test("before the door opens, the Painel keeps the sales of the next event", async ({ page }) => {
  await open(page, { scenario: "door-before", path: "/producer" });
  await expect(page.getByRole("region", { name: "Próximo evento" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Porta aberta" })).toHaveCount(0);
});
