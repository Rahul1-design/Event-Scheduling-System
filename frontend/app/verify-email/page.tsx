import { Suspense } from "react";
import { LoadingState } from "@/components/LoadingState";
import { VerifyEmailForm } from "./VerifyEmailForm";

// useSearchParams() needs a Suspense boundary in this version of Next.js.
export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <VerifyEmailForm />
    </Suspense>
  );
}
