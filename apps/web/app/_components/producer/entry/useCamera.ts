"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

export type CameraState = "starting" | "ready" | "blocked" | "missing";

export interface Camera {
  state: CameraState;
  /** Null where the camera has no light. */
  torch: { on: boolean; toggle: () => void } | null;
  retry: () => void;
}

/**
 * The back camera on `videoRef` while the reader is open and the page in view: it turns off on leaving,
 * so the phone does not heat up in the pocket (SPEC-009 §8).
 */
export function useCamera(videoRef: RefObject<HTMLVideoElement | null>): Camera {
  const [state, setState] = useState<CameraState>("starting");
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const track = useRef<MediaStreamTrack | null>(null);

  useEffect(() => {
    let over = false;
    let stream: MediaStream | null = null;

    const stop = (): void => {
      stream?.getTracks().forEach((one) => one.stop());
      stream = null;
      track.current = null;
      setTorchOn(false);
    };
    const start = async (): Promise<void> => {
      setState("starting");
      if (navigator.mediaDevices?.getUserMedia === undefined) {
        setState("missing");
        return;
      }
      try {
        const opened = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        });
        const video = videoRef.current;
        if (over || video === null || document.visibilityState !== "visible") {
          opened.getTracks().forEach((one) => one.stop());
          return;
        }
        stream = opened;
        track.current = opened.getVideoTracks()[0] ?? null;
        const abilities = track.current?.getCapabilities?.() as { torch?: boolean } | undefined;
        setHasTorch(abilities?.torch === true);
        video.srcObject = opened;
        await video.play();
        if (!over) {
          setState("ready");
        }
      } catch (error) {
        if (!over) {
          const refused = error instanceof DOMException && error.name === "NotAllowedError";
          setState(refused ? "blocked" : "missing");
        }
      }
    };
    const onVisibility = (): void => {
      if (document.visibilityState !== "visible") {
        stop();
      } else if (stream === null) {
        void start();
      }
    };

    void start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, [videoRef, attempt]);

  const toggle = useCallback((): void => {
    const next = !torchOn;
    const constraints = { advanced: [{ torch: next }] } as unknown as MediaTrackConstraints;
    track.current?.applyConstraints(constraints).then(
      () => setTorchOn(next),
      () => setHasTorch(false),
    );
  }, [torchOn]);

  return {
    state,
    torch: state === "ready" && hasTorch ? { on: torchOn, toggle } : null,
    retry: () => setAttempt((value) => value + 1),
  };
}
