import { Suspense } from "react";
import SignInPage from "./page.client";

export default function SignIn() {
  return (
    <Suspense>
      <SignInPage />
    </Suspense>
  );
}
