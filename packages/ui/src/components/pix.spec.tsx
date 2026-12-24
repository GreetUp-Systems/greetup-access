import { renderToStaticMarkup } from "react-dom/server";

import { Pix, type PixProps } from "./pix";

function render(props: Partial<PixProps> & Pick<PixProps, "state">): string {
  return renderToStaticMarkup(
    <Pix total="R$ 80,65" description="Noite de Teste · 1 × Pista" code="00020126" {...props} />,
  );
}

describe("Pix", () => {
  it("keeps one plate in every state, and the code only while it can be paid", () => {
    for (const [state, plate, readable] of [
      ["generating", "loading", false],
      ["awaiting", "code", true],
      ["copied", "code", true],
      ["received", "received", false],
      ["failed", "failed", false],
    ] as const) {
      const markup = render({ state });
      expect(markup.match(/data-slot="qr-plate"/g)).toHaveLength(1);
      expect(markup).toContain(`data-state="${plate}"`);
      expect(markup.includes('aria-label="QR Code do Pix"')).toBe(readable);
    }
  });

  it("holds the size of the card with the code while generating, out of everyone's reach", () => {
    const markup = render({ state: "generating", code: undefined });
    expect(markup).toContain("Gerando seu código. Leva um instante.");
    expect(markup).toMatch(/<div inert="" class="[^"]*invisible[^"]*">.*Copiar código/);
  });

  it("changes the words of a long wait", () => {
    expect(render({ state: "awaiting" })).toContain("Abra o app do seu banco e escolha Pix.");
    expect(render({ state: "awaiting", wait: "middle" })).toContain("Esta tela muda sozinha.");
    expect(render({ state: "copied", wait: "long" })).toContain("Ainda não recebemos o Pix.");
    expect(render({ state: "received" })).toContain("Não precisa pagar de novo.");
    expect(render({ state: "received", wait: "long" })).toContain(
      "Está demorando mais que o normal.",
    );
    // The code left selected to be copied by hand is still the way out.
    expect(render({ state: "awaiting", wait: "long", copyFailed: true })).toContain(
      "O código está selecionado acima.",
    );
  });

  it("says when the money went back", () => {
    expect(render({ state: "failed" })).toContain("O pagamento não foi concluído.");
    expect(render({ state: "failed", refunded: true })).toContain("O Pix foi devolvido para você.");
  });
});
