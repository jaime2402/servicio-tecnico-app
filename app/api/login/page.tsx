import { redirect } from "next/navigation";

export default function LegacyApiLoginRedirect() {
  redirect("/login");
}
