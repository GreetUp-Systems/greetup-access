import type { ComponentProps } from "react";

import { cn } from "@access/ui/lib/utils";

/** Figma: Celular (in Para produtores, 743:6888): a phone around a picture of the product. */
function Device({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="device" className={cn("device", className)} {...props} />;
}

const arch = "M12 190V65a53 53 0 0 1 106 0v125";
/** The arch's own length, so that the pieces and the gaps are in its units. */
const length = 416.5;
const gap = 12;

/** The brand's arch around the phone, in as many pieces as the story has moments; `lit` are past. */
function DeviceArch({
  pieces,
  lit,
  className,
  ...props
}: Omit<ComponentProps<"svg">, "children"> & { pieces: number; lit: number }) {
  const piece = (length - gap * (pieces - 1)) / pieces;
  const at = (index: number) => ({
    d: arch,
    pathLength: length,
    strokeDashoffset: -index * (piece + gap),
  });
  return (
    <svg
      aria-hidden
      viewBox="0 0 130 190"
      fill="none"
      strokeWidth="2.4"
      strokeLinecap="round"
      data-slot="device-arch"
      className={cn("overflow-visible", className)}
      {...props}
    >
      {Array.from({ length: pieces }, (_, index) => (
        <g key={index}>
          <path
            {...at(index)}
            strokeDasharray={`${piece} ${length * 2}`}
            className="stroke-border-subtle"
          />
          <path
            {...at(index)}
            data-lit={index < lit || undefined}
            className="device-arch-piece"
            style={{ strokeDasharray: `${index < lit ? piece : 0} ${length * 2}` }}
          />
        </g>
      ))}
    </svg>
  );
}

export { Device, DeviceArch };
