import type { Metadata } from "next";
import { PosConsole } from "./pos-console";

export const metadata: Metadata = {
  title: "Edge-AI ANPR Gatekeeper | SI-TANGGAP",
};

export default function PosPage() {
  return <PosConsole />;
}
