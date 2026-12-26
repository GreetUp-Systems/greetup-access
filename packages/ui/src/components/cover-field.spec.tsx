import { renderToStaticMarkup } from "react-dom/server";

import { CoverField, type CoverFieldProps } from "./cover-field";

const noop = (): void => undefined;

function render(props: Partial<CoverFieldProps> = {}): string {
  return renderToStaticMarkup(
    <CoverField
      state="empty"
      accept="image/jpeg,image/png,image/webp"
      onFileSelect={noop}
      {...props}
    />,
  );
}

describe("CoverField", () => {
  it("hides the file input from the tab order and from screen readers, with its accept", () => {
    expect(render()).toMatch(
      /<input type="file" accept="image\/jpeg,image\/png,image\/webp" tabindex="-1" aria-hidden="true" class="sr-only"\/>/,
    );
  });

  it("asks for the cover while empty, with the phone's and the desktop's titles", () => {
    const markup = render();
    expect(markup).toContain("Escolha a imagem da capa");
    expect(markup).toContain("Arraste a imagem para cá");
    expect(markup).toContain("JPG, PNG ou WebP até 5 MB, na horizontal");
    expect(markup).toContain("Escolher imagem</button>");
  });

  it("shows the progress while the cover goes, and takes no file", () => {
    const markup = render({ state: "uploading", progress: 20.4, incomingUrl: "blob:cover" });
    expect(markup).toContain("Enviando 20%");
    expect(markup).toContain('src="blob:cover"');
    expect(markup).not.toContain("<button");
    expect(markup).toMatch(/<input type="file"[^>]*disabled=""/);
  });

  it("shows the cover sent with Trocar capa, and never a way to remove it (E7)", () => {
    const markup = render({ state: "sent", previewUrl: "https://covers.test/e1.png" });
    expect(markup).toContain('src="https://covers.test/e1.png"');
    expect(markup).toContain("Trocar capa</button>");
    expect(markup.match(/<button/g)).toHaveLength(1);
    expect(markup).toContain("Capa enviada.");
  });

  it("says why an image could not be used and offers another file", () => {
    const markup = render({
      state: "error",
      errorDetail: "Ela tem 8,4 MB. O limite é 5 MB.",
    });
    expect(markup).toContain("Não foi possível usar esta imagem");
    expect(markup).toContain("Ela tem 8,4 MB. O limite é 5 MB.");
    expect(markup).toContain("Escolher outra imagem</button>");
  });
});
