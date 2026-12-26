import { digitsOnly } from "./masks";
import type { ReceivingForm } from "./receiving-data";
import { occupationOptions } from "./receiving-options";

// "Seu cadastro" (SPEC-015 15H, F11): what the producer has answered so far, as the card beside the
// questions shows it. It only repeats the page's memory; nothing here is kept.

export interface RegistrationSummary {
  name: string | null;
  rows: Array<{ label: string; value: string | null }>;
}

/** The CPF with only its middle in sight, once it is whole. */
export function maskedCpf(cpf: string): string | null {
  const digits = digitsOnly(cpf);
  return digits.length === 11 ? `•••.${digits.slice(3, 6)}.${digits.slice(6, 9)}-••` : null;
}

export function registrationSummary(form: ReceivingForm): RegistrationSummary {
  const { personal, address, profile } = form;
  const name = `${personal.firstName.trim()} ${personal.lastName.trim()}`.trim();
  const occupation = occupationOptions.find((option) => option.value === profile.occupation);
  const located = address.city.trim() !== "" && address.uf !== "";
  return {
    name: name === "" ? null : name,
    rows: [
      { label: "CPF", value: maskedCpf(personal.cpf) },
      { label: "Nascimento", value: personal.birthDate.length === 10 ? personal.birthDate : null },
      { label: "Celular", value: digitsOnly(form.phone).length >= 10 ? form.phone : null },
      { label: "Cidade", value: located ? `${address.city.trim()}, ${address.uf}` : null },
      { label: "Ocupação", value: occupation?.label ?? null },
    ],
  };
}
