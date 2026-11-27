import { Suspense } from "react";
import { LoadingState } from "@/components/LoadingState";
import { EventDetail } from "./EventDetail";

export default function EventPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <EventDetail />
    </Suspense>
  );
}
