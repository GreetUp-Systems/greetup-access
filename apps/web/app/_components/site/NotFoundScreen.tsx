"use client";

import { ArchedMessage } from "./ArchedMessage";
import { SiteFrame } from "./SiteFrame";
import { useExploreBrowse } from "./SiteHeader";

/** An address with no page (SPEC-016 S35), inside the site: its header and search are ways out. */
export function NotFoundScreen() {
  return (
    <SiteFrame browse={useExploreBrowse()}>
      <div className="px-4 pt-2 pb-8 md:pt-10 md:pb-20">
        <ArchedMessage
          heading="h1"
          title="Esta página não existe"
          description="O endereço pode ter mudado ou estar errado."
          explore
        />
      </div>
    </SiteFrame>
  );
}
