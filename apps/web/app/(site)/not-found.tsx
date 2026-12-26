import type { Metadata } from "next";

import { NotFoundScreen } from "../_components/site/NotFoundScreen";
import { Providers } from "../_components/Providers";

export const metadata: Metadata = {
  title: "Esta página não existe · Access",
};

/** Every address of the site without a page, and an event no longer on air (SPEC-016 S35). */
export default function NotFound() {
  return (
    <Providers>
      <NotFoundScreen />
    </Providers>
  );
}
