/**
 * The light behind the event's pages (create-event.css): the brand's until there is a cover, and then the
 * cover's own colors. Decorative.
 */
export function EventLight({ coverUrl }: { coverUrl: string | null }) {
  return (
    <div aria-hidden className="event-light">
      {coverUrl === null ? null : <img key={coverUrl} src={coverUrl} alt="" draggable={false} />}
    </div>
  );
}
