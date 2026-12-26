import { Redirect } from "expo-router";

/**
 * Work tab slot (v1.12.0): a thin launcher route. When Work sits in a
 * bottom-menu slot, the tabs layout intercepts the tab press and opens the
 * full-screen `/work` section instead of rendering this screen. The redirect
 * keeps direct links to this route working.
 */
export default function WorkTabRoute() {
  return <Redirect href="/work" />;
}