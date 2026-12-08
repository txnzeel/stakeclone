import { AccountSettings } from "@/components/account/settings";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <RequireAuth>
      <AccountSettings />
    </RequireAuth>
  );
}
