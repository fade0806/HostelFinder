import { useEffect, useState } from "react";
import { fetchHostel, fetchHostels, fetchSavedHostels } from "@/lib/hostels/api";
import { CAMPUSES } from "./data";
import { usePrototype } from "./store";

export type LiveHostel = {
  id: string;
  title: string;
  address: string;
  rentAmount: number;
  description: string;
  facilities: string[];
  vacancies: number | null;
  contactPhone: string;
  audience: "boys" | "girls" | "any";
  distanceKm: number | null;
  photos: string[];
  sample: boolean;
};

const LEGACY_CAMPUS: Record<string, string> = {
  nust: "nust-h12",
  fast: "fast-isb",
  comsats: "comsats-isb",
  iiui: "iiui-h10",
  air: "air-uni",
  bahria: "bahria-h11",
  arid: "aarid",
};

export function resolveCampus(id: string) {
  if (CAMPUSES.some((campus) => campus.id === id)) return id;
  return LEGACY_CAMPUS[id] ?? "nust-h12";
}

function asHostels(value: unknown): LiveHostel[] | null {
  if (!value || typeof value !== "object" || !("ok" in value)) return null;
  const result = value as { ok: boolean; error?: string; hostels?: LiveHostel[] };
  if (!result.ok) return null;
  return result.hostels ?? [];
}

export function useLiveSearch() {
  const campusId = usePrototype((state) => state.campusId);
  const radius = usePrototype((state) => state.radius);
  const sort = usePrototype((state) => state.sort) === "rent" ? "rent" : "distance";
  const [hostels, setHostels] = useState<LiveHostel[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const universityId = resolveCampus(campusId);
    if (universityId !== campusId) usePrototype.getState().setCampus(universityId);
    let stop = false;
    setStatus("loading");
    void fetchHostels({
      data: { universityId, radiusKm: radius, sort, includeSamples: true },
    })
      .then((result) => {
        if (stop) return;
        const rows = asHostels(result);
        if (!rows) {
          setHostels([]);
          setStatus("error");
          setMessage(
            result && typeof result === "object" && "error" in result
              ? String((result as { error: string }).error)
              : "Search failed.",
          );
          return;
        }
        setHostels(rows);
        setStatus("ready");
        setMessage("");
      })
      .catch(() => {
        if (stop) return;
        setHostels([]);
        setStatus("error");
        setMessage("The database search did not answer. No hostels were invented to fill the page.");
      });
    return () => {
      stop = true;
    };
  }, [campusId, radius, sort]);

  return { hostels, status, message, radius, sort };
}

export function useLiveHostel(id: string) {
  const campusId = usePrototype((state) => state.campusId);
  const [hostel, setHostel] = useState<LiveHostel | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    let stop = false;
    setStatus("loading");
    void fetchHostel({
      data: { id, universityId: resolveCampus(campusId), includeSamples: true },
    })
      .then((result) => {
        if (stop) return;
        if (result && typeof result === "object" && "ok" in result && result.ok && "hostel" in result) {
          setHostel((result as { hostel: LiveHostel }).hostel);
          setStatus("ready");
          return;
        }
        setHostel(null);
        setStatus("missing");
      })
      .catch(() => {
        if (stop) return;
        setHostel(null);
        setStatus("missing");
      });
    return () => {
      stop = true;
    };
  }, [id, campusId]);

  return { hostel, status };
}

export function useSavedHostels(ids: string[]) {
  const key = ids.join(",");
  const [hostels, setHostels] = useState<LiveHostel[]>([]);
  const [status, setStatus] = useState<"loading" | "ready">("loading");

  useEffect(() => {
    let stop = false;
    if (!key) {
      setHostels([]);
      setStatus("ready");
      return;
    }
    setStatus("loading");
    void fetchSavedHostels({ data: { ids: key.split(","), includeSamples: true } })
      .then((result) => {
        if (stop) return;
        setHostels(asHostels(result) ?? []);
        setStatus("ready");
      })
      .catch(() => {
        if (stop) return;
        setHostels([]);
        setStatus("ready");
      });
    return () => {
      stop = true;
    };
  }, [key]);

  return { hostels, status };
}
