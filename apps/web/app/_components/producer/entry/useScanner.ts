"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { type AdmittedTicket, checkIn, type CheckInAttempt } from "../../../_lib/api/entry";
import {
  leavesAlone,
  looksLikeTicket,
  NEXT_TICKET_MS,
  READING_TIMEOUT_MS,
  RepeatGuard,
  scanFailure,
  type ScanOutcome,
} from "../../../_lib/producer/scan";
import { createQrReader } from "../../../_lib/qr-reader";
import { useSession } from "../../../_lib/session";

/** Between one frame and the next: fast for who holds the phone, light on its battery. */
const FRAME_MS = 120;

export type Scan =
  | { step: "waiting" }
  | { step: "checking" }
  | { step: "result"; outcome: ScanOutcome; attempt: CheckInAttempt | null };

interface ScannerOptions {
  eventId: string;
  videoRef: RefObject<HTMLVideoElement | null>;
  /** The camera is on and nothing is over it. */
  reading: boolean;
  onOutcome: (outcome: ScanOutcome) => void;
  onAdmitted: (admitted: AdmittedTicket) => void;
}

/** Reads one ticket at a time: the code, the API's answer and the next one (SPEC-009 §8). */
export function useScanner({ eventId, videoRef, reading, onOutcome, onAdmitted }: ScannerOptions) {
  const { getToken } = useSession();
  const [scan, setScan] = useState<Scan>({ step: "waiting" });
  const guard = useRef(new RepeatGuard());
  const handlers = useRef({ getToken, onOutcome, onAdmitted });
  handlers.current = { getToken, onOutcome, onAdmitted };

  const finish = useCallback((outcome: ScanOutcome, attempt: CheckInAttempt | null): void => {
    setScan({ step: "result", outcome, attempt });
    handlers.current.onOutcome(outcome);
    if (outcome.result === "admitted") {
      handlers.current.onAdmitted(outcome);
    }
  }, []);

  const send = useCallback(
    async (attempt: CheckInAttempt): Promise<void> => {
      setScan({ step: "checking" });
      const abort = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          abort.abort();
          reject(new Error("reading_timeout"));
        }, READING_TIMEOUT_MS);
      });
      try {
        const answer = handlers.current
          .getToken()
          .then((token) => checkIn(token, eventId, attempt, abort.signal));
        finish(await Promise.race([answer, late]), attempt);
      } catch (error) {
        finish(scanFailure(error), attempt);
      } finally {
        clearTimeout(timer);
      }
    },
    [eventId, finish],
  );

  const next = useCallback((): void => {
    guard.current.resume(performance.now());
    setScan({ step: "waiting" });
  }, []);

  // The camera is read only while a ticket is waited for.
  const looking = reading && scan.step === "waiting";
  useEffect(() => {
    if (!looking) {
      return;
    }
    let over = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void createQrReader().then((read) => {
      const look = async (): Promise<void> => {
        const video = videoRef.current;
        const text = video === null ? null : await read(video).catch(() => null);
        if (over) {
          return;
        }
        if (text !== null && text !== "" && guard.current.accepts(text, performance.now())) {
          if (looksLikeTicket(text)) {
            void send({ attemptId: crypto.randomUUID(), qrToken: text });
          } else {
            finish({ result: "invalid" }, null);
          }
          return;
        }
        timer = setTimeout(() => void look(), FRAME_MS);
      };
      void look();
    });
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [looking, videoRef, send, finish]);

  const outcome = scan.step === "result" ? scan.outcome : null;
  useEffect(() => {
    if (outcome === null || !leavesAlone(outcome)) {
      return;
    }
    const timer = setTimeout(next, NEXT_TICKET_MS);
    return () => clearTimeout(timer);
  }, [outcome, next]);

  return {
    scan,
    next,
    /** The same attempt again: the API may have let the person in already (C6). */
    retry: (): void => {
      if (scan.step === "result" && scan.attempt !== null) {
        void send(scan.attempt);
      } else {
        next();
      }
    },
    /** Shows the result of a ticket let in by its code. */
    show: (admitted: AdmittedTicket): void => finish(admitted, null),
  };
}
