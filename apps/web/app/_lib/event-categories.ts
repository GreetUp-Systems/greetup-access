import {
  Baby,
  Drama,
  GraduationCap,
  type LucideIcon,
  Mic,
  Music,
  PartyPopper,
  Tent,
  Trophy,
  Utensils,
} from "lucide-react";

import type { EventCategory } from "./api/producer";

/** The categories in the order of the screen (SPEC-015 E2, Figma 586:11098). */
export const categoryLabels: Record<EventCategory, string> = {
  shows: "Shows",
  parties: "Festas",
  theater: "Teatro",
  standup: "Stand-up",
  sports: "Esportes",
  festivals: "Festivais",
  kids: "Infantil",
  courses: "Cursos",
  food: "Gastronomia",
};

/** Their icons (SPEC-015 §5.3), in the event's form and on the site. */
export const categoryIcons: Record<EventCategory, LucideIcon> = {
  shows: Music,
  parties: PartyPopper,
  theater: Drama,
  standup: Mic,
  sports: Trophy,
  festivals: Tent,
  kids: Baby,
  courses: GraduationCap,
  food: Utensils,
};
