import { createFileRoute } from "@tanstack/react-router";
import { Prose } from "@/components/hostel-bits";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <Prose title="Privacy" lede="What this directory stores, who can see it, and how to delete it.">
      <p>
        Students do not need an account. A shortlist is saved in this browser only. HostelFinder does not receive that
        list.
      </p>
      <p>
        Owner accounts store a name, an email, a password hash, a phone number, listing text, and listing photos. An
        administrator can see the owner name, email, phone, and payment reference while confirming a fee. Photos are stored with
        the listing.
      </p>
      <p>The directory does not sell this information and does not use it for advertising profiles.</p>
      <p>
        An owner can delete the account from settings. That removes the login stored for this demo. There is no separate review seat.
      </p>
      <p>Payment references are kept so a fee confirmation can be audited. The directory does not take listing reports.</p>
    </Prose>
  );
}
