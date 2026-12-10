import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSessionFromRequest } from "@/lib/auth";

export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const all = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");
  const req = new Request("http://local/app", { headers: { Cookie: all } });
  const session = await getSessionFromRequest(req);
  if (!session) redirect("/login");
  if (session.role !== "PESERTA") redirect("/admin");
  return <div className="flex-1 flex flex-col">{children}</div>;
}
