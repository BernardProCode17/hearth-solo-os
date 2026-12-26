import { Redirect } from "expo-router";

/**
 * Supplies tab slot (v1.12.0): a thin launcher route. When Supplies sits in a
 * bottom-menu slot, the tabs layout intercepts the tab press and opens the
 * full-screen `/supplies` section instead of rendering this screen. The redirect
 * keeps direct links to this route working.
 */
export default function SuppliesTabRoute() {
  return <Redirect href="/supplies" />;
}