"use client";

import { CoverField, type CoverFieldState } from "@access/ui/components/cover-field";

import type { EventDetail } from "../../../_lib/api/producer-events";
import { coverAccept, coverProblemText } from "../../../_lib/producer/event-cover";
import { useEventFlow } from "./EventFlowProvider";

/**
 * Novo · 4 Capa (682:15780, 682:17335; Erro no arquivo 682:16254, 682:17593) and the window that edits
 * it: the image goes to R2 and becomes the cover as soon as it is chosen; "Trocar capa" repeats it. The
 * interface never removes a cover (SPEC-015 E7).
 */
export function CoverUpload({ event }: { event: EventDetail }) {
  const flow = useEventFlow();
  const upload = flow.cover(event.id);
  let state: CoverFieldState = event.coverUrl === null ? "empty" : "sent";
  if (upload.status === "uploading") {
    state = "uploading";
  } else if (upload.status === "error") {
    state = "error";
  }
  return (
    <div className="flex flex-col gap-3">
      <CoverField
        state={state}
        previewUrl={event.coverUrl}
        incomingUrl={upload.status === "uploading" ? upload.incomingUrl : null}
        progress={upload.status === "uploading" ? upload.progress : 0}
        errorDetail={upload.status === "error" ? coverProblemText(upload.problem) : undefined}
        accept={coverAccept}
        onFileSelect={(file) => flow.chooseCover(event.id, file)}
      />
      {upload.status === "idle" && upload.cut ? (
        <p className="type-body-m text-text-secondary">
          Sua imagem não é 16:9, então as bordas ficam de fora. O centro é o que aparece.
        </p>
      ) : null}
    </div>
  );
}
