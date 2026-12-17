import type { Metadata } from "next";
import { TalentPage } from "./talent-page";

export const metadata: Metadata = { title: "Talent analytics · PLATO" };

export default function Page() {
  return <TalentPage />;
}
