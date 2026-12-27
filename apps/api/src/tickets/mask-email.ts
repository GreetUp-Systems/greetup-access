/**
 * Enough of an e-mail to check it with the person in front of you, not to write to them
 * (SPEC-009 §6): up to 3 letters of the name, 1 when it has 3 or fewer, and the whole domain.
 */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) {
    return "•••";
  }
  const name = [...email.slice(0, at)];
  return `${name.slice(0, name.length <= 3 ? 1 : 3).join("")}•••${email.slice(at)}`;
}
