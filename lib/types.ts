// Shared client/server types (kept free of Prisma imports so client code can use them)

export type DiseaseCategory = "DISEASE" | "HEALTHY" | "UNKNOWN";

export type DiseaseDTO = {
  id: number;
  label: string;
  nameTh: string;
  category: DiseaseCategory;
  severity: string;
  symptoms: string;
  treatment: string;
  updatedAt: string;
};

export type TopResult = { label: string; value: number };

export type ScanDTO = {
  id: string;
  diseaseLabel: string;
  confidence: number;
  topResults: TopResult[];
  note: string | null;
  createdAt: string;
  disease: Pick<DiseaseDTO, "label" | "nameTh" | "category" | "severity">;
};
