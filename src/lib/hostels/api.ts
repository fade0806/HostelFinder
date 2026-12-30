import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";
import { getSql } from "@/lib/db";
import {
  addPhoto,
  accountState,
  claimReviewer,
  consumeRate,
  createListing,
  decidePayment,
  decideReport,
  deleteAccount,
  deleteOwnListing,
  fileReport,
  getHostel,
  getHostelsByIds,
  listUniversities,
  openReports,
  ownerListings,
  removePhoto,
  reviewQueue,
  reviewerState,
  reviewerUniversities,
  savePhone,
  saveRole,
  searchHostels,
  setUniversityActive,
  transferReviewer,
  updateListing,
} from "./repo";

async function run<T>(work: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  try {
    return await work();
  } catch (error) {
    console.error(error);
    return { ok: false, error: "Something went wrong." };
  }
}

export const fetchUniversities = createServerFn({ method: "GET" }).handler(async () => {
  return run(async () => listUniversities(await getSql()));
});

export const fetchHostels = createServerFn({ method: "GET" })
  .validator((input: unknown) => input)
  .handler(async ({ data }) => {
    return run(async () => searchHostels(await getSql(), data));
  });

export const fetchHostel = createServerFn({ method: "GET" })
  .validator((input: unknown) => input)
  .handler(async ({ data }) => {
    const body = (data ?? {}) as { id?: unknown; universityId?: unknown; includeSamples?: unknown };
    return run(async () => getHostel(await getSql(), body.id, body.universityId, body.includeSamples === true));
  });

export const fetchSavedHostels = createServerFn({ method: "GET" })
  .validator((input: unknown) => input)
  .handler(async ({ data }) => {
    const body = (data ?? {}) as { ids?: unknown; includeSamples?: unknown };
    return run(async () => getHostelsByIds(await getSql(), body.ids, body.includeSamples === true));
  });

export const fetchDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    return run(async () => ownerListings(await getSql(), context.userId));
  });

export const fetchReview = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    return run(async () => {
      const sql = await getSql();
      const state = await reviewerState(sql, context.userId);
      if (!state.isReviewer) return state;
      const queue = await reviewQueue(sql, context.userId);
      const reports = await openReports(sql, context.userId);
      const universities = await reviewerUniversities(sql, context.userId);
      return {
        ...state,
        ...queue,
        reports: reports.ok ? reports.reports : [],
        universities: universities.ok ? universities.universities : [],
      };
    });
  });

export const postPhone = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const phone = (data as { phone?: unknown } | null)?.phone;
    return run(async () => savePhone(await getSql(), context.userId, phone));
  });

export const postClaimReviewer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    if (await consumeRate(await getSql(), `claim:${context.userId}`, 5, 15 * 60 * 1000)) {
      return { ok: false as const, error: "Too many attempts. Wait and try again." };
    }
    const phone = (data as { phone?: unknown } | null)?.phone;
    return run(async () => claimReviewer(await getSql(), context.userId, phone));
  });

export const postListing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    if (await consumeRate(await getSql(), `create:${context.userId}`, 10, 10 * 60 * 1000)) {
      return { ok: false as const, error: "Too many new listings. Wait and try again." };
    }
    return run(async () => createListing(await getSql(), context.userId, data));
  });

export const patchListing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const body = (data ?? {}) as { id?: unknown; patch?: unknown };
    return run(async () => updateListing(await getSql(), context.userId, body.id, body.patch));
  });

export const postPhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    if (await consumeRate(await getSql(), `photo:${context.userId}`, 20, 10 * 60 * 1000)) {
      return { ok: false as const, error: "Too many photos. Wait and try again." };
    }
    const body = (data ?? {}) as { id?: unknown; dataUrl?: unknown };
    return run(async () => addPhoto(await getSql(), context.userId, body.id, body.dataUrl));
  });

export const deletePhoto = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const body = (data ?? {}) as { listingId?: unknown; photoId?: unknown };
    return run(async () => removePhoto(await getSql(), context.userId, body.listingId, body.photoId));
  });

export const postDecision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    if (await consumeRate(await getSql(), `decide:${context.userId}`, 30, 10 * 60 * 1000)) {
      return { ok: false as const, error: "Too many decisions. Wait and try again." };
    }
    const body = (data ?? {}) as { id?: unknown; action?: unknown };
    return run(async () => decidePayment(await getSql(), context.userId, body.id, body.action));
  });

export const postReport = createServerFn({ method: "POST" })
  .validator((input: unknown) => input)
  .handler(async ({ data }) => {
    const body = (data ?? {}) as { id?: unknown; company?: unknown; email?: unknown };
    if (typeof body.company === "string" && body.company.trim()) {
      return { ok: true as const, notice: "Report received. The reviewer will read it." };
    }
    const sql = await getSql();
    if (await consumeRate(sql, "report:all", 40, 10 * 60 * 1000)) {
      return { ok: false as const, error: "Too many reports. Wait and try again." };
    }
    const listingKey = typeof body.id === "string" ? body.id.slice(0, 80) : "unknown";
    if (await consumeRate(sql, `report:listing:${listingKey}`, 8, 15 * 60 * 1000)) {
      return { ok: false as const, error: "Too many reports on this listing. Wait and try again." };
    }
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase().slice(0, 120) : "";
    if (email && (await consumeRate(sql, `report:email:${email}`, 5, 15 * 60 * 1000))) {
      return { ok: false as const, error: "Too many reports from this email. Wait and try again." };
    }
    return run(async () => fileReport(sql, body.id, data));
  });

export const postReportDecision = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const body = (data ?? {}) as { id?: unknown; action?: unknown };
    return run(async () => decideReport(await getSql(), context.userId, body.id, body.action));
  });

export const postTransfer = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const email = (data as { email?: unknown } | null)?.email;
    return run(async () => transferReviewer(await getSql(), context.userId, email));
  });

export const postUniversity = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const body = (data ?? {}) as { id?: unknown; active?: unknown };
    return run(async () => setUniversityActive(await getSql(), context.userId, body.id, body.active));
  });

export const fetchAccount = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    return run(async () => accountState(await getSql(), context.userId));
  });

export const postAccountRole = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const body = (data ?? {}) as { role?: unknown; phone?: unknown };
    return run(async () => saveRole(await getSql(), context.userId, body.role, body.phone));
  });

export const postDeleteListing = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context, data }) => {
    const id = (data as { id?: unknown } | null)?.id;
    return run(async () => deleteOwnListing(await getSql(), context.userId, id));
  });

export const postDeleteAccount = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator((input: unknown) => input)
  .handler(async ({ context }) => {
    return run(async () => deleteAccount(await getSql(), context.userId));
  });
