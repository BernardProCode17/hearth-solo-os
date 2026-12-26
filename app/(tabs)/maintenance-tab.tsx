import { Redirect } from "expo-router";

/**
 * Maintenance tab slot (v1.12.0): a thin launcher route. When Maintenance sits in a
 * bottom-menu slot, the tabs layout intercepts the tab press and opens the
 * full-screen `/maintenance` section instead of rendering this screen. The redirect
 * keeps direct links to this route working.
 */
export default function MaintenanceTabRoute() {
  return <Redirect href="/maintenance" />;
}