import { redirect } from "next/navigation";
import { getUserInfo } from "@/lib/auth";
import { getLocations } from "./actions";
import LocationsAdmin from "./LocationsAdmin";

export const dynamic = "force-dynamic";

export default async function LocationsPage() {
  const user = await getUserInfo();
  if (!user || user.role !== "admin") redirect("/dashboard");
  return <LocationsAdmin initial={await getLocations()} />;
}
