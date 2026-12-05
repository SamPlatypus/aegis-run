// Static entry for GitHub Pages: renders the game directly, no server needed.
import { createRoot } from "react-dom/client";
import { AegisGame } from "@/components/aegis-game";
import "../src/styles.css";

createRoot(document.getElementById("root")!).render(
  <AegisGame />,
);
