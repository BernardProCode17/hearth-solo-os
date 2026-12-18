import { Redirect } from "expo-router";

/** Entry route: land on the Today tab (onboarding/auth gating arrives in [C3]). */
export default function Index() {
  return <Redirect href="/today" />;
}

