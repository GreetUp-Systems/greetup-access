import type { Metadata } from "next";
import { notFound } from "next/navigation";

// The same title of the page it shows (not-found.tsx), which Next uses only on the server.
export const metadata: Metadata = {
  title: "Esta página não existe · Access",
};

// With more than one root layout, Next has no page of its own for an address that matches nothing:
// this one matches the rest and answers 404 with the site's page (SPEC-016 S35).
export default function MissingPage(): never {
  notFound();
}
