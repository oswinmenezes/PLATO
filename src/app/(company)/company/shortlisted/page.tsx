import type { Metadata } from "next";
import { TalentPage } from "../talent-page";

export const metadata: Metadata = { title: "Shortlisted candidates · PLATO" };

export default function Page() {
  return <TalentPage shortlist />;
}
