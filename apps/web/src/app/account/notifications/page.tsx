import { Notifications } from "@/components/account/notifications";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <Notifications />
    </RequireAuth>
  );
}
