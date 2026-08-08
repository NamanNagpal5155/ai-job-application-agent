import { Suspense } from "react";
import SignUpPage from "./page.client";

export default function SignUp() {
  return (
    <Suspense>
      <SignUpPage />
    </Suspense>
  );
}
