import { redirect } from "next/navigation";
import { getUserInfo } from "@/lib/auth";
import { fetchCandidates } from "./actions";
import CandidatesAdmin from "./CandidatesAdmin";

export const dynamic = "force-dynamic";

export default async function CandidatesAdminPage() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") {
    redirect("/dashboard");
  }

  const candidates = await fetchCandidates();

  return <CandidatesAdmin initialCandidates={candidates} />;
}