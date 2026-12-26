import { Redirect } from "expo-router";

/**
 * Vehicles tab slot (v1.12.0): a thin launcher route. When Vehicles sits in a
 * bottom-menu slot, the tabs layout intercepts the tab press and opens the
 * full-screen `/vehicles` section instead of rendering this screen. The redirect
 * keeps direct links to this route working.
 */
export default function VehiclesTabRoute() {
  return <Redirect href="/vehicles" />;
}