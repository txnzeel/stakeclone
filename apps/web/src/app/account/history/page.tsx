import { GameHistory } from "@/components/history/game-history";
import { RequireAuth } from "@/components/require-auth";

export const metadata = { title: "Game history" };

export default function HistoryPage() {
  return (
    <RequireAuth>
      <GameHistory />
    </RequireAuth>
  );
}
