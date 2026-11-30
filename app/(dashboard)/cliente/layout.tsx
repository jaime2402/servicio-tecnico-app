import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getRoleHome } from "@/lib/role-home";

export default async function ClienteSectionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session) {
    redirect("/login");
  }

  if (role !== "CLIENTE") {
    redirect(getRoleHome(role));
  }

  return <>{children}</>;
}
