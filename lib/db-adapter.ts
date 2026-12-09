import { PrismaPg } from "@prisma/adapter-pg";

/**
 * The `pg` driver ignores Prisma's `?schema=` URL parameter, so read it here
 * and pass it to the adapter explicitly. Defaults to "public".
 */
export function createPgAdapter(databaseUrl = process.env.DATABASE_URL) {
  if (!databaseUrl) throw new Error("DATABASE_URL is not set");
  const url = new URL(databaseUrl);
  const schema = url.searchParams.get("schema") ?? undefined;
  url.searchParams.delete("schema");
  return new PrismaPg({ connectionString: url.toString() }, schema ? { schema } : undefined);
}
