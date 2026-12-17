import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

const demoUsers = [
  { name: "System Admin", email: "admin@events.local", role: Role.ADMIN },
  { name: "Venue Manager", email: "manager@events.local", role: Role.VENUE_MANAGER },
  { name: "Demo Organizer", email: "organizer@events.local", role: Role.EVENT_ORGANIZER },
  { name: "Demo Attendee", email: "attendee@events.local", role: Role.ATTENDEE },
];

const demoVenues = [
  { name: "Grand Hall", address: "Durbar Marg", city: "Kathmandu", capacity: 500, description: "Large hall for conferences and concerts." },
  { name: "Studio Room", address: "Jawalakhel", city: "Lalitpur", capacity: 60, description: "Small room for workshops and meetups." },
  { name: "Garden Pavilion", address: "Lakeside", city: "Pokhara", capacity: 200, description: "Open pavilion near the lake." },
];

/** Publishes 09:00-21:00 windows for the next 7 days. */
function nextWeekWindows(): Array<{ startsAt: Date; endsAt: Date }> {
  return Array.from({ length: 7 }, (_, offset) => {
    const startsAt = new Date();
    startsAt.setDate(startsAt.getDate() + offset + 1);
    startsAt.setHours(9, 0, 0, 0);
    const endsAt = new Date(startsAt);
    endsAt.setHours(21, 0, 0, 0);
    return { startsAt, endsAt };
  });
}

async function main(): Promise<void> {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("SEED_PASSWORD must be at least 8 characters");
  }
  const passwordHash = await bcrypt.hash(password, 10);

  const users = new Map<string, string>();
  for (const demo of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: { name: demo.name, passwordHash, role: demo.role, isActive: true, emailVerifiedAt: new Date() },
      create: { ...demo, passwordHash, emailVerifiedAt: new Date() },
    });
    users.set(demo.email, user.id);
  }

  const managerId = users.get("manager@events.local");
  if (!managerId) throw new Error("Manager was not created");

  for (const venue of demoVenues) {
    const existing = await prisma.venue.findFirst({ where: { name: venue.name, managerId } });
    if (existing) continue;
    await prisma.venue.create({
      data: { ...venue, managerId, availability: { create: nextWeekWindows() } },
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
