import { questions, revenueNote, simulationRange, story } from "./producers-page";

const terms = {
  ticketMinPriceCents: 6_000,
  withdrawalMinDollarCents: 1_000,
  monthlyLimitCents: 5_680_000,
};
const answer = (question: string, from = questions(terms)): string | undefined =>
  from.find((each) => each.question === question)?.answer;

describe("the questions of Para produtores", () => {
  it("take the numbers from the API (S40)", () => {
    expect(answer("Como faço o saque?")).toContain("O saque mínimo é de US$ 10.");
    expect(answer("Existe valor mínimo por ingresso?")).toContain("a partir de R$ 60.");
  });

  it("leave out what depends on a number that did not come", () => {
    const without = questions(null);
    expect(answer("Como faço o saque?", without)).not.toContain("mínimo");
    expect(answer("Existe valor mínimo por ingresso?", without)).toBeUndefined();
    expect(without).toHaveLength(questions(terms).length - 1);
  });

  it("say the limits plainly (S37)", () => {
    expect(answer("Em que moeda o saldo é mantido?")).toContain("pode subir ou cair");
    expect(answer("Posso vender como empresa?")).toContain("US$ 10 mil por mês");
  });
});

describe("the simulation", () => {
  it("starts at the minimum price", () => {
    expect(simulationRange(terms).price).toMatchObject({ min: 60, initial: 120, max: 600 });
    expect(simulationRange({ ...terms, ticketMinPriceCents: 6_550 }).price.min).toBe(70);
    expect(simulationRange(null).price.min).toBe(60);
  });
});

describe("the note under the revenue", () => {
  it("warns of the month's limit only over it, with the rate of the moment", () => {
    expect(revenueNote(5_680_000, terms)).toContain("dólar digital");
    expect(revenueNote(5_680_001, terms)).toBe(
      "Acima do limite mensal de recebimento para pessoa física: US$ 10 mil, hoje cerca de R$ 56 mil.",
    );
  });

  it("does not guess the limit without the quotation", () => {
    expect(revenueNote(60_000_000, { ...terms, monthlyLimitCents: null })).toContain(
      "dólar digital",
    );
    expect(revenueNote(60_000_000, null)).toContain("dólar digital");
  });
});

it("tells the story in five moments, each with its screen", () => {
  expect(new Set(story.map(({ screen }) => screen)).size).toBe(5);
});
