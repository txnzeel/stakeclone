import { RequireAuth } from "@/components/require-auth";
import { WalletView } from "@/components/wallet/wallet-view";

export const metadata = { title: "Wallet" };

export default function WalletPage() {
  return (
    <RequireAuth>
      <WalletView />
    </RequireAuth>
  );
}
