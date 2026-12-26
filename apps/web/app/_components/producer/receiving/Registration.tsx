"use client";

import { RegistrationCard } from "@access/ui/components/registration-card";

import { documentSlots } from "../../../_lib/producer/receiving-data";
import { registrationSummary } from "../../../_lib/producer/registration";
import { useReceiving } from "./ReceivingProvider";

/** Figma: Ficha do cadastro, with what this page knows of the producer (SPEC-015 F11). */
export function Registration() {
  const { form, rows, documentType } = useReceiving();
  const { name, rows: answers } = registrationSummary(form);
  const type = documentType ?? "ID_CARD";
  const labels = {
    front: type === "PASSPORT" ? "Foto" : "Frente",
    back: "Verso",
    selfie: "Selfie",
    proof: "Endereço",
  } as const;
  const sentPhoto = (slot: keyof typeof labels): string | null =>
    rows[slot].state === "sent" ? rows[slot].previewUrl : null;
  return (
    <RegistrationCard
      title="Seu cadastro"
      name={name}
      photoUrl={sentPhoto("selfie")}
      rows={answers}
      files={documentSlots(type).map((slot) => ({
        label: labels[slot],
        sent: rows[slot].state === "sent",
        previewUrl: sentPhoto(slot),
      }))}
    />
  );
}
