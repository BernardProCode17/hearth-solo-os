import { Redirect } from "expo-router";

/**
 * Contacts tab slot (v1.12.0): a thin launcher route. When Contacts sits in a
 * bottom-menu slot, the tabs layout intercepts the tab press and opens the
 * full-screen `/contacts` section instead of rendering this screen. The redirect
 * keeps direct links to this route working.
 */
export default function ContactsTabRoute() {
  return <Redirect href="/contacts" />;
}