import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import LocalizedHeader from "@/components/LocalizedHeader";
import DiseaseLibrary, { LibraryMessage } from "@/components/DiseaseLibrary";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "คลังความรู้โรคส้ม / Disease Library" };

export default function DiseasesPage() {
  return (
    <>
      <LocalizedHeader title="diseases.title" subtitle="diseases.subtitle" />
      <Suspense fallback={<ListSkeleton />}>
        <DiseaseList />
      </Suspense>
    </>
  );
}

async function DiseaseList() {
  await connection();
  let diseases;
  try {
    diseases = await prisma.disease.findMany({
      where: { category: { not: "UNKNOWN" } },
      orderBy: [{ category: "asc" }, { id: "asc" }],
      omit: { updatedAt: true },
    });
  } catch (err) {
    console.error(err);
    return <LibraryMessage code="db.unreachable" />;
  }
  if (diseases.length === 0) return <LibraryMessage code="empty" />;
  return <DiseaseLibrary diseases={diseases} />;
}

function ListSkeleton() {
  return (
    <ul className="flex flex-col gap-3 p-4" aria-busy="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <li key={i} className="h-[76px] animate-pulse rounded-2xl bg-white ring-1 ring-leaf-100" />
      ))}
    </ul>
  );
}
