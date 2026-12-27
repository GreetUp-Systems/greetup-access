import { FileText } from "lucide-react";
import type { ComponentProps } from "react";

import { Answer } from "@access/ui/components/event-preview";
import { cn } from "@access/ui/lib/utils";

const arches = [30, 62, 94, 126].map(
  (radius) => `M${290 - radius} 170V110a${radius} ${radius} 0 0 1 ${2 * radius} 0v60`,
);

/** A file of the registration: its photo, a PDF, or not sent yet. */
type RegistrationFile = {
  label: string;
  /** Sent to the verification. */
  sent: boolean;
  /** Null for a PDF, and for what was not sent. */
  previewUrl: string | null;
};

type RegistrationCardProps = Omit<ComponentProps<"aside">, "children" | "title"> & {
  title: string;
  name: string | null;
  photoUrl: string | null;
  /** What is known of the person, each one null until it is answered. */
  rows: ReadonlyArray<{ label: string; value: string | null }>;
  files: readonly RegistrationFile[];
};

/**
 * Figma: Ficha do cadastro (704:173), Estado = Vazia · Em andamento · Completa (registration.css). The producer's
 * registration taking shape beside the questions: each answer is born in the place of its bone.
 * Decorative: it repeats what the fields say, so it is out of the reading order.
 */
function RegistrationCard({
  title,
  name,
  photoUrl,
  rows,
  files,
  className,
  ...props
}: RegistrationCardProps) {
  return (
    <aside
      aria-hidden
      data-slot="registration-card"
      className={cn(
        "overflow-hidden rounded-xl border border-border-subtle bg-bg-surface",
        className,
      )}
      {...props}
    >
      <div className="registration-head gap-4 px-6 pt-6">
        <svg
          data-slot="registration-arches"
          viewBox="0 0 348 148"
          preserveAspectRatio="xMaxYMax slice"
        >
          {arches.map((path) => (
            <path key={path} d={path} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <span className="registration-photo">
          {photoUrl === null ? (
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="9" r="4.5" />
              <path d="M3.5 24a8.5 8.5 0 0 1 17 0z" />
            </svg>
          ) : (
            <img
              key={photoUrl}
              src={photoUrl}
              alt=""
              draggable={false}
              className="born absolute inset-0 size-full object-cover"
            />
          )}
        </span>
        <span className="relative flex min-w-0 flex-1 flex-col gap-1 pb-5">
          <span className="type-body-s">{title}</span>
          <Answer
            value={name}
            bone="my-1 h-4 w-4/5"
            className="line-clamp-2 type-heading-h3 wrap-anywhere"
          />
        </span>
      </div>
      <dl className="flex flex-col gap-3 px-6 pt-5 pb-2">
        {rows.map((row) => (
          <div key={row.label} className="flex min-h-5 items-center justify-between gap-4">
            <dt className="shrink-0 type-body-m text-text-secondary">{row.label}</dt>
            <dd className="flex min-w-0 justify-end text-right type-body-m-strong text-text-primary">
              <Answer value={row.value} bone="w-20" className="wrap-anywhere" />
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-2 px-6 pt-4 pb-6">
        {files.map((file) => (
          <span key={file.label} className="flex min-w-0 flex-1 flex-col items-center gap-1-5">
            <span
              className={cn(
                "flex h-control-md w-full items-center justify-center overflow-hidden rounded-sm bg-bg-subtle",
                file.sent ? "inset-ring-2 inset-ring-border-accent" : "border border-border-subtle",
              )}
            >
              {file.previewUrl !== null ? (
                <img
                  key={file.previewUrl}
                  src={file.previewUrl}
                  alt=""
                  draggable={false}
                  className="born size-full object-cover"
                />
              ) : file.sent ? (
                <FileText className="born size-icon-md text-icon-accent" />
              ) : null}
            </span>
            <span className="type-body-s text-text-secondary">{file.label}</span>
          </span>
        ))}
      </div>
    </aside>
  );
}

export { RegistrationCard, type RegistrationCardProps, type RegistrationFile };
