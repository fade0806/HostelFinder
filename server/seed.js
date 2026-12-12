import { offsetKm } from "./geo.js";
import { UNIVERSITIES } from "./universities.js";

function place(universityId, northKm, eastKm) {
  const campus = UNIVERSITIES.find((item) => item.id === universityId);
  return offsetKm(campus.lat, campus.lng, northKm, eastKm);
}

const SAMPLES = [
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
    description: "Sample listing near NUST H-12. Confirm the room and the rent with the owner before you decide.",
    paid: true,
    photo: "/samples/court.svg",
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
    description: "Sample listing about 2 km from NUST. This is demonstration data.",
    paid: true,
    photo: "/samples/room.svg",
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
    description: "Sample listing about 4 km from NUST. This is demonstration data.",
    paid: true,
    photo: "/samples/court.svg",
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
    description: "Sample listing that must stay outside a 5 km search.",
    paid: true,
    photo: "/samples/room.svg",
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
    description: "Sample listing whose advertisement fee is not current. It must not appear in public search.",
    paid: false,
    photo: "/samples/room.svg",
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
    description: "Sample listing near FAST-NUCES Islamabad.",
    paid: true,
    photo: "/samples/court.svg",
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
    description: "Sample listing near COMSATS Islamabad.",
    paid: true,
    photo: "/samples/room.svg",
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
    description: "Sample listing near Military College of Signals.",
    paid: true,
    photo: "/samples/court.svg",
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
    description: "Sample listing near Fatima Jinnah Women University.",
    paid: true,
    photo: "/samples/room.svg",
  },
];

export async function seed(db) {
  for (const campus of UNIVERSITIES) {
    await db.query(
      `insert into universities (id, name, city, lat, lng, active)
       values ($1, $2, $3, $4, $5, true)
       on conflict (id) do update set name = excluded.name, city = excluded.city, lat = excluded.lat, lng = excluded.lng, active = true`,
      [campus.id, campus.name, campus.city, campus.lat, campus.lng],
    );
  }

  const existing = await db.query(`select count(*)::int as count from listings where id like 'sample-%'`);
  if (Number(existing[0].count) > 0) return;

  for (const sample of SAMPLES) {
    const point = place(sample.universityId, sample.northKm, sample.eastKm);
    await db.query(
      `insert into listings (
        id, owner_id, title, address, lat, lng, rent_amount, description, facilities,
        vacancies, contact_phone, status, payment_status, paid_until
      ) values (
        $1, null, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'published', $11,
        case when $12 then now() + interval '30 days' else null end
      )`,
      [
        sample.id,
        sample.title,
        sample.address,
        point.lat,
        point.lng,
        sample.rent,
        sample.description,
        sample.facilities,
        sample.vacancies,
        sample.phone,
        sample.paid ? "paid" : "pending",
        sample.paid,
      ],
    );
    await db.query(
      `insert into listing_photos (id, listing_id, stored_name) values ($1, $2, $3)`,
      [`${sample.id}-photo`, sample.id, sample.photo],
    );
  }
}
