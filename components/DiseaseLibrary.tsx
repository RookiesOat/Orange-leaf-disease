"use client";

import { Leaf } from "lucide-react";
import TreatmentText from "@/components/TreatmentText";
import OpenHashTarget from "@/components/OpenHashTarget";
import { useI18n } from "@/components/providers/LanguageProvider";
import { categoryText, diseaseText } from "@/lib/i18n";
import type { DiseaseDTO } from "@/lib/types";
import { asCategory, categoryBadge, severityBadge } from "@/lib/ui";

export type LibraryDisease = Omit<DiseaseDTO, "updatedAt" | "category"> & { category: string };

export default function DiseaseLibrary({ diseases }: { diseases: LibraryDisease[] }) {
  const { t, lang } = useI18n();
  return (
    <ul className="flex flex-col gap-3 p-4">
      {diseases.map((d) => {
        const cat = asCategory(d.category);
        const text = diseaseText(d, lang);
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
                  <span className="block font-bold leading-snug text-leaf-900">{text.name}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${categoryBadge[cat]}`}>
                      {categoryText(lang, cat)}
                    </span>
                    {cat !== "HEALTHY" && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${severityBadge(d.severity)}`}>
                        {text.severity}
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-2xl text-zinc-400 transition-transform group-open:rotate-45">+</span>
              </summary>
              <div className="space-y-4 border-t border-leaf-100 bg-leaf-50/50 p-4">
                <p className="font-mono text-xs text-zinc-500">
                  {t("disease.class")}: {d.label}
                </p>
                <section>
                  <h3 className="mb-1 font-bold text-leaf-800">{t("disease.symptomsLong")}</h3>
                  <p className="leading-relaxed text-zinc-800">{text.symptoms}</p>
                </section>
                <section>
                  <h3 className="mb-1 font-bold text-citrus-700">
                    {t(cat === "HEALTHY" ? "disease.care" : "disease.treatment")}
                  </h3>
                  <div className="text-zinc-800">
                    <TreatmentText text={text.treatment} />
                  </div>
                </section>
              </div>
            </details>
          </li>
        );
      })}
      <OpenHashTarget />
      <li className="px-2 pt-2 text-center text-xs text-zinc-500">{t("diseases.disclaimer")}</li>
    </ul>
  );
}

export function LibraryMessage({ code }: { code: "db.unreachable" | "empty" }) {
  const { t, tErr } = useI18n();
  return code === "empty" ? (
    <p className="m-4 text-center text-zinc-500">{tErr("db.notReady")}</p>
  ) : (
    <p className="m-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 ring-1 ring-red-200">{t("err.db.unreachable")}</p>
  );
}
