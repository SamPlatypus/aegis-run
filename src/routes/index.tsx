import { createFileRoute } from "@tanstack/react-router";
import { AegisGame } from "@/components/aegis-game";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <AegisGame />;
}
