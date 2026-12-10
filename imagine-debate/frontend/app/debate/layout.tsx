import { PlayerAgeGate } from "@/components/PlayerAgeGate";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PlayerAgeGate>{children}</PlayerAgeGate>;
}
