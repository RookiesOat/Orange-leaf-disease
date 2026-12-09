import "server-only";
import { userSelect } from "@/lib/auth";
import type { Prisma } from "@/lib/generated/prisma/client";

export const adminUserSelect = { ...userSelect, createdAt: true, _count: { select: { scans: true } } } as const;

type Row = Prisma.UserGetPayload<{ select: typeof adminUserSelect }>;
export const toAdminUser = ({ _count, ...u }: Row) => ({ ...u, scanCount: _count.scans });
