export type RoleName = "ADMIN" | "VENUE_MANAGER" | "EVENT_ORGANIZER" | "ATTENDEE";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  phone: string | null;
  isActive: boolean;
};

export type AuthSession = {
  user: AuthUser;
  accessToken: string;
};

export type RegisterResult = {
  status: "VERIFICATION_REQUIRED";
  email: string;
  /** False when the email could not be sent. The user can ask for another code. */
  emailSent: boolean;
};

export type Availability = { id: string; startsAt: string; endsAt: string };
export type BusyBlock = { startsAt: string; endsAt: string };
export type ScheduleMode = "SINGLE" | "MULTI_DAY" | "DAILY";

export type VenueSpecialHours = {
  id: string;
  startsAt: string;
  endsAt: string;
  note?: string | null;
};

export type VenueClosure = {
  id: string;
  startsAt: string;
  endsAt: string;
  reason?: string | null;
};

export type VenueScheduleData = {
  availability: Availability[];
  busy: BusyBlock[];
  specialHours?: VenueSpecialHours[];
  closures?: VenueClosure[];
};

export type EventScheduleEntry = {
  id?: string;
  startsAt: string;
  endsAt: string;
  position?: number;
};

export type Venue = {
  id: string;
  managerId: string;
  name: string;
  address: string;
  city: string;
  capacity: number;
  description: string | null;
  isActive: boolean;
  manager?: { id: string; name: string };
  availability?: Availability[];
  specialHours?: VenueSpecialHours[];
  closures?: VenueClosure[];
};

export type EventStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "SCHEDULED"
  | "REJECTED"
  | "CANCELLED"
  | "COMPLETED"
  | "NOT_HELD";

export type EventPhase =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "CANCELLED"
  | "UPCOMING"
  | "IN_PROGRESS"
  | "AWAITING_OUTCOME"
  | "COMPLETED"
  | "NOT_HELD";

export type EventItem = {
  id: string;
  title: string;
  description: string | null;
  expectedAttendees: number;
  durationMinutes: number;
  scheduleMode: ScheduleMode;
  ticketPrice: string;
  vipTicketPrice: string | null;
  windowStart: string | null;
  windowEnd: string | null;
  venueId: string | null;
  startsAt: string | null;
  endsAt: string | null;
  status: EventStatus;
  rejectionReason: string | null;
  finalizedAt: string | null;
  outcomeNotes: string | null;
  phase: EventPhase;
  outcomePending: boolean;
  canFinalize: boolean;
  venue: { id: string; name: string; city: string; capacity: number; managerId: string } | null;
  organizer: { id: string; name: string };
  schedules: EventScheduleEntry[];
  seatsTaken: number;
  seatsAvailable: number | null;
};

export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";
export type PaymentProvider = "SIMULATED" | "ESEWA" | "KHALTI" | "CONNECTIPS";
export type BookingStatus = "PENDING" | "CONFIRMED" | "WAITLISTED" | "CANCELLED";
export type TicketStatus = "VALID" | "USED" | "CANCELLED";
export type TicketTier = "REGULAR" | "VIP";

export type Payment = {
  id: string;
  amount: string;
  status: PaymentStatus;
  provider: PaymentProvider;
  payeeId: string;
  reference: string | null;
  paidAt: string | null;
};

export type TicketLite = { id: string; code: string; status: TicketStatus; usedAt: string | null };

export type Booking = {
  id: string;
  eventId: string;
  seats: number;
  tier: TicketTier;
  status: BookingStatus;
  totalAmount: string;
  createdAt: string;
  event: {
    id: string;
    title: string;
    status: EventStatus;
    startsAt: string | null;
    endsAt: string | null;
    venue: { id: string; name: string; city: string } | null;
  };
  payment: Payment | null;
  tickets: TicketLite[];
};

export type StaffBooking = {
  id: string;
  seats: number;
  tier: TicketTier;
  status: BookingStatus;
  totalAmount: string;
  createdAt: string;
  attendee: { id: string; name: string; email: string };
  payment: Payment | null;
};

export type Ticket = TicketLite & {
  event: {
    id: string;
    title: string;
    startsAt: string | null;
    endsAt: string | null;
    status: EventStatus;
    venue: { name: string; city: string } | null;
  };
  booking: { id: string; tier: TicketTier; seats: number };
};

export type VerifyResult = {
  result: "CHECKED_IN" | "VALID" | "ALREADY_USED" | "CANCELLED" | "INVALID";
  ticket?: {
    ticketId: string;
    eventTitle: string;
    venueName: string | null;
    startsAt: string | null;
    attendeeName: string;
    tier: TicketTier;
    usedAt: string | null;
  };
};

export type ManagedUser = AuthUser & { createdAt: string };

export type AutoScheduleAssignment = {
  eventId: string;
  venueId: string;
  venueName: string;
  startsAt: string;
  endsAt: string;
};
