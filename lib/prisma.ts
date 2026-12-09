import { PrismaClient } from "@/lib/generated/prisma/client";
import { createPgAdapter } from "@/lib/db-adapter";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter: createPgAdapter() });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
