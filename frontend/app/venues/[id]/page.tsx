import { Suspense } from "react";
import { LoadingState } from "@/components/LoadingState";
import { VenueDetail } from "./VenueDetail";

export default function VenuePage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <VenueDetail />
    </Suspense>
  );
}
