export type PendingRequest = {
  id: string;
  title: string;
  startsAt: string | null;
  organizer: { name: string };
  venue: { name: string } | null;
};

export type UpcomingEvent = {
  id: string;
  title: string;
  startsAt: string | null;
  venue: { name: string } | null;
};

export type DashboardData =
  | {
      role: "ADMIN";
      stats: { users: number; activeUsers: number; venues: number; upcomingEvents: number };
    }
  | {
      role: "VENUE_MANAGER";
      stats: { venues: number; pendingApprovals: number; upcomingEvents: number; ticketsCheckedIn: number };
      pendingRequests: PendingRequest[];
    }
  | {
      role: "EVENT_ORGANIZER";
      stats: {
        drafts: number;
        pendingApproval: number;
        scheduled: number;
        rejected: number;
        confirmedSeats: number;
        bookingsToProcess: number;
        revenue: string;
      };
      upcoming: UpcomingEvent[];
    }
  | {
      role: "ATTENDEE";
      stats: { upcomingBookings: number; validTickets: number; paymentsDue: number };
      nextBooking: {
        id: string;
        status: string;
        event: { id: string; title: string; startsAt: string | null; venue: { name: string; city: string } | null };
      } | null;
    };
