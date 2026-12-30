import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { HostelType } from "./data";

export type Role = "student" | "owner";
export type ThemeName = "light" | "dark" | "contrast";
export type ModalName =
  | "filters"
  | "voice"
  | "captcha"
  | "audio"
  | "call"
  | "type"
  | "report"
  | "pay"
  | "logout"
  | "delete-account"
  | "qr"
  | "theme"
  | "delete-listing"
  | null;

export type Account = {
  name: string;
  email: string;
  role: Role;
  hostelType: HostelType;
};

export type Visit = {
  id: string;
  hostelId: string;
  day: string;
  time: string;
  status: "Pending" | "Accepted" | "Rejected" | "Cancelled";
};

export type Note = {
  id: string;
  title: string;
  body: string;
  read: boolean;
};

export type OwnerListing = {
  id: string;
  name: string;
  address: string;
  rent: number;
  vacancies: number;
  type: HostelType;
  facilities: string[];
  paid: boolean;
  photo: string;
};

export type ChatMessage = { from: "student" | "owner"; text: string };

type State = {
  account: Account | null;
  campusId: string;
  radius: 1 | 3 | 5;
  sort: "distance" | "rent";
  maxRent: number | null;
  facilities: string[];
  saved: string[];
  compare: string[];
  theme: ThemeName;
  modal: ModalName;
  humanOk: boolean;
  visits: Visit[];
  notes: Note[];
  listings: OwnerListing[];
  messages: ChatMessage[];
  toast: string;
  qrHostelId: string;
  callState: string;
  voiceHeard: string;
  reportHostelId: string;
  deleteListingId: string;
  setCampus: (id: string) => void;
  setRadius: (km: 1 | 3 | 5) => void;
  setSort: (sort: "distance" | "rent") => void;
  setMaxRent: (value: number | null) => void;
  toggleFacility: (name: string) => void;
  resetFilters: () => void;
  toggleSaved: (id: string) => void;
  toggleCompare: (id: string) => void;
  open: (modal: ModalName) => void;
  close: () => void;
  setTheme: (theme: ThemeName) => void;
  setHumanOk: (value: boolean) => void;
  signIn: (account: Account) => void;
  signOut: () => void;
  resetAccount: () => void;
  bookVisit: (visit: Omit<Visit, "id" | "status">) => void;
  setVisitStatus: (id: string, status: Visit["status"]) => void;
  markNotesRead: () => void;
  pushNote: (title: string, body: string) => void;
  say: (toast: string) => void;
  addListing: (listing: OwnerListing) => void;
  updateListing: (id: string, patch: Partial<OwnerListing>) => void;
  removeListing: (id: string) => void;
  markPaid: (id: string) => void;
  sendMessage: (from: ChatMessage["from"], text: string) => void;
  setQr: (id: string) => void;
  setCallState: (value: string) => void;
  setVoiceHeard: (value: string) => void;
  setReportHostel: (id: string) => void;
  setDeleteListing: (id: string) => void;
};

const seedListings: OwnerListing[] = [
  {
    id: "green",
    name: "Green View Hostel",
    address: "Street 23, G-13, Islamabad",
    rent: 14000,
    vacancies: 4,
    type: "girls",
    facilities: ["WiFi", "Mess"],
    paid: false,
    photo: "/hostels/court.jpg",
  },
  {
    id: "corner",
    name: "Campus Corner Hostel",
    address: "Street 7, H-13, Islamabad",
    rent: 15000,
    vacancies: 2,
    type: "boys",
    facilities: ["WiFi", "Mess", "AC"],
    paid: true,
    photo: "/hostels/facade.jpg",
  },
];

const seedNotes: Note[] = [
  { id: "n1", title: "Visit request", body: "Your Saturday visit is still waiting for the owner.", read: false },
  { id: "n2", title: "Message", body: "Green View Hostel replied to a demo enquiry.", read: false },
  { id: "n3", title: "Saved place", body: "Margalla Boys Hostel is still inside 1 km of NUST H-12.", read: true },
];

export const usePrototype = create<State>()(
  persist(
    (set) => ({
      account: null,
      campusId: "nust-h12",
      radius: 3,
      sort: "distance",
      maxRent: 35000,
      facilities: [],
      saved: ["margalla"],
      compare: [],
      theme: "light",
      modal: null,
      humanOk: false,
      visits: [{ id: "v1", hostelId: "green", day: "Fri, 8 Jan", time: "13:00", status: "Pending" }],
      notes: seedNotes,
      listings: seedListings,
      messages: [
        { from: "student", text: "Is a bed free this weekend?" },
        { from: "owner", text: "Yes. Saturday at 1 pm still works." },
      ],
      toast: "",
      qrHostelId: "green",
      callState: "",
      voiceHeard: "",
      reportHostelId: "",
      deleteListingId: "",
      setCampus: (campusId) => set({ campusId }),
      setRadius: (radius) => set({ radius }),
      setSort: (sort) => set({ sort }),
      setMaxRent: (maxRent) => set({ maxRent }),
      toggleFacility: (name) =>
        set((state) => ({
          facilities: state.facilities.includes(name)
            ? state.facilities.filter((item) => item !== name)
            : [...state.facilities, name],
        })),
      resetFilters: () => set({ radius: 3, maxRent: 35000, facilities: [] }),
      toggleSaved: (id) =>
        set((state) => ({
          saved: state.saved.includes(id) ? state.saved.filter((item) => item !== id) : [...state.saved, id],
        })),
      toggleCompare: (id) =>
        set((state) => {
          if (state.compare.includes(id)) return { compare: state.compare.filter((item) => item !== id) };
          if (state.compare.length >= 3) return { toast: "You can compare three hostels at a time. Remove one first." };
          return { compare: [...state.compare, id] };
        }),
      open: (modal) => set({ modal }),
      close: () => set({ modal: null }),
      setTheme: (theme) => set({ theme }),
      setHumanOk: (humanOk) => set({ humanOk }),
      signIn: (account) => set({ account, humanOk: false, modal: null }),
      signOut: () => set({ account: null, modal: null }),
      resetAccount: () =>
        set({
          account: null,
          saved: [],
          compare: [],
          visits: [],
          modal: null,
          toast: "The demo account was reset on this browser.",
        }),
      bookVisit: (visit) =>
        set((state) => ({
          visits: [{ ...visit, id: `v${Date.now()}`, status: "Pending" }, ...state.visits],
          notes: [
            { id: `n${Date.now()}`, title: "Visit requested", body: `${visit.day} at ${visit.time} is waiting for the owner.`, read: false },
            ...state.notes,
          ],
        })),
      setVisitStatus: (id, status) =>
        set((state) => ({
          visits: state.visits.map((visit) => (visit.id === id ? { ...visit, status } : visit)),
        })),
      markNotesRead: () => set((state) => ({ notes: state.notes.map((note) => ({ ...note, read: true })) })),
      pushNote: (title, body) =>
        set((state) => ({ notes: [{ id: `n${Date.now()}`, title, body, read: false }, ...state.notes] })),
      say: (toast) => set({ toast }),
      addListing: (listing) => set((state) => ({ listings: [listing, ...state.listings] })),
      updateListing: (id, patch) =>
        set((state) => ({
          listings: state.listings.map((listing) => (listing.id === id ? { ...listing, ...patch } : listing)),
        })),
      removeListing: (id) => set((state) => ({ listings: state.listings.filter((listing) => listing.id !== id), modal: null })),
      markPaid: (id) =>
        set((state) => ({
          listings: state.listings.map((listing) => (listing.id === id ? { ...listing, paid: true } : listing)),
          modal: null,
        })),
      sendMessage: (from, text) => set((state) => ({ messages: [...state.messages, { from, text }] })),
      setQr: (qrHostelId) => set({ qrHostelId }),
      setCallState: (callState) => set({ callState }),
      setVoiceHeard: (voiceHeard) => set({ voiceHeard }),
      setReportHostel: (reportHostelId) => set({ reportHostelId }),
      setDeleteListing: (deleteListingId) => set({ deleteListingId }),
    }),
    { name: "hostelfinder-figma-ui", skipHydration: true, partialize: (state) => ({
      account: state.account,
      campusId: state.campusId,
      radius: state.radius,
      sort: state.sort,
      maxRent: state.maxRent,
      facilities: state.facilities,
      saved: state.saved,
      compare: state.compare,
      theme: state.theme,
      visits: state.visits,
      notes: state.notes,
      listings: state.listings,
      messages: state.messages,
    }) },
  ),
);
