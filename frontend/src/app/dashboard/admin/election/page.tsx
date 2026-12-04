import { redirect } from "next/navigation";
import { getUserInfo } from "@/lib/auth";
import { fetchElections, fetchAllCandidates } from "./actions";
import ElectionAdmin from "./ElectionAdmin";

export const dynamic = "force-dynamic";

export default async function ElectionAdminPage() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    redirect("/dashboard");
  }

  const [elections, candidates] = await Promise.all([
    fetchElections(),
    fetchAllCandidates(),
  ]);

  return <ElectionAdmin initialElections={elections} initialCandidates={candidates} />;
}