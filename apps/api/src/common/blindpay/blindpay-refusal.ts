const mask = "[…]";
const maxLength = 800;

/**
 * BlindPay's answer to a refused request, for the log: whatever shape it has, with the missing or
 * invalid fields it names. It may repeat what was sent, so the sent values, addresses and numbers go
 * out masked (SPEC-003 §9: personal data, private URLs and RFI answers never reach the logs).
 */
export function describeRefusal(payload: unknown, sentBody: unknown): string {
  if (typeof payload !== "object" || payload === null) {
    return "no JSON body";
  }
  const { trace_id: traceId, ...answer } = payload as Record<string, unknown>;
  let text = JSON.stringify(answer);
  text = text
    .replace(/https?:\/\/[^\s"]+/gi, mask)
    .replace(/[^\s"@]+@[^\s"@]+/g, mask)
    .replace(/\d(?:[\s.,:/()-]*\d){3,}/g, mask);
  for (const word of sentWords(sentBody)) {
    text = text.replace(wholeWord(word), mask);
  }
  const trace = typeof traceId === "string" && /^[\w-]{8,64}$/.test(traceId) ? traceId : undefined;
  return text.slice(0, maxLength) + (trace === undefined ? "" : ` trace ${trace}`);
}

/** The code of a refusal: BlindPay's `code` or, in the answers without it, its legacy `message`. */
export function refusalCode(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null) {
    return undefined;
  }
  const { code, message } = payload as Record<string, unknown>;
  if (typeof code === "string" && code !== "") {
    return code;
  }
  return typeof message === "string" && /^[a-z0-9]+(?:_[a-z0-9]+)+$/.test(message)
    ? message
    : undefined;
}

/** Every word of the texts in the request, at any depth: "Ana Maria" may come back as "Ana". */
function sentWords(value: unknown): Set<string> {
  if (typeof value === "string") {
    return new Set(value.split(/[^\p{L}\p{N}_]+/u).filter((word) => word.length > 1));
  }
  if (typeof value === "object" && value !== null) {
    return new Set(Object.values(value).flatMap((item) => [...sentWords(item)]));
  }
  return new Set();
}

/** The underscore counts as a letter, so a field name such as `id_doc_number` is never cut. */
function wholeWord(word: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}_])${word}(?![\\p{L}\\p{N}_])`, "giu");
}
