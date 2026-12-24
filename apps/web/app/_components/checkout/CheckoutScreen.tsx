"use client";

import { useWaiting } from "@access/ui/hooks/use-waiting";
import { notFound, useRouter } from "next/navigation";

import { purchaseScene, sceneAnnouncement } from "../../_lib/checkout";
import { useSession } from "../../_lib/session";
import { Identification } from "../identification/Identification";
import { CheckoutHeader } from "./CheckoutHeader";
import { FollowUpView } from "./FollowUpView";
import { PixView } from "./PixView";
import { ReviewView } from "./ReviewView";
import { useCheckout } from "./useCheckout";
import { useFollowUp } from "./useFollowUp";
import { useScene } from "./useScene";

/**
 * `/checkout/[purchaseId]`: one screen that follows the order without reloading (SPEC-014 §5).
 * Opened without a session, it asks for the e-mail code first, with origin "checkout". What it shows
 * is a scene (9E): the order says where it goes, and useScene how it gets there.
 */
export function CheckoutScreen({ purchaseId }: { purchaseId: string }) {
  const router = useRouter();
  const { state } = useSession();
  const { loaded, notice, busy, generatePix, retryPurchase, toEvent, show } =
    useCheckout(purchaseId);
  const current = loaded.status === "ready" ? loaded.purchase : null;
  const { ticket } = useFollowUp(current, show);
  const generating = useWaiting(busy && current?.status === "initiated");
  const { scene, moved } = useScene(
    current === null ? null : purchaseScene(current, generating, ticket),
  );

  if (loaded.status === "missing") {
    notFound();
  }
  if (loaded.status === "failed") {
    throw new Error("The order could not be loaded.");
  }

  const header = <CheckoutHeader />;

  if (state.status === "anonymous") {
    return (
      <>
        {header}
        <Identification origin="checkout" onClose={() => router.back()} onDone={() => undefined} />
      </>
    );
  }
  if (state.status !== "authenticated" || loaded.status !== "ready") {
    return header;
  }

  const { purchase } = loaded;
  const back = (): void => toEvent(purchase);

  return (
    <div className="flex min-h-dvh flex-col">
      {header}
      <p className="sr-only" aria-live="polite">
        {moved && scene !== null ? sceneAnnouncement(scene, purchase.quantity) : ""}
      </p>
      {/* One plate from the Pix to the ticket (M14): motion.css names the parts it carries. */}
      <div data-purchase-scene={scene} className="isolate flex-1 overflow-clip">
        {scene === null ? null : scene === "review" ? (
          <ReviewView
            purchase={purchase}
            email={state.account.user.email}
            notice={notice}
            busy={busy}
            onGeneratePix={() => void generatePix()}
            onBack={back}
          />
        ) : scene === "issuing" || scene === "ready" ? (
          <FollowUpView
            purchase={purchase}
            ticket={scene === "ready" ? (ticket ?? null) : null}
            moved={moved}
            onTickets={() => router.push("/me/tickets")}
            onBack={back}
          />
        ) : (
          <PixView
            purchase={purchase}
            scene={scene}
            moved={moved}
            busy={busy}
            onRetry={() => void retryPurchase()}
            onClose={back}
          />
        )}
      </div>
    </div>
  );
}
