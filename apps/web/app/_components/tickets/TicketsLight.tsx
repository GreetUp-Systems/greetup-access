/** The light of the page, from the cover of the event in view; none without a cover. */
export function TicketsLight({ coverUrl }: { coverUrl: string | null }) {
  return coverUrl === null ? null : (
    <div aria-hidden className="tickets-light">
      <img src={coverUrl} alt="" draggable={false} />
    </div>
  );
}
