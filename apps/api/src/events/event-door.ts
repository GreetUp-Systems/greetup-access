import { type EventStatusView } from "./events.types";

const hourMs = 60 * 60 * 1_000;

/** When tickets can be read at the entrance (SPEC-009 C2). */
export interface EventDoor {
  opensAt: Date;
  closesAt: Date;
}

export type DoorState = "not_open" | "open" | "closed";

/**
 * Opens 12 h before the event and closes 12 h after it ends, or 24 h after the start when it has no
 * end. Only a published event has a door.
 */
export function eventDoor(event: {
  status: Uppercase<EventStatusView>;
  startsAt: Date;
  endsAt: Date | null;
}): EventDoor | null {
  if (event.status !== "PUBLISHED") {
    return null;
  }
  return {
    opensAt: new Date(event.startsAt.getTime() - 12 * hourMs),
    closesAt:
      event.endsAt === null
        ? new Date(event.startsAt.getTime() + 24 * hourMs)
        : new Date(event.endsAt.getTime() + 12 * hourMs),
  };
}

export function doorState(door: EventDoor, now: Date): DoorState {
  if (now < door.opensAt) {
    return "not_open";
  }
  return now < door.closesAt ? "open" : "closed";
}
