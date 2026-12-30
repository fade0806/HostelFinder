import { useEffect, useState } from "react";
import { HostelCard } from "@/components/hostel-bits";
import { parseCarry } from "@/lib/hostels/carry";
import { fetchSavedHostels } from "@/lib/hostels/api";
import { useShortlist } from "@/lib/hostels/shortlist";

export function ShortlistScreen() {
  const items = useShortlist((state) => state.items);
  const hydrated = useShortlist((state) => state.hydrated);
  const remove = useShortlist((state) => state.remove);
  const [hostels, setHostels] = useState<Awaited<ReturnType<typeof fetchSavedHostels>> | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    let ignore = false;
    void fetchSavedHostels({ data: { ids: items.map((item) => item.id) } }).then((data) => {
      if (!ignore) setHostels(data);
    });
    return () => {
      ignore = true;
    };
  }, [hydrated, items]);

  const carry = parseCarry({});
  if (!hydrated || !hostels) return <p className="text-muted">Loading shortlist.</p>;

  return (
    <div className="grid gap-4">
      <header className="max-w-2xl">
        <h1 className="text-4xl">Shortlist</h1>
        <p className="mt-2 text-muted">Saved on this browser only. A listing disappears here if its fee expires or the owner unpublishes it.</p>
      </header>
      {!hostels.ok ? <p className="text-danger">{hostels.error}</p> : null}
      {hostels.ok && hostels.hostels.length === 0 ? (
        <p className="border border-line bg-surface p-4 text-muted">Nothing saved, or the saved advertisements are no longer public.</p>
      ) : null}
      {hostels.ok
        ? hostels.hostels.map((hostel) => (
            <div key={hostel.id} className="grid gap-2">
              <HostelCard hostel={hostel} search={carry} />
              <button type="button" className="justify-self-start text-sm font-semibold text-copper" onClick={() => remove(hostel.id)}>
                Remove {hostel.title}
              </button>
            </div>
          ))
        : null}
      {hostels.ok && items.length > hostels.hostels.length ? (
        <p className="text-sm text-muted">
          {items.length - hostels.hostels.length} saved {items.length - hostels.hostels.length === 1 ? "listing is" : "listings are"} no longer public.
        </p>
      ) : null}
    </div>
  );
}
