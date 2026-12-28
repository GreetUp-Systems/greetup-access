import type { Metadata } from "next";
import { Suspense } from "react";

import { WithdrawScreen } from "../../../../../_components/producer/receiving/WithdrawScreen";

export const metadata: Metadata = {
  title: "Sacar por Pix · Access",
};

export default function WithdrawPage() {
  return (
    <Suspense>
      <WithdrawScreen />
    </Suspense>
  );
}
