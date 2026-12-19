import { redirect } from "next/navigation";

export default function RecozPanelRedirect() {
  redirect("/dashboard?tab=recoz");
}
