import { Logger } from "@nestjs/common";

import { describeRefusal, refusalCode } from "./blindpay-refusal";
import { BlindPayAmountOutOfRangeError, BlindPayProviderError } from "./blindpay.types";

export interface BlindPayHttpOptions {
  apiKey: string;
  instanceId: string;
  baseUrl: string;
  timeoutMs: number;
}

interface RequestOptions {
  method: "GET" | "POST";
  body?: string | FormData;
  contentType?: string;
  idempotencyKey?: string;
  allowNotFound?: boolean;
  /** Instead of the configured timeout, for an operation that waits for the network. */
  timeoutMs?: number;
}

/** The requests to BlindPay and the reading of its answers, shared by its gateways. */
export abstract class BlindPayHttpClient {
  private readonly logger = new Logger(this.constructor.name);

  constructor(protected readonly options: BlindPayHttpOptions) {}

  protected async requestJson(
    path: string,
    operation: string,
    options: RequestOptions,
  ): Promise<unknown | null> {
    const headers = new Headers({ Authorization: `Bearer ${this.options.apiKey}` });
    if (options.contentType !== undefined) {
      headers.set("Content-Type", options.contentType);
    }
    if (options.idempotencyKey !== undefined) {
      headers.set("Idempotency-Key", options.idempotencyKey);
    }

    let response: Response;
    try {
      response = await fetch(`${this.options.baseUrl}${path}`, {
        method: options.method,
        headers,
        ...(options.body === undefined ? {} : { body: options.body }),
        signal: AbortSignal.timeout(options.timeoutMs ?? this.options.timeoutMs),
      });
    } catch {
      throw new BlindPayProviderError(operation, true);
    }

    if (options.allowNotFound === true && response.status === 404) {
      return null;
    }

    const text = await response.text();
    if (!response.ok) {
      const payload = this.tryParseJson(text);
      const outOfRange = this.amountOutOfRange(response.status, payload);
      if (outOfRange !== undefined) {
        throw new BlindPayAmountOutOfRangeError(operation, outOfRange);
      }
      const sent = typeof options.body === "string" ? this.tryParseJson(options.body) : undefined;
      this.logger.warn(
        `BlindPay answered ${operation} with ${response.status}: ${describeRefusal(payload, sent)}`,
      );
      throw new BlindPayProviderError(
        operation,
        response.status === 429 || response.status >= 500,
        response.status,
        refusalCode(payload),
      );
    }

    if (text.length === 0) {
      return {};
    }
    const payload = this.tryParseJson(text);
    if (payload === undefined) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true, response.status);
    }
    return payload;
  }

  protected unwrap(value: unknown, operation: string): Record<string, unknown> {
    const object = this.asObject(value, operation);
    if ("data" in object) {
      return this.asObject(object.data, operation);
    }
    return object;
  }

  protected asObject(value: unknown, operation: string): Record<string, unknown> {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return value as Record<string, unknown>;
  }

  protected requiredString(
    object: Record<string, unknown>,
    key: string,
    operation: string,
  ): string {
    const value = this.optionalString(object, key);
    if (value === undefined) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return value;
  }

  protected requiredNumber(
    object: Record<string, unknown>,
    key: string,
    operation: string,
  ): number {
    const value = this.optionalNumber(object, key);
    if (value === undefined) {
      throw new BlindPayProviderError(`${operation}_invalid_response`, true);
    }
    return value;
  }

  protected optionalNumber(object: Record<string, unknown>, key: string): number | undefined {
    const value = object[key];
    return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
  }

  protected optionalString(object: unknown, key: string): string | undefined {
    if (typeof object !== "object" || object === null || Array.isArray(object)) {
      return undefined;
    }
    const value = (object as Record<string, unknown>)[key];
    return typeof value === "string" && value.length > 0 ? value : undefined;
  }

  // "The amount in USD is $2.1. It should be between $10 and $10000" (measured on 05/10/2026); a
  // payout says "The sender amount is $10000.01." (28/12/2026).
  private amountOutOfRange(
    status: number,
    payload: unknown,
  ): "below_minimum" | "above_maximum" | undefined {
    const message = this.optionalString(payload, "message");
    const match =
      status === 400 && message !== undefined
        ? /^The (?:amount in USD|sender amount) is \$([\d.]+)\. It should be between \$([\d.]+) and \$([\d.]+)$/.exec(
            message,
          )
        : null;
    if (match === null) {
      return undefined;
    }
    const [amount, minimum, maximum] = match.slice(1).map(Number) as [number, number, number];
    if (amount < minimum) {
      return "below_minimum";
    }
    return amount > maximum ? "above_maximum" : undefined;
  }

  private tryParseJson(text: string): unknown {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return undefined;
    }
  }
}
