import type {
  AnnualRevenue,
  CustomerDraft,
  FundsSource,
  IdDocumentType,
  IndividualCustomerInput,
  MonthlyVolume,
  Occupation,
  ProofOfAddressType,
  WealthSource,
} from "../api/onboarding";
import { birthDateForApi, formatBirthDate, parseBirthDate } from "./birth-date";
import { isBrazilianUf } from "./cep";
import { isValidCpf } from "./cpf";
import { digitsOnly, maskCep, maskCpf, maskPhone } from "./masks";
import { internationalPhone } from "./phone";

// Seus dados and Documentos of the Recebimento (SPEC-015 §6, R8, R10, R12, R13): what the producer types,
// how each passo is checked, and the customer the API takes. The values stay in the page's memory
// until the submission; nothing here is stored.

/** Seus dados · 1 Quem é você, as typed: the CPF and the date with their masks. */
export interface PersonalFields {
  firstName: string;
  lastName: string;
  cpf: string;
  birthDate: string;
}

/** Seus dados · 3 Endereço: the CEP first, then what ViaCEP fills and the producer completes. */
export interface AddressFields {
  cep: string;
  street: string;
  number: string;
  complement: string;
  city: string;
  /** One of the 27 UFs, or "" while none is chosen. */
  uf: string;
}

/** Seus dados · 4 to 8, one question for each: "" while nothing is chosen. */
export interface ProfileFields {
  occupation: Occupation | "";
  annualRevenue: AnnualRevenue | "";
  monthlyVolume: MonthlyVolume | "";
  fundsSource: FundsSource | "";
  wealthSource: WealthSource | "";
}

export interface ReceivingForm {
  personal: PersonalFields;
  /** Seus dados · 2 Celular, masked: "(11) 91234-5678". */
  phone: string;
  address: AddressFields;
  profile: ProfileFields;
  /** Documentos · 1: the number printed on the document chosen. */
  documentNumber: string;
  /** Documentos · 5 Comprovante de endereço: what the file is. */
  proofType: ProofOfAddressType | "";
}

/** The questions of Seus dados, one per screen (F8), as the progress names them. */
export const dataQuestions = [
  "Quem é você",
  "Celular",
  "Endereço",
  "Ocupação",
  "Renda por ano",
  "Vendas por mês",
  "Origem do dinheiro",
  "Patrimônio",
] as const;

/** The passos of Seus dados. */
export const DATA_PASSOS = dataQuestions.length;

export const emptyForm: ReceivingForm = {
  personal: { firstName: "", lastName: "", cpf: "", birthDate: "" },
  phone: "",
  address: { cep: "", street: "", number: "", complement: "", city: "", uf: "" },
  profile: {
    occupation: "",
    annualRevenue: "",
    monthlyVolume: "",
    fundsSource: "",
    wealthSource: "",
  },
  documentNumber: "",
  proofType: "",
};

/** Seus dados · 4 to 8, in the order they are asked. */
const profileQuestions = [
  "occupation",
  "annualRevenue",
  "monthlyVolume",
  "fundsSource",
  "wealthSource",
] as const satisfies ReadonlyArray<keyof ProfileFields>;

/** A field left empty, or filled with what is not a CPF, a date or a phone. */
export type FieldProblem = "required" | "invalid";

/** The messages of the forms (SPEC-015 §6, F10): what "Continuar" misses, or a field left wrong. */
export const fieldMessages = {
  required: "Preencha este campo.",
  option: "Escolha uma opção.",
  cep: "Digite os 8 números do CEP.",
  file: "Escolha um arquivo.",
  uploading: "Espere o envio terminar.",
  cpf: "CPF inválido. Confira os números.",
  birthDate: "Data inválida. Use DD/MM/AAAA.",
  phone: "Telefone inválido. Use DDD e número.",
} as const;

/** What is wrong with one field of Quem é você; null when it is fine. */
export function personalProblem(
  field: keyof PersonalFields,
  value: string,
  today: Date = new Date(),
): FieldProblem | null {
  if (value.trim() === "") {
    return "required";
  }
  if (field === "cpf") {
    return isValidCpf(value) ? null : "invalid";
  }
  if (field === "birthDate") {
    return parseBirthDate(value, today).ok ? null : "invalid";
  }
  return null;
}

/** The problem of each field of Quem é você, in the order of the screen. */
export function personalProblems(
  personal: PersonalFields,
  today: Date = new Date(),
): Partial<Record<keyof PersonalFields, FieldProblem>> {
  const problems: Partial<Record<keyof PersonalFields, FieldProblem>> = {};
  for (const field of ["firstName", "lastName", "cpf", "birthDate"] as const) {
    const problem = personalProblem(field, personal[field], today);
    if (problem !== null) {
      problems[field] = problem;
    }
  }
  return problems;
}

export function phoneProblem(phone: string): FieldProblem | null {
  if (phone.trim() === "") {
    return "required";
  }
  return internationalPhone(phone) === null ? "invalid" : null;
}

/** The message under a field of Seus dados for its problem. */
export function fieldMessage(field: keyof PersonalFields | "phone", problem: FieldProblem): string {
  if (problem === "invalid" && (field === "cpf" || field === "birthDate" || field === "phone")) {
    return fieldMessages[field];
  }
  return fieldMessages.required;
}

/** What Endereço misses, by field: only the CEP while it is not whole; the complement is optional. */
export function addressProblems(
  address: AddressFields,
): Partial<Record<keyof AddressFields, string>> {
  if (digitsOnly(address.cep).length < 8) {
    return { cep: fieldMessages.cep };
  }
  const problems: Partial<Record<keyof AddressFields, string>> = {};
  for (const field of ["street", "number", "city"] as const) {
    if (address[field].trim() === "") {
      problems[field] = fieldMessages.required;
    }
  }
  if (!isBrazilianUf(address.uf)) {
    problems.uf = fieldMessages.option;
  }
  return problems;
}

/**
 * How many passos of Seus dados are done in a row, 0 to 8: the next one is the first pending.
 * A later passo never counts before an earlier one is right.
 */
export function dataPassosDone(form: ReceivingForm, today: Date = new Date()): number {
  if (Object.keys(personalProblems(form.personal, today)).length > 0) {
    return 0;
  }
  if (phoneProblem(form.phone) !== null) {
    return 1;
  }
  if (Object.keys(addressProblems(form.address)).length > 0) {
    return 2;
  }
  const { profile } = form;
  const missing = profileQuestions.findIndex((field) => profile[field] === "");
  return missing === -1 ? DATA_PASSOS : 3 + missing;
}

/** "Rua Augusta, 1200" back into the street and the number; without a comma, all is the street. */
export function splitAddressLine(line: string): { street: string; number: string } {
  const index = line.lastIndexOf(",");
  if (index < 0) {
    return { street: line.trim(), number: "" };
  }
  return { street: line.slice(0, index).trim(), number: line.slice(index + 1).trim() };
}

const brazilianDocuments: readonly IdDocumentType[] = ["ID_CARD", "DRIVERS", "PASSPORT"];

/** BlindPay shows only the middle of a CPF, "***.982.247-**": it is asked again, not half filled. */
function wholeCpf(taxId: string | null): string {
  return digitsOnly(taxId ?? "").length === 11 ? maskCpf(taxId ?? "") : "";
}

/**
 * The refused attempt's data in the form of the new one (SPEC-015 R2): the CPF, the date, the phone
 * and the CEP in their masks, the street and the number apart again, and the document type when it
 * is one of the three Brazilian documents. The files are always sent again.
 */
export function formFromDraft(draft: CustomerDraft): {
  form: ReceivingForm;
  documentType: IdDocumentType | null;
} {
  const text = (value: string | null): string => value?.trim() ?? "";
  const { street, number } = splitAddressLine(text(draft.addressLine1));
  const uf = text(draft.stateProvinceRegion).toUpperCase();
  return {
    form: {
      personal: {
        firstName: text(draft.firstName),
        lastName: text(draft.lastName),
        cpf: wholeCpf(draft.taxId),
        birthDate: draft.dateOfBirth === null ? "" : (formatBirthDate(draft.dateOfBirth) ?? ""),
      },
      phone: maskPhone(text(draft.phoneNumber)),
      address: {
        cep: maskCep(text(draft.postalCode)),
        street,
        number,
        complement: text(draft.addressLine2),
        city: text(draft.city),
        uf: isBrazilianUf(uf) ? uf : "",
      },
      profile: {
        occupation: draft.occupation ?? "",
        annualRevenue: draft.estimatedAnnualRevenue ?? "",
        monthlyVolume: draft.expectedMonthlyVolume ?? "",
        fundsSource: draft.sourceOfFundsDocType ?? "",
        wealthSource: draft.sourceOfWealth ?? "",
      },
      documentNumber: text(draft.idDocNumber),
      proofType: draft.proofOfAddressDocType ?? "",
    },
    documentType:
      draft.idDocType !== null && brazilianDocuments.includes(draft.idDocType)
        ? draft.idDocType
        : null,
  };
}

/** A file of the verification sent to BlindPay: its name on the screen and its reference. */
export interface SentFile {
  name: string;
  fileUrl: string;
}

/** The document's sides, the selfie and the proof of address. */
export type DocumentSlot = "front" | "back" | "selfie" | "proof";

/** The files each document asks for: RG and CNH have a back, the passport only its photo page. */
export function documentSlots(type: IdDocumentType): readonly DocumentSlot[] {
  return type === "PASSPORT" ? ["front", "selfie", "proof"] : ["front", "back", "selfie", "proof"];
}

/**
 * The customer of "Enviar para verificação" (SPEC-015 §6): an individual of KYC Standard with the
 * accepted terms. The CPF and the CEP go as digits, the phone as +55, the birth date as the API's
 * date-time, the street and the number as `addressLine1`, and the country is Brazil. The nationality
 * and the account's purpose are not asked: the producer confirms them when sending (R14). Null
 * while something is missing, which the screens never let happen.
 */
export function customerInput({
  form,
  tosId,
  documentType,
  files,
}: {
  form: ReceivingForm;
  tosId: string;
  documentType: IdDocumentType;
  files: Partial<Record<DocumentSlot, SentFile>>;
}): IndividualCustomerInput | null {
  const birth = parseBirthDate(form.personal.birthDate);
  const phone = internationalPhone(form.phone);
  const front = files.front;
  const back = files.back;
  const selfie = files.selfie;
  const proof = files.proof;
  const { occupation, annualRevenue, monthlyVolume, fundsSource, wealthSource } = form.profile;
  const documentNumber = form.documentNumber.trim();
  const { proofType } = form;
  const needsBack = documentType !== "PASSPORT";
  if (
    dataPassosDone(form) < DATA_PASSOS ||
    !birth.ok ||
    phone === null ||
    front === undefined ||
    selfie === undefined ||
    proof === undefined ||
    proofType === "" ||
    documentNumber === "" ||
    occupation === "" ||
    annualRevenue === "" ||
    monthlyVolume === "" ||
    fundsSource === "" ||
    wealthSource === "" ||
    (needsBack && back === undefined)
  ) {
    return null;
  }
  const { address, personal } = form;
  const complement = address.complement.trim();
  return {
    type: "individual",
    kycType: "standard",
    tosId,
    firstName: personal.firstName.trim(),
    lastName: personal.lastName.trim(),
    dateOfBirth: birthDateForApi(birth.date),
    taxId: digitsOnly(personal.cpf),
    phoneNumber: phone,
    addressLine1: `${address.street.trim()}, ${address.number.trim()}`,
    ...(complement === "" ? {} : { addressLine2: complement }),
    city: address.city.trim(),
    stateProvinceRegion: address.uf,
    postalCode: digitsOnly(address.cep),
    country: "BR",
    idDocCountry: "BR",
    idDocType: documentType,
    idDocFrontFile: front.fileUrl,
    ...(needsBack && back !== undefined ? { idDocBackFile: back.fileUrl } : {}),
    selfieFile: selfie.fileUrl,
    idDocNumber: documentNumber,
    nationality: "BR",
    accountPurpose: "receive_payments_for_goods_and_services",
    occupation,
    estimatedAnnualRevenue: annualRevenue,
    expectedMonthlyVolume: monthlyVolume,
    sourceOfFundsDocType: fundsSource,
    sourceOfWealth: wealthSource,
    proofOfAddressDocType: proofType,
    proofOfAddressDocFile: proof.fileUrl,
  };
}
