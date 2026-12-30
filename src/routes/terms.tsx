import { createFileRoute, Link } from "@tanstack/react-router";
import { Prose } from "@/components/hostel-bits";

export const Route = createFileRoute("/terms")({
  component: TermsPage,
});

function TermsPage() {
  return (
    <Prose title="Terms" lede="HostelFinder is a directory of paid advertisements near campuses in Rawalpindi and Islamabad.">
      <p>
        HostelFinder is not the landlord, not a broker, and not a party to any rent agreement. It does not visit buildings
        and does not check that a room, a price, or a facility is real. Confirm those with the owner before you pay a
        deposit or rent.
      </p>
      <p>
        Students can search without an account. Owners need an account to advertise. An administrator confirms the monthly fee and does not advertise.
      </p>
      <p>
        Owners are responsible for what they post: the address, the pin, the rent, the photos, and the phone number. A listing is public only while it is published and the fee is current.
      </p>
      <p>Pins must sit inside Rawalpindi or Islamabad. Search distance is a straight line from the campus point, not a walking route.</p>
      <p>
        The advertisement fee is described on the{" "}
        <Link to="/fees" className="font-semibold text-copper">
          fee page
        </Link>
        . HostelFinder does not collect that money inside the app.
      </p>
      <p>
        How accounts are stored is on the{" "}
        <Link to="/privacy" className="font-semibold text-copper">
          privacy page
        </Link>
        .
      </p>
    </Prose>
  );
}
