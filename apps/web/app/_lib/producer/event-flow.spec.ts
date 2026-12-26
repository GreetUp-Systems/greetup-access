import {
  detailsHref,
  editHref,
  eventHref,
  eventRoute,
  newEventStepHref,
  publicEventPath,
  questionAction,
  questionHref,
  resolvePasso,
} from "./event-flow";

describe("the event's addresses", () => {
  it("give each question and each edition its own address", () => {
    expect(newEventStepHref()).toBe("/producer/events/new");
    expect(newEventStepHref(3)).toBe("/producer/events/new?passo=3");
    expect(eventHref("e1")).toBe("/producer/events/e1");
    expect(detailsHref("e1")).toBe("/producer/events/e1/details");
    expect(detailsHref("e1", 3)).toBe("/producer/events/e1/details?passo=3");
    expect(editHref("e1", "data")).toBe("/producer/events/e1?editar=data");
    expect(publicEventPath("festival-de-inverno")).toBe("/e/festival-de-inverno");
  });
});

describe("resolvePasso", () => {
  it("shows a passo once the ones before it are done", () => {
    expect(resolvePasso(1, 0, 3)).toEqual({ kind: "show", passo: 1 });
    expect(resolvePasso(2, 1, 3)).toEqual({ kind: "show", passo: 2 });
    expect(resolvePasso(1, 3, 3)).toEqual({ kind: "show", passo: 1 });
    expect(resolvePasso(3, 3, 3)).toEqual({ kind: "show", passo: 3 });
  });

  it("leads a passo not yet open to the first pending one", () => {
    expect(resolvePasso(3, 0, 3)).toEqual({ kind: "redirect", passo: 1 });
    expect(resolvePasso(4, 1, 4)).toEqual({ kind: "redirect", passo: 2 });
    expect(resolvePasso(9, 4, 4)).toEqual({ kind: "redirect", passo: 4 });
  });
});

describe("the six questions", () => {
  it("are counted together, three in the creation and three in the draft", () => {
    expect([1, 2, 3].map((question) => questionHref(question, "e1"))).toEqual([
      "/producer/events/new",
      "/producer/events/new?passo=2",
      "/producer/events/new?passo=3",
    ]);
    expect([4, 5, 6].map((question) => questionHref(question, "e1"))).toEqual([
      "/producer/events/e1/details",
      "/producer/events/e1/details?passo=2",
      "/producer/events/e1/details?passo=3",
    ]);
  });

  it("say on the button what happens (C6)", () => {
    const action = (question: number, created: boolean, empty = false): string =>
      questionAction(question, { created, empty });
    expect(action(1, false)).toBe("Continuar");
    expect(action(3, false)).toBe("Criar rascunho");
    // Back from the cover, the draft is not created again.
    expect(action(3, true)).toBe("Continuar");
    expect(action(4, true, true)).toBe("Deixar para depois");
    expect(action(4, true)).toBe("Continuar");
    expect(action(6, true, true)).toBe("Deixar para depois");
    expect(action(6, true)).toBe("Concluir");
  });
});

describe("eventRoute", () => {
  it("reads the screen from the address", () => {
    expect(eventRoute("/producer/events/new")).toEqual({ screen: "create" });
    expect(eventRoute("/producer/events/e1")).toEqual({ screen: "page", eventId: "e1" });
    expect(eventRoute("/producer/events/e1/details")).toEqual({ screen: "details", eventId: "e1" });
    expect(eventRoute("/producer/events/e%201/")).toEqual({ screen: "page", eventId: "e 1" });
  });
});
