import { emptyDraft } from "./event-form";
import { previewTexts } from "./event-preview";

describe("previewTexts (C2)", () => {
  it("has a bone for everything before the first answer", () => {
    expect(previewTexts(emptyDraft, [])).toEqual({
      name: null,
      when: null,
      place: null,
      price: null,
    });
  });

  it("shows each answer as it comes", () => {
    const form = { ...emptyDraft, name: " Festival de Inverno ", startDate: "12/10/2026" };
    expect(previewTexts(form, [])).toMatchObject({
      name: "Festival de Inverno",
      when: "Seg, 12 out",
      place: null,
    });
    // A time still being typed is not shown.
    expect(previewTexts({ ...form, startTime: "2" }, []).when).toBe("Seg, 12 out");
    expect(previewTexts({ ...form, startTime: "21:00" }, []).when).toBe("Seg, 12 out · 21:00");
    const city = { code: 3550308, name: "São Paulo", uf: "SP" };
    expect(previewTexts({ ...form, city }, []).place).toBe("São Paulo, SP");
    expect(previewTexts({ ...form, city, venueName: "Casa Fluida" }, []).place).toBe(
      "Casa Fluida · São Paulo, SP",
    );
  });

  it("shows the lowest price, or the only one", () => {
    expect(previewTexts(emptyDraft, [{ priceCents: 24000 }, { priceCents: 12050 }]).price).toEqual({
      label: "A partir de",
      value: "R$ 120,50",
    });
    expect(previewTexts(emptyDraft, [{ priceCents: 12000 }]).price).toEqual({
      label: "Ingresso",
      value: "R$ 120",
    });
  });
});
