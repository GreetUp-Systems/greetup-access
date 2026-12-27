const codePattern = /^AX-(\d{4,10})$/;
const maxTokenId = 2_147_483_647;

/** AX- plus the token id with at least 4 digits: unique on the contract (SPEC-008 v1.3). */
export function ticketCode(tokenId: number): string {
  return `AX-${String(tokenId).padStart(4, "0")}`;
}

/** The token id of a code, or null for anything `ticketCode` would not write. */
export function parseTicketCode(code: string): number | null {
  const normalized = code.trim().toUpperCase();
  const digits = codePattern.exec(normalized)?.[1];
  if (digits === undefined) {
    return null;
  }
  const tokenId = Number(digits);
  return tokenId <= maxTokenId && ticketCode(tokenId) === normalized ? tokenId : null;
}
