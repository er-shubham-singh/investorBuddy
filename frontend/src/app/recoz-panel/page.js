import { redirect } from "next/navigation";

export default function LegacyPanelRedirect() {
  redirect("/startups");
}
