import { ResponsibleGaming } from "@/components/account/responsible-gaming";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Responsible gaming" };

export default function RgPage() {
  return (
    <RequireAuth>
      <ResponsibleGaming />
    </RequireAuth>
  );
}
