"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { uploadOnboardingFile } from "../../../_lib/api/onboarding";
import { fileFingerprint, keyFor, type RequestKey } from "../../../_lib/producer/idempotency";
import {
  type OnboardingFileSlot,
  prepareOnboardingFile,
} from "../../../_lib/producer/onboarding-files";
import type { SentFile } from "../../../_lib/producer/receiving-data";
import {
  fileProblemFromCheck,
  fileProblemFromUpload,
  fileProblemMessage,
} from "../../../_lib/producer/receiving-errors";
import { useSession } from "../../../_lib/session";

/** A file of the verification or of an answer (Envio de documento): its state and what is shown. */
export interface FileRow {
  state: "empty" | "uploading" | "sent" | "error";
  fileName: string | null;
  error: string | null;
  /** Enviando: 0 to 100. */
  progress: number;
  /** The photo read from the device, in the page's memory; null for a PDF. */
  previewUrl: string | null;
}

export const emptyRow: FileRow = {
  state: "empty",
  fileName: null,
  error: null,
  progress: 0,
  previewUrl: null,
};

/** The last stretch is BlindPay's answer, after the whole file has gone. */
const sendingShare = 0.95;

export interface OnboardingFiles {
  rows: Readonly<Partial<Record<string, FileRow>>>;
  /** What BlindPay has: its reference for each file sent. */
  files: Readonly<Record<string, SentFile>>;
  /** Checks a file and sends it to BlindPay through the API. */
  choose: (key: string, file: File, kind: OnboardingFileSlot) => void;
  /** These files are asked again. */
  drop: (keys: readonly string[]) => void;
  clear: () => void;
}

/**
 * The files the producer sends, by field (SPEC-015 §6, F12): checked and shrunk in the browser, sent as
 * soon as they are chosen, with their pictures only in the page's memory.
 */
export function useOnboardingFiles(): OnboardingFiles {
  const { getToken } = useSession();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;
  const [rows, setRows] = useState<Partial<Record<string, FileRow>>>({});
  const [files, setFiles] = useState<Record<string, SentFile>>({});
  // Not state: they change what is sent, never what is shown.
  const keys = useRef<Partial<Record<string, RequestKey>>>({});
  // A newer choice for a field, or the field dropped, makes an older upload's answer stale.
  const runs = useRef<Partial<Record<string, number>>>({});
  const previews = useRef(new Map<string, string>());

  const release = useCallback((key: string) => {
    const url = previews.current.get(key);
    if (url !== undefined) {
      URL.revokeObjectURL(url);
      previews.current.delete(key);
    }
  }, []);

  useEffect(() => {
    const open = previews.current;
    return () => {
      for (const url of open.values()) {
        URL.revokeObjectURL(url);
      }
      open.clear();
    };
  }, []);

  const drop = useCallback(
    (dropped: readonly string[]) => {
      for (const key of dropped) {
        runs.current[key] = (runs.current[key] ?? 0) + 1;
        release(key);
      }
      const without = <T>(all: Partial<Record<string, T>>) =>
        Object.fromEntries(Object.entries(all).filter(([key]) => !dropped.includes(key)));
      setRows((all) => without(all));
      setFiles((all) => without(all) as Record<string, SentFile>);
    },
    [release],
  );

  const clear = useCallback(() => {
    drop([...new Set([...Object.keys(runs.current), ...previews.current.keys()])]);
    keys.current = {};
  }, [drop]);

  const choose = useCallback(
    (key: string, file: File, kind: OnboardingFileSlot) => {
      // The file sent before stops counting while another one is on its way.
      drop([key]);
      const run = runs.current[key];
      const current = (): boolean => runs.current[key] === run;
      const put = (row: Partial<FileRow>): void =>
        setRows((all) => ({ ...all, [key]: { ...(all[key] ?? emptyRow), ...row } }));
      const fail = (message: string): void => {
        release(key);
        put({ ...emptyRow, state: "error", error: message });
      };
      put({ ...emptyRow, state: "uploading", fileName: file.name });

      void (async () => {
        const checked = await prepareOnboardingFile(file, kind);
        if (!current()) {
          return;
        }
        if (checked.status === "rejected") {
          fail(fileProblemMessage(fileProblemFromCheck(checked.reason), kind));
          return;
        }
        if (checked.file.type.startsWith("image/")) {
          const url = URL.createObjectURL(checked.file);
          previews.current.set(key, url);
          put({ previewUrl: url });
        }
        const request = keyFor(keys.current[key], fileFingerprint(key, file));
        keys.current[key] = request;
        try {
          const sent = await uploadOnboardingFile(
            await tokenRef.current(),
            checked.file,
            request.key,
            (percent) => {
              if (current()) {
                put({ progress: percent * sendingShare });
              }
            },
          );
          if (!current()) {
            return;
          }
          const { name } = checked.file;
          setFiles((all) => ({ ...all, [key]: { name, fileUrl: sent.fileUrl } }));
          put({ state: "sent", fileName: name, progress: 100 });
        } catch (error) {
          if (current()) {
            fail(fileProblemMessage(fileProblemFromUpload(error), kind));
          }
        }
      })();
    },
    [drop, release],
  );

  return useMemo(() => ({ rows, files, choose, drop, clear }), [rows, files, choose, drop, clear]);
}
