import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Leaf } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import TreatmentText from "@/components/TreatmentText";
import OpenHashTarget from "@/components/OpenHashTarget";
import { prisma } from "@/lib/prisma";
import { asCategory, categoryBadge, categoryLabel, severityBadge } from "@/lib/ui";

export const metadata: Metadata = { title: "คลังความรู้โรคส้ม" };

export default function DiseasesPage() {
  return (
    <>
      <PageHeader title="คลังความรู้โรคส้ม" subtitle="วิธีสังเกตอาการ การป้องกัน และการรักษา" />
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
    });
  } catch (err) {
    console.error(err);
    return (
      <p className="m-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">
        ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาลองใหม่ภายหลัง
      </p>
    );
  }

  if (diseases.length === 0) {
    return <p className="m-4 text-center text-zinc-500">ยังไม่มีข้อมูล (ยังไม่ได้รัน seed)</p>;
  }

  return (
    <ul className="flex flex-col gap-3 p-4">
      {diseases.map((d) => {
        const cat = asCategory(d.category);
        return (
          <li key={d.id} id={d.label} className="scroll-mt-4">
            <details className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-leaf-100 open:shadow-md">
              <summary className="flex cursor-pointer list-none items-center gap-3 p-4 [&::-webkit-details-marker]:hidden">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    cat === "HEALTHY" ? "bg-leaf-100 text-leaf-700" : "bg-citrus-100 text-citrus-700"
                  }`}
                >
                  <Leaf className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-snug text-leaf-900">{d.nameTh}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[cat]}`}>
                      {categoryLabel[cat]}
                    </span>
                    {cat !== "HEALTHY" && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${severityBadge(d.severity)}`}>
                        {d.severity}
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-2xl text-zinc-400 transition-transform group-open:rotate-45">+</span>
              </summary>
              <div className="space-y-4 border-t border-leaf-100 bg-leaf-50/50 p-4">
                <p className="font-mono text-xs text-zinc-500">class: {d.label}</p>
                <section>
                  <h3 className="mb-1 font-bold text-leaf-800">ลักษณะอาการ / วิธีสังเกต</h3>
                  <p className="leading-relaxed text-zinc-800">{d.symptoms}</p>
                </section>
                <section>
                  <h3 className="mb-1 font-bold text-citrus-700">
                    {cat === "HEALTHY" ? "คำแนะนำการดูแล" : "วิธีป้องกันและรักษา"}
                  </h3>
                  <div className="text-zinc-800">
                    <TreatmentText text={d.treatment} />
                  </div>
                </section>
              </div>
            </details>
          </li>
        );
      })}
      <OpenHashTarget />
      <li className="px-2 pt-2 text-center text-xs text-zinc-500">
        ข้อมูลนี้เป็นคำแนะนำเบื้องต้น ควรใช้สารเคมีตามอัตราที่ระบุบนฉลาก และปรึกษาเจ้าหน้าที่ส่งเสริมการเกษตรในพื้นที่
      </li>
    </ul>
  );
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
