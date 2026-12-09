import { renderAppIcon } from "@/lib/app-icon";

const SIZES = ["192", "512"] as const;

export function generateStaticParams() {
  return SIZES.map((size) => ({ size }));
}

export async function GET(_req: Request, ctx: RouteContext<"/icons/[size]">) {
  const { size } = await ctx.params;
  if (!(SIZES as readonly string[]).includes(size)) return new Response("Not found", { status: 404 });
  return renderAppIcon(Number(size));
}
