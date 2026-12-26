import { Redirect } from "expo-router";

/**
 * Notes tab slot (v1.12.0): a thin launcher route. When Notes sits in a
 * bottom-menu slot, the tabs layout intercepts the tab press and opens the
 * full-screen `/notes` section instead of rendering this screen. The redirect
 * keeps direct links to this route working.
 */
export default function NotesTabRoute() {
  return <Redirect href="/notes" />;
}