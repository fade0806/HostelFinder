export type HostelType = "boys" | "girls" | "any";

export type Campus = {
  id: string;
  name: string;
  short: string;
  city: "Islamabad" | "Rawalpindi";
  area: string;
};

export type Hostel = {
  id: string;
  name: string;
  campusId: string;
  km: number;
  rent: number;
  type: HostelType;
  facilities: string[];
  rating: number;
  area: string;
  address: string;
  vacancies: number;
  phone: string;
  blurb: string;
  review: string;
  photos: string[];
  code: string;
};

export const CAMPUSES: Campus[] = [
  { id: "nust-h12", name: "NUST, H-12", short: "NUST H-12", city: "Islamabad", area: "Islamabad" },
  { id: "fast-isb", name: "FAST-NUCES, Islamabad", short: "FAST", city: "Islamabad", area: "Islamabad" },
  { id: "comsats-isb", name: "COMSATS University, Islamabad", short: "COMSATS", city: "Islamabad", area: "Islamabad" },
  { id: "qau", name: "Quaid-i-Azam University", short: "QAU", city: "Islamabad", area: "Islamabad" },
  { id: "iiui-h10", name: "IIUI, H-10", short: "IIUI H-10", city: "Islamabad", area: "Islamabad" },
  { id: "numl", name: "NUML, H-9", short: "NUML", city: "Islamabad", area: "Islamabad" },
  { id: "air-uni", name: "Air University", short: "Air University", city: "Islamabad", area: "Islamabad" },
  { id: "bahria-h11", name: "Bahria University, H-11", short: "Bahria H-11", city: "Islamabad", area: "Islamabad" },
  { id: "pieas", name: "PIEAS, Nilore", short: "PIEAS", city: "Islamabad", area: "Islamabad" },
  { id: "cust", name: "CUST, Kahuta Road", short: "CUST", city: "Islamabad", area: "Islamabad" },
  { id: "riphah-i14", name: "Riphah International University, I-14", short: "Riphah I-14", city: "Islamabad", area: "Islamabad" },
  { id: "szabist", name: "SZABIST, Islamabad", short: "SZABIST", city: "Islamabad", area: "Islamabad" },
  { id: "mcs", name: "Military College of Signals, NUST", short: "MCS", city: "Rawalpindi", area: "Rawalpindi" },
  { id: "aarid", name: "PMAS Arid Agriculture University", short: "PMAS Arid", city: "Rawalpindi", area: "Rawalpindi" },
  { id: "fjwu", name: "Fatima Jinnah Women University", short: "FJWU", city: "Rawalpindi", area: "Rawalpindi" },
  { id: "foundation", name: "Foundation University", short: "Foundation", city: "Rawalpindi", area: "Rawalpindi" },
];

const room = "/hostels/room.jpg";
const court = "/hostels/court.jpg";
const mess = "/hostels/mess.jpg";
const facade = "/hostels/facade.jpg";

export const HOSTELS: Hostel[] = [
  {
    id: "margalla",
    name: "Margalla Boys Hostel",
    campusId: "nust",
    km: 0.6,
    rent: 18000,
    type: "boys",
    facilities: ["WiFi", "Mess", "AC"],
    rating: 4.5,
    area: "H-12, Islamabad",
    address: "Street 12, H-13, Islamabad",
    vacancies: 3,
    phone: "0300 000 0000",
    blurb: "Separate study area, 24-hour water, backup power and a guard at the gate. Visit before you pay any advance.",
    review: "Quiet study area and an easy commute to campus.",
    photos: [room, facade, mess],
    code: "HF-MARGALLA",
  },
  {
    id: "green",
    name: "Green View Hostel",
    campusId: "nust",
    km: 0.9,
    rent: 14000,
    type: "girls",
    facilities: ["WiFi", "Mess"],
    rating: 4,
    area: "G-13, Islamabad",
    address: "Street 23, G-13, Islamabad",
    vacancies: 4,
    phone: "0300 000 0000",
    blurb: "A smaller house with a shared mess. The walk to H-12 is short. Confirm the room in person.",
    review: "The mess was simple and the warden answered messages the same day.",
    photos: [court, room, mess],
    code: "HF-GREEN-VIEW",
  },
  {
    id: "capital",
    name: "Capital Residency",
    campusId: "nust",
    km: 2.4,
    rent: 22000,
    type: "any",
    facilities: ["WiFi", "AC"],
    rating: 5,
    area: "G-11, Islamabad",
    address: "Service road, G-11, Islamabad",
    vacancies: 2,
    phone: "0300 000 0000",
    blurb: "Larger rooms and air conditioning. It is inside 3 km of NUST and outside 1 km.",
    review: "The room matched the photos. Ask about the electricity share before you decide.",
    photos: [facade, room, court],
    code: "HF-CAPITAL",
  },
  {
    id: "scholars",
    name: "Scholars Inn",
    campusId: "nust",
    km: 4.5,
    rent: 12000,
    type: "boys",
    facilities: ["Mess", "Laundry"],
    rating: 3.8,
    area: "G-10, Islamabad",
    address: "G-10 Markaz, Islamabad",
    vacancies: 6,
    phone: "0300 000 0000",
    blurb: "Lower rent, farther from the gate. It appears only when the radius is 5 km.",
    review: "Cheap, but the commute is the thing to test on a weekday morning.",
    photos: [mess, room, facade],
    code: "HF-SCHOLARS",
  },
  {
    id: "fast-house",
    name: "H-11 Study House",
    campusId: "fast",
    km: 0.7,
    rent: 16000,
    type: "any",
    facilities: ["WiFi", "Mess"],
    rating: 4.2,
    area: "H-11, Islamabad",
    address: "Street 4, H-11/4, Islamabad",
    vacancies: 3,
    phone: "0300 000 0000",
    blurb: "Sample listing near FAST-NUCES. HostelFinder has not inspected this building.",
    review: "Close enough to walk between classes.",
    photos: [room, mess, facade],
    code: "HF-FAST-HOUSE",
  },
  {
    id: "arid-lodge",
    name: "Murree Road Lodge",
    campusId: "arid",
    km: 1.2,
    rent: 11000,
    type: "boys",
    facilities: ["Mess", "WiFi"],
    rating: 3.9,
    area: "Rawalpindi",
    address: "Murree Road, Rawalpindi",
    vacancies: 5,
    phone: "0300 000 0000",
    blurb: "Sample listing near PMAS Arid. Confirm the exact stop with the owner.",
    review: "Ask which gate the van actually uses.",
    photos: [facade, mess, room],
    code: "HF-ARID",
  },
];

export const DAYS = ["Fri, 8 Jan", "Sat, 9 Jan", "Sun, 10 Jan"];
export const TIMES = ["10:00", "13:00", "16:00"];
export const PHOTO_LABELS = ["Room", "Building", "Mess"];

export function campusById(id: string) {
  return CAMPUSES.find((campus) => campus.id === id) ?? CAMPUSES[0];
}

export function hostelById(id: string) {
  return HOSTELS.find((hostel) => hostel.id === id);
}

export function hostelByCode(code: string) {
  const normalized = code.trim().toUpperCase();
  return HOSTELS.find((hostel) => hostel.code === normalized);
}

export function typeLabel(type: HostelType) {
  if (type === "boys") return "Boys";
  if (type === "girls") return "Girls";
  return "All students";
}

export function money(amount: number) {
  return `Rs ${amount.toLocaleString("en-PK")}`;
}
