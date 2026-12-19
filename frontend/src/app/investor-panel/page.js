import { redirect } from "next/navigation";

export default function InvestorPanelRedirect() {
  redirect("/dashboard?tab=investments");
}
