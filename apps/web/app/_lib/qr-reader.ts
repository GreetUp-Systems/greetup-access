/** Reads the QR code of a video's current frame, or null. Nothing leaves the device (SPEC-009 §8). */
export type QrReader = (video: HTMLVideoElement) => Promise<string | null>;

interface NativeDetector {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue: string }>>;
}

interface NativeDetectorClass {
  new (options: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}

/** Enough for a phone's screen held at arm's length, and light on an old phone. */
const frameSide = 640;

async function nativeReader(): Promise<QrReader | null> {
  const Detector = (window as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (Detector === undefined) {
    return null;
  }
  try {
    if (!(await Detector.getSupportedFormats()).includes("qr_code")) {
      return null;
    }
    const detector = new Detector({ formats: ["qr_code"] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

/** For the browsers without a detector (Safari, Firefox): downloaded only when the reader opens. */
async function libraryReader(): Promise<QrReader> {
  const { decodeQR } = await import("qr/decode.js");
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return async (video) => {
    const { videoWidth, videoHeight } = video;
    if (context === null || videoWidth === 0 || videoHeight === 0) {
      return null;
    }
    const scale = Math.min(1, frameSide / Math.max(videoWidth, videoHeight));
    const width = Math.round(videoWidth * scale);
    const height = Math.round(videoHeight * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.drawImage(video, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    try {
      return decodeQR({ width, height, data });
    } catch {
      // No code in this frame.
      return null;
    }
  };
}

export async function createQrReader(): Promise<QrReader> {
  return (await nativeReader()) ?? (await libraryReader());
}
