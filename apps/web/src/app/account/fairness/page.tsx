import { SeedSettings } from "@/components/fairness/seeds";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Provably fair seeds" };

export default function AccountFairnessPage() {
  return (
    <RequireAuth>
      <SeedSettings />
    </RequireAuth>
  );
}
