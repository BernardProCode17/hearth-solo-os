import { Redirect } from "expo-router";

/**
 * The center + tab opens /quick-create through the custom tabBarButton.
 * This route only exists so the 5-tab contract resolves; deep links land on the sheet.
 */
export default function CreateTab() {
  return <Redirect href="/quick-create" />;
}
