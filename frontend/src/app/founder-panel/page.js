import { redirect } from "next/navigation";

export default function FounderPanelRedirect() {
  redirect("/dashboard?tab=startups");
}
