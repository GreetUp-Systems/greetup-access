"use client";

import { useCallback, useRef } from "react";

/** Two notes up for who goes in, the same low one twice for anything else. */
const notes = {
  good: { type: "sine", at: [0, 0.09], frequency: [880, 1_320] },
  bad: { type: "triangle", at: [0, 0.17], frequency: [330, 330] },
} as const;
const vibration = { good: [90], bad: [70, 70, 70] } as const;

/**
 * What the producer hears and feels without looking (SPEC-009 §8): a short sound and vibration for who
 * goes in, double for the rest. Browsers only make sounds after a touch, so `prepare` runs in the one
 * that opens the reader; where there is neither, the screen says it all.
 */
export function useReadingFeedback() {
  const audio = useRef<AudioContext | null>(null);

  const prepare = useCallback((): void => {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => undefined);
    } catch {
      // No sound on this device.
    }
  }, []);

  const play = useCallback((kind: keyof typeof notes): void => {
    navigator.vibrate?.([...vibration[kind]]);
    const context = audio.current;
    if (context === null || context.state !== "running") {
      return;
    }
    const { type, at, frequency } = notes[kind];
    at.forEach((delay, index) => {
      const start = context.currentTime + delay;
      const note = context.createOscillator();
      const volume = context.createGain();
      note.type = type;
      note.frequency.value = frequency[index]!;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.2, start + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
      note.connect(volume).connect(context.destination);
      note.start(start);
      note.stop(start + 0.18);
    });
  }, []);

  return { prepare, play };
}
