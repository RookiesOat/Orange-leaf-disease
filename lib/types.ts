// Shared client/server types (kept free of Prisma imports so client code can use them)

export type DiseaseCategory = "DISEASE" | "HEALTHY" | "UNKNOWN";
export type Role = "USER" | "ADMIN";

export type DiseaseDTO = {
  id: number;
  label: string;
  nameTh: string;
  nameEn: string;
  category: DiseaseCategory;
  categoryEn: string;
  severity: string;
  severityEn: string;
  symptoms: string;
  symptomsEn: string;
  treatment: string;
  treatmentEn: string;
  updatedAt: string;
};

export type DiseaseBrief = Pick<DiseaseDTO, "label" | "nameTh" | "nameEn" | "category" | "severity" | "severityEn">;

export type TopResult = { label: string; value: number };

export type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  farmName: string | null;
  role: Role;
};

export type ScanDTO = {
  id: string;
  diseaseLabel: string;
  confidence: number;
  topResults: TopResult[];
  note: string | null;
  createdAt: string;
  disease: DiseaseBrief;
  user?: Pick<SessionUser, "id" | "username" | "fullName" | "farmName"> | null;
};

export type ScanStats = {
  total: number;
  healthy: number;
  disease: number;
  unknown: number;
  byLabel: { label: string; count: number }[];
};

export type AdminUserDTO = SessionUser & { createdAt: string; scanCount: number };
