import { emptyForm, type ReceivingForm } from "./receiving-data";
import { maskedCpf, registrationSummary } from "./registration";

const values = (form: ReceivingForm) =>
  Object.fromEntries(registrationSummary(form).rows.map((row) => [row.label, row.value]));

describe("maskedCpf", () => {
  it("shows only the middle, once the CPF is whole", () => {
    expect(maskedCpf("123.456.789-09")).toBe("•••.456.789-••");
    expect(maskedCpf("123.456.789-0")).toBeNull();
    expect(maskedCpf("")).toBeNull();
  });
});

describe("registrationSummary", () => {
  it("is all missing before the first answer", () => {
    expect(registrationSummary(emptyForm).name).toBeNull();
    expect(Object.values(values(emptyForm))).toEqual([null, null, null, null, null]);
  });

  it("shows each answer as it becomes whole", () => {
    const form: ReceivingForm = {
      ...emptyForm,
      personal: { firstName: " Ana ", lastName: "", cpf: "123.456", birthDate: "15/03/19" },
      phone: "(11) 9123",
      address: { ...emptyForm.address, city: "São Paulo" },
    };
    expect(registrationSummary(form).name).toBe("Ana");
    expect(Object.values(values(form))).toEqual([null, null, null, null, null]);

    expect(
      values({
        ...form,
        personal: { ...form.personal, cpf: "123.456.789-09", birthDate: "15/03/1990" },
        phone: "(11) 91234-5678",
        address: { ...form.address, uf: "SP" },
        profile: { ...form.profile, occupation: "Student" },
      }),
    ).toEqual({
      CPF: "•••.456.789-••",
      Nascimento: "15/03/1990",
      Celular: "(11) 91234-5678",
      Cidade: "São Paulo, SP",
      Ocupação: "Estudante",
    });
  });
});
