"use client";

import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import type { EventItem, StaffBooking } from "./types";

export type EventBooking = StaffBooking & {
  eventId: string;
  eventTitle: string;
};

type Result = {
  bookings: EventBooking[] | null;
  loading: boolean;
};

/** Fetches booking lists for the given visible events and flattens them with event labels. */
export function useEventBookings(events: EventItem[]): Result {
  const { request } = useAuth();
  const [bookings, setBookings] = useState<EventBooking[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (events.length === 0) {
      setBookings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all(
      events.map((event) =>
        request<{ bookings: StaffBooking[] }>(`/events/${event.id}/bookings`)
          .then((result) => result.bookings.map((booking) => ({ ...booking, eventId: event.id, eventTitle: event.title })))
          .catch(() => [] as EventBooking[]),
      ),
    )
      .then((groups) => {
        if (active) {
          setBookings(groups.flat());
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setBookings([]);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [events, request]);

  return { bookings, loading };
}
