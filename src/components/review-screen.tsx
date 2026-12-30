import { useEffect, useState } from "react";
import { Banner, controlClass, pkr } from "@/components/hostel-bits";
import { fetchReview, postClaimReviewer, postDecision, postReportDecision, postTransfer, postUniversity } from "@/lib/hostels/api";
import { REPORT_LABELS, type ReportReason } from "@/lib/hostels/validate";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

type ReviewData = Awaited<ReturnType<typeof fetchReview>>;

export function ReviewScreen() {
  const { user, isPending } = useCurrentUserState();
  const [data, setData] = useState<ReviewData | null>(null);
  const [phone, setPhone] = useState("");
  const [transferEmail, setTransferEmail] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const next = await fetchReview();
    setData(next);
    if (next.ok && "phone" in next && next.phone) setPhone(next.phone);
    if (!next.ok) setError(next.error);
  }

  useEffect(() => {
    if (!user) return;
    void load();
  }, [user]);

  if (isPending) return <p className="text-muted">Loading account.</p>;
  if (!user) return <RedirectToSignIn />;

  async function claim(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const result = await postClaimReviewer({ data: { phone } });
    if (!result.ok) setError(result.error);
    else setNotice("You are the reviewer. You still cannot confirm your own listings.");
    await load();
  }

  async function decide(id: string, action: "confirm" | "reject") {
    setError("");
    setNotice("");
    const result = await postDecision({ data: { id, action } });
    if (!result.ok) setError(result.error);
    else setNotice(result.notice);
    await load();
  }

  const queue: Array<{
    id: string;
    title: string;
    address: string;
    rentAmount: number;
    paymentReference: string | null;
    ownerName: string | null;
    ownerEmail: string | null;
  }> = data && data.ok && "listings" in data && Array.isArray(data.listings) ? data.listings : [];

  const reports: Array<{
    id: string;
    listing_id: string;
    reason: string;
    details: string;
    reporter_email: string | null;
    title: string;
  }> = data && data.ok && "reports" in data && Array.isArray(data.reports) ? data.reports : [];

  const universities: Array<{ id: string; name: string; city: string; active: boolean }> =
    data && data.ok && "universities" in data && Array.isArray(data.universities) ? data.universities : [];

  async function transfer(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const result = await postTransfer({ data: { email: transferEmail } });
    if (!result.ok) setError(result.error);
    else {
      setNotice(result.notice);
      setTransferEmail("");
    }
    await load();
  }

  async function onReport(id: string, action: "uphold" | "dismiss") {
    setError("");
    setNotice("");
    const result = await postReportDecision({ data: { id, action } });
    if (!result.ok) setError(result.error);
    else setNotice(result.notice);
    await load();
  }

  async function toggleUniversity(id: string, active: boolean) {
    setError("");
    setNotice("");
    const result = await postUniversity({ data: { id, active } });
    if (!result.ok) setError(result.error);
    else setNotice(result.notice);
    await load();
  }

  return (
    <div className="grid max-w-3xl gap-6">
      <header>
        <h1 className="text-4xl">Review desk</h1>
        <p className="mt-2 text-muted">
          Confirming a payment publishes the advertisement for 30 days. Rejecting it keeps the listing out of search.
          You cannot decide a listing that belongs to this account.
        </p>
      </header>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {notice ? <Banner tone="ok">{notice}</Banner> : null}

      {data?.ok && !data.isReviewer ? (
        data.reviewerExists ? (
          <p className="border border-line bg-surface p-4">A reviewer is already appointed. This account cannot take that seat.</p>
        ) : (
          <form className="grid gap-3 border border-line bg-surface p-4" onSubmit={(event) => void claim(event)}>
            <h2 className="text-2xl">Claim the empty reviewer seat</h2>
            <p className="text-sm text-muted">
              Do this before any owner posts. This account cannot advertise. To leave the seat later, transfer it to an
              account that has no listings.
            </p>
            <label className="grid gap-1 text-sm font-semibold">
              Phone
              <input className={controlClass} required autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <button type="submit" className="min-h-11 justify-self-start bg-pine px-4 font-semibold text-on-pine">
              Become the reviewer
            </button>
          </form>
        )
      ) : null}

      {data?.ok && data.isReviewer ? (
        <div className="grid gap-8">
          <section className="grid gap-3">
            <h2 className="text-2xl">Payment queue</h2>
            {queue.length === 0 ? <p className="text-muted">No owner listings are waiting.</p> : null}
            {queue.map((listing) => (
              <article key={listing.id} className="grid gap-2 border border-line bg-surface p-4">
                <h3 className="text-2xl">{listing.title}</h3>
                <p className="text-sm text-muted">
                  {listing.ownerName || "Owner"} · {listing.ownerEmail || "no email"} · {pkr(listing.rentAmount)} / month
                </p>
                <p>{listing.address}</p>
                <p className="text-sm">
                  Reference: <span className="font-semibold">{listing.paymentReference || "none yet"}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="min-h-11 bg-pine px-4 font-semibold text-on-pine" onClick={() => void decide(listing.id, "confirm")}>
                    Confirm 30 days
                  </button>
                  <button type="button" className="min-h-11 border border-danger px-4 font-semibold text-danger" onClick={() => void decide(listing.id, "reject")}>
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </section>
          <section className="grid gap-3">
            <h2 className="text-2xl">Open reports</h2>
            {reports.length === 0 ? <p className="text-muted">No open reports.</p> : null}
            {reports.map((report) => (
              <article key={report.id} className="grid gap-2 border border-line bg-surface p-4">
                <h3 className="text-2xl">{report.title}</h3>
                <p className="text-sm font-semibold">{REPORT_LABELS[report.reason as ReportReason] ?? report.reason}</p>
                <p>{report.details}</p>
                <p className="text-sm text-muted">{report.reporter_email || "No email left"}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="min-h-11 border border-danger px-4 font-semibold text-danger" onClick={() => void onReport(report.id, "uphold")}>
                    Remove listing
                  </button>
                  <button type="button" className="min-h-11 border border-line px-4 font-semibold" onClick={() => void onReport(report.id, "dismiss")}>
                    Dismiss
                  </button>
                </div>
              </article>
            ))}
          </section>
          <section className="grid gap-3">
            <h2 className="text-2xl">Universities</h2>
            <p className="text-sm text-muted">Hidden universities disappear from the student selector. Existing coordinates stay on file.</p>
            {universities.map((campus) => (
              <div key={campus.id} className="flex flex-wrap items-center justify-between gap-2 border border-line bg-surface px-3 py-2">
                <p>
                  <span className="font-semibold">{campus.name}</span>
                  <span className="text-muted"> · {campus.city} · {campus.active ? "Selectable" : "Hidden"}</span>
                </p>
                <button
                  type="button"
                  className="min-h-11 border border-line px-3 text-sm font-semibold"
                  onClick={() => void toggleUniversity(campus.id, !campus.active)}
                >
                  {campus.active ? "Hide" : "Show"}
                </button>
              </div>
            ))}
          </section>
          <form className="grid gap-3 border border-line bg-surface p-4" onSubmit={(event) => void transfer(event)}>
            <h2 className="text-2xl">Transfer the review seat</h2>
            <p className="text-sm text-muted">
              The other account must already exist and must have no listings. After this, only that account can confirm fees and reports.
            </p>
            <label className="grid gap-1 text-sm font-semibold">
              Account email
              <input className={controlClass} type="email" required value={transferEmail} onChange={(event) => setTransferEmail(event.target.value)} />
            </label>
            <button type="submit" className="min-h-11 justify-self-start border border-line px-4 font-semibold">
              Transfer seat
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
