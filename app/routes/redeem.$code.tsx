import { redirect } from "react-router";
import type { Route } from "./+types/redeem.$code";

// Old links to the claim page. Kept so already-shared links keep working.
export function loader({ params }: Route.LoaderArgs) {
  return redirect(`/claim/${encodeURIComponent(params.code)}`, 301);
}
