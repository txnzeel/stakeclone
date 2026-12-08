import { RequireAuth } from "@/components/require-auth";
import { MyBets } from "@/components/sports/my-bets";

export const metadata = { title: "My bets" };

export default function MyBetsPage() {
  return (
    <RequireAuth>
      <MyBets />
    </RequireAuth>
  );
}
