const DAY = 24 * 60 * 60 * 1000;

export type Standing = {
  label: string;
  detail: string;
  expiring: boolean;
};

export function listingStanding(input: {
  status: "published" | "unpublished" | "removed";
  paymentStatus: "pending" | "paid" | "failed";
  paidUntil: string | null;
  now?: number;
}): Standing {
  const now = input.now ?? Date.now();
  if (input.status === "removed") {
    return { label: "Suspended", detail: "Removed after a report. It cannot go back into search.", expiring: false };
  }
  if (input.status === "unpublished") {
    return { label: "Unpublished", detail: "Hidden by the owner. Search also requires a confirmed fee.", expiring: false };
  }
  if (input.paymentStatus === "failed") {
    return { label: "Payment failed", detail: "The reviewer rejected the reference. Submit a new one.", expiring: false };
  }
  if (input.paymentStatus !== "paid" || !input.paidUntil) {
    return { label: "Pending payment", detail: "Not in search until a different reviewer confirms the receipt.", expiring: false };
  }
  const until = new Date(input.paidUntil).getTime();
  if (!Number.isFinite(until) || until <= now) {
    return { label: "Expired", detail: "The 30-day fee has ended. It is out of search.", expiring: false };
  }
  const expiring = until - now <= 7 * DAY;
  const date = new Date(until).toLocaleDateString("en-PK");
  return {
    label: expiring ? "Active, expiring soon" : "Active",
    detail: `In search until ${date}. Rent is 2,000 PKR per 30 days, paid outside the app.`,
    expiring,
  };
}

export function vacancyNote(vacancies: number | null, updatedAt: string | null, now = Date.now()) {
  if (vacancies === null) return "Vacancy not confirmed by the owner";
  const count = `${vacancies} ${vacancies === 1 ? "vacancy" : "vacancies"}`;
  if (!updatedAt) return count;
  const updated = new Date(updatedAt).getTime();
  if (!Number.isFinite(updated) || now - updated <= 30 * DAY) return count;
  return `${count}. Last updated ${new Date(updated).toLocaleDateString("en-PK")}. Confirm with the owner.`;
}
