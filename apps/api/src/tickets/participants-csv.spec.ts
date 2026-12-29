import { participantsCsv } from "./participants-csv";
import { type ParticipantRecord } from "./participants.types";

const marina: ParticipantRecord = {
  ticketId: "00000000-0000-4000-8000-000000000001",
  tokenId: 42,
  ticketType: "Pista",
  firstName: "Marina",
  lastName: "Conceição",
  email: "marina@example.com",
  documentMasked: "•••.982.247-••",
  purchasedAt: new Date("2026-12-19T02:05:00Z"),
  checkedInAt: null,
  sortName: "marina conceicao",
};

const lines = (csv: string): string[] => csv.replace("\uFEFF", "").split("\r\n");

describe("participantsCsv (SPEC-012 P5)", () => {
  it("opens in Excel as it is: UTF-8 mark, semicolons and the time of Brasília", () => {
    const csv = participantsCsv(
      [marina, { ...marina, checkedInAt: new Date("2027-01-28T02:10:00Z") }],
      { withDocument: true },
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(lines(csv)).toEqual([
      "Nome;Sobrenome;E-mail;CPF;Tipo de ingresso;Código;Compra;Entrada",
      "Marina;Conceição;marina@example.com;•••.982.247-••;Pista;AX-0042;18/12/2026 23:05;",
      "Marina;Conceição;marina@example.com;•••.982.247-••;Pista;AX-0042;18/12/2026 23:05;27/01/2027 23:10",
      "",
    ]);
  });

  it("has no CPF column in an event that does not ask for it", () => {
    expect(lines(participantsCsv([], { withDocument: false }))[0]).toBe(
      "Nome;Sobrenome;E-mail;Tipo de ingresso;Código;Compra;Entrada",
    );
  });

  it("keeps the cells apart, and leaves empty what a ticket does not have yet", () => {
    const [, line] = lines(
      participantsCsv(
        [
          {
            ...marina,
            tokenId: null,
            firstName: null,
            lastName: null,
            ticketType: 'Área "A"; frente',
          },
        ],
        { withDocument: false },
      ),
    );
    expect(line).toBe(';;marina@example.com;"Área ""A""; frente";;18/12/2026 23:05;');
  });

  it.each(["=1+1", "+cmd", "-2", "@sum", "\tx"])("does not let %j run as a formula", (value) => {
    const [, line] = lines(
      participantsCsv([{ ...marina, ticketType: value }], { withDocument: false }),
    );
    expect(line).toContain(`;'${value};`);
  });
});
