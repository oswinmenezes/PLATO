import type { Metadata } from "next";
import { DirectoryPage } from "@/app/(student)/student/people/directory-page";

export const metadata: Metadata = { title: "Discover people · PLATO" };

export default function PeoplePage() {
  return <DirectoryPage staff />;
}
