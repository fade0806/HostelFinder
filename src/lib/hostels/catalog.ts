export const MONTHLY_FEE_PKR = 2000;
export const MAX_LISTINGS_PER_OWNER = 20;
export const MAX_PHOTOS = 4;
export const MOVE_RESET_KM = 0.2;

export const FACILITIES = [
  "Wi-Fi",
  "Mess",
  "Laundry",
  "Generator",
  "Study room",
  "Kitchen",
  "Security",
  "Attached bath",
] as const;

export type Facility = (typeof FACILITIES)[number];
export type Audience = "boys" | "girls" | "any";

export type Campus = {
  id: string;
  name: string;
  city: "Islamabad" | "Rawalpindi";
  lat: number;
  lng: number;
};

export const UNIVERSITIES: Campus[] = [
  { id: "nust-h12", name: "NUST, H-12", city: "Islamabad", lat: 33.6426, lng: 72.9904 },
  { id: "fast-isb", name: "FAST-NUCES, Islamabad", city: "Islamabad", lat: 33.6563, lng: 73.0161 },
  { id: "comsats-isb", name: "COMSATS University, Islamabad", city: "Islamabad", lat: 33.6518, lng: 73.1566 },
  { id: "qau", name: "Quaid-i-Azam University", city: "Islamabad", lat: 33.7472, lng: 73.1376 },
  { id: "iiui-h10", name: "IIUI, H-10", city: "Islamabad", lat: 33.6569, lng: 73.0234 },
  { id: "numl", name: "NUML, H-9", city: "Islamabad", lat: 33.6685, lng: 73.0415 },
  { id: "air-uni", name: "Air University", city: "Islamabad", lat: 33.6628, lng: 73.0155 },
  { id: "bahria-h11", name: "Bahria University, H-11", city: "Islamabad", lat: 33.6682, lng: 73.0528 },
  { id: "pieas", name: "PIEAS, Nilore", city: "Islamabad", lat: 33.6555, lng: 73.2585 },
  { id: "cust", name: "CUST, Kahuta Road", city: "Islamabad", lat: 33.5472, lng: 73.1836 },
  { id: "riphah-i14", name: "Riphah International University, I-14", city: "Islamabad", lat: 33.6355, lng: 72.9688 },
  { id: "szabist", name: "SZABIST, Islamabad", city: "Islamabad", lat: 33.6772, lng: 73.0518 },
  { id: "mcs", name: "Military College of Signals, NUST", city: "Rawalpindi", lat: 33.5918, lng: 73.0475 },
  { id: "aarid", name: "PMAS Arid Agriculture University", city: "Rawalpindi", lat: 33.6502, lng: 73.0825 },
  { id: "fjwu", name: "Fatima Jinnah Women University", city: "Rawalpindi", lat: 33.5836, lng: 73.0684 },
  { id: "foundation", name: "Foundation University", city: "Rawalpindi", lat: 33.5365, lng: 73.0945 },
];

export type SampleListing = {
  id: string;
  title: string;
  universityId: string;
  northKm: number;
  eastKm: number;
  address: string;
  rent: number;
  facilities: string;
  vacancies: number;
  phone: string;
  audience: Audience;
  description: string;
  paid: boolean;
  photo: string;
};

export const SAMPLES: SampleListing[] = [
  {
    id: "sample-nust-near",
    title: "Margalla View Hostel",
    universityId: "nust-h12",
    northKm: 0.4,
    eastKm: 0,
    address: "Street 4, H-13, Islamabad",
    rent: 18000,
    facilities: "Wi-Fi, Mess, Study room",
    vacancies: 4,
    phone: "0300-0001001",
    audience: "boys",
    description:
      "Sample listing near NUST H-12. HostelFinder has not visited this building. Confirm the room and the rent with the owner before you pay anyone.",
    paid: true,
    photo: "/hostels/court.jpg",
  },
  {
    id: "sample-nust-3",
    title: "H-12 Scholars Inn",
    universityId: "nust-h12",
    northKm: 0,
    eastKm: 2,
    address: "G-12, Islamabad",
    rent: 15000,
    facilities: "Wi-Fi, Laundry",
    vacancies: 2,
    phone: "0300-0001002",
    audience: "any",
    description: "Sample listing about 2 km east of NUST H-12. Demonstration data, not an inspection.",
    paid: true,
    photo: "/hostels/room.jpg",
  },
  {
    id: "sample-nust-5",
    title: "G-10 Student House",
    universityId: "nust-h12",
    northKm: 4,
    eastKm: 0,
    address: "G-10 Markaz, Islamabad",
    rent: 22000,
    facilities: "Wi-Fi, Kitchen",
    vacancies: 1,
    phone: "0300-0001003",
    audience: "boys",
    description: "Sample listing about 4 km north of NUST H-12. It should appear at 5 km and not at 3 km.",
    paid: true,
    photo: "/hostels/facade.jpg",
  },
  {
    id: "sample-nust-far",
    title: "Too Far Lodge",
    universityId: "nust-h12",
    northKm: 0,
    eastKm: 8,
    address: "Outside the 5 km radius of NUST",
    rent: 9000,
    facilities: "Wi-Fi",
    vacancies: 6,
    phone: "0300-0001004",
    audience: "any",
    description: "Sample listing that must stay outside a 5 km search of NUST.",
    paid: true,
    photo: "/hostels/mess.jpg",
  },
  {
    id: "sample-nust-unpaid",
    title: "Unpaid Example Hostel",
    universityId: "nust-h12",
    northKm: 0.3,
    eastKm: 0,
    address: "H-13, Islamabad",
    rent: 12000,
    facilities: "Wi-Fi",
    vacancies: 3,
    phone: "0300-0001005",
    audience: "boys",
    description: "Sample listing whose advertisement fee is not current. It must not appear in public search.",
    paid: false,
    photo: "/hostels/room.jpg",
  },
  {
    id: "sample-fast",
    title: "Brohi Road Hostel",
    universityId: "fast-isb",
    northKm: 0.5,
    eastKm: 0.2,
    address: "Near A.K. Brohi Road, Islamabad",
    rent: 20000,
    facilities: "Wi-Fi, Mess, Generator",
    vacancies: 5,
    phone: "0300-0002001",
    audience: "girls",
    description: "Sample listing near FAST-NUCES Islamabad. Confirm the ward and the timings yourself.",
    paid: true,
    photo: "/hostels/court.jpg",
  },
  {
    id: "sample-comsats",
    title: "Park Road Residence",
    universityId: "comsats-isb",
    northKm: 0.8,
    eastKm: 0,
    address: "Near Park Road, Islamabad",
    rent: 16000,
    facilities: "Wi-Fi, Mess",
    vacancies: 2,
    phone: "0300-0003001",
    audience: "any",
    description: "Sample listing near COMSATS Islamabad.",
    paid: true,
    photo: "/hostels/facade.jpg",
  },
  {
    id: "sample-qau",
    title: "Shahdara Ridge Rooms",
    universityId: "qau",
    northKm: 0.6,
    eastKm: 0.3,
    address: "Near QAU campus gate, Islamabad",
    rent: 14000,
    facilities: "Wi-Fi, Security, Study room",
    vacancies: 3,
    phone: "0300-0006001",
    audience: "boys",
    description: "Sample listing near Quaid-i-Azam University. The pin is a straight-line offset, not a street address survey.",
    paid: true,
    photo: "/hostels/mess.jpg",
  },
  {
    id: "sample-bahria",
    title: "H-11 Annex",
    universityId: "bahria-h11",
    northKm: 0.4,
    eastKm: -0.2,
    address: "H-11, Islamabad",
    rent: 19000,
    facilities: "Wi-Fi, Laundry, Generator",
    vacancies: 2,
    phone: "0300-0007001",
    audience: "any",
    description: "Sample listing near Bahria University H-11.",
    paid: true,
    photo: "/hostels/room.jpg",
  },
  {
    id: "sample-mcs",
    title: "Saddar Student Hostel",
    universityId: "mcs",
    northKm: 0.6,
    eastKm: 0.2,
    address: "Near Humayun Road, Rawalpindi",
    rent: 14000,
    facilities: "Wi-Fi, Laundry, Mess",
    vacancies: 3,
    phone: "0300-0004001",
    audience: "boys",
    description: "Sample listing near Military College of Signals.",
    paid: true,
    photo: "/hostels/facade.jpg",
  },
  {
    id: "sample-fjwu",
    title: "Mall Road Girls Hostel",
    universityId: "fjwu",
    northKm: 0.4,
    eastKm: -0.2,
    address: "Near The Mall, Rawalpindi",
    rent: 17000,
    facilities: "Wi-Fi, Mess, Security",
    vacancies: 2,
    phone: "0300-0005001",
    audience: "girls",
    description: "Sample listing near Fatima Jinnah Women University. Ask the warden before you travel.",
    paid: true,
    photo: "/hostels/room.jpg",
  },
  {
    id: "sample-arid",
    title: "Murree Road Student House",
    universityId: "aarid",
    northKm: 0.7,
    eastKm: 0.1,
    address: "Near Arid Agriculture University, Rawalpindi",
    rent: 13000,
    facilities: "Wi-Fi, Kitchen",
    vacancies: 0,
    phone: "0300-0008001",
    audience: "any",
    description: "Sample listing near PMAS Arid Agriculture University. Zero vacancies, so the open-beds filter hides it.",
    paid: true,
    photo: "/hostels/court.jpg",
  },
];

export function audienceLabel(audience: Audience) {
  if (audience === "boys") return "Boys";
  if (audience === "girls") return "Girls";
  return "Anyone";
}

export function splitFacilities(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}
