import { redirect } from "next/navigation";

export default function CofounderPanelRedirect() {
  redirect("/dashboard?tab=cofounder");
}
