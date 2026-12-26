import type { Metadata } from "next";
import { PublicPortal } from "./public-portal";

export const metadata: Metadata = {
  title: "Public Risk Portal | SI-TANGGAP",
};

export default function PublicPortalPage() {
  return <PublicPortal />;
}
