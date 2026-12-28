import type { ReactNode } from "react";

import { MoneyProvider } from "../../../../_components/producer/receiving/MoneyProvider";
import { ReceivingProvider } from "../../../../_components/producer/receiving/ReceivingProvider";
import { RfiProvider } from "../../../../_components/producer/receiving/RfiProvider";
import { SentScene } from "../../../../_components/producer/receiving/SentScene";

/**
 * The Recebimento's pages (SPEC-015 §6, R9): the root and the steps share what the producer
 * typed, kept in this layout's memory while the passos go back and forth; so do the answers to
 * BlindPay's request for information. The producer's money is read once for the balance and the
 * withdrawal (SPEC-011).
 */
export default function ReceivingLayout({ children }: { children: ReactNode }) {
  return (
    <ReceivingProvider>
      <RfiProvider>
        <MoneyProvider>
          {children}
          <SentScene />
        </MoneyProvider>
      </RfiProvider>
    </ReceivingProvider>
  );
}
