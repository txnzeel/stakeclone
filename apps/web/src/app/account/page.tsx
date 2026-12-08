import { AccountDashboard } from "@/components/account/dashboard";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Dashboard" };

export default function AccountPage() {
  return (
    <RequireAuth>
      <AccountDashboard />
    </RequireAuth>
  );
}
