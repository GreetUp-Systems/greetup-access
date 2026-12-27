export const holderFields = ["firstName", "lastName", "email", "document"] as const;
export type HolderField = (typeof holderFields)[number];

export interface HolderInput {
  firstName: string;
  lastName: string;
  email: string;
  /** 11 digits; null when the event does not ask for the CPF. */
  document: string | null;
}

/** What the buyer typed, back to the buyer only. */
export type HolderView = HolderInput;

/** The "Este é meu" of the purchase (SPEC-019 T4); no name before the first one is given. */
export interface HolderSuggestionView {
  firstName: string | null;
  lastName: string | null;
  email: string;
}

export function holderName(holder: Pick<HolderInput, "firstName" | "lastName">): string {
  return `${holder.firstName} ${holder.lastName}`;
}
