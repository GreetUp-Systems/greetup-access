import { renderToStaticMarkup } from "react-dom/server";

import { DocumentField, type DocumentFieldProps } from "./document-field";

const noop = (): void => undefined;

function render(props: Partial<DocumentFieldProps> = {}): string {
  return renderToStaticMarkup(
    <DocumentField
      state="empty"
      guide="front"
      label="Frente do RG"
      formats="JPG, PNG ou PDF até 3 MB"
      accept="application/pdf,image/jpeg,image/png"
      onFileSelect={noop}
      {...props}
    />,
  );
}

describe("DocumentField", () => {
  it("hides the file input from the tab order and from screen readers, with its accept", () => {
    expect(render()).toMatch(
      /<input type="file" accept="application\/pdf,image\/jpeg,image\/png" tabindex="-1" aria-hidden="true" class="sr-only"\/>/,
    );
  });

  it("names the button by its words and by what the file is", () => {
    const markup = render();
    const ids = /<button[^>]*aria-labelledby="([^"]+)"/.exec(markup)?.[1]?.split(" ") ?? [];
    expect(ids).toHaveLength(2);
    expect(markup).toContain(`id="${ids[0]}"`);
    expect(markup).toContain(`id="${ids[1]}" class="sr-only">Frente do RG<`);
  });

  it("shows the guide only while there is no file", () => {
    expect(render()).toContain("document-guide");
    expect(render({ state: "sent", previewUrl: "blob:1" })).not.toContain("document-guide");
  });

  it("rises with what has been sent, without an action", () => {
    const markup = render({ state: "uploading", previewUrl: "blob:1", progress: 41.6 });
    expect(markup).toContain("--sent:42%");
    expect(markup).toMatch(/Enviando (<!-- -->)?42(<!-- -->)?%/);
    expect(markup).not.toContain("<button");
    expect(markup).toContain("disabled");
  });

  it("shows the photo once sent, or the name of a PDF, and announces it", () => {
    const photo = render({ state: "sent", previewUrl: "blob:1", fileName: "rg.jpg" });
    expect(photo).toContain('src="blob:1" alt="Frente do RG"');
    expect(photo).toContain(">Trocar<");
    expect(photo).toMatch(/aria-live="polite"[^>]*>Frente do RG: rg.jpg enviado\.</);

    const pdf = render({ state: "sent", fileName: "rg.pdf" });
    expect(pdf).not.toContain("<img");
    expect(pdf).toContain(">rg.pdf<");
  });

  it("says what went wrong under the frame, described by the button", () => {
    const markup = render({ state: "error", error: "PDF maior que 3 MB. Escolha outro arquivo." });
    const id = /aria-describedby="([^"]+)"/.exec(markup)?.[1];
    expect(markup).toContain(`<p role="alert" data-slot="field-error"`);
    expect(markup).toContain(`id="${id}"`);
    expect(markup).toContain('data-state="error"');
  });
});
