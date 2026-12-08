import { Achievements } from "@/components/account/achievements";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Achievements" };

export default function AchievementsPage() {
  return (
    <RequireAuth>
      <Achievements />
    </RequireAuth>
  );
}
