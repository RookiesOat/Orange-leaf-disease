"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, History, ScanLine, ShieldCheck } from "lucide-react";
import { useI18n } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import type { MessageKey } from "@/lib/i18n";

const baseItems: { href: string; label: MessageKey; icon: typeof ScanLine }[] = [
  { href: "/", label: "nav.scan", icon: ScanLine },
  { href: "/history", label: "nav.history", icon: History },
  { href: "/diseases", label: "nav.diseases", icon: BookOpen },
];
const adminItem = { href: "/admin", label: "nav.admin" as MessageKey, icon: ShieldCheck };

export default function BottomNav() {
  const pathname = usePathname();
  const { t } = useI18n();
  const { user } = useAuth();
  const items = user?.role === "ADMIN" ? [...baseItems, adminItem] : baseItems;

  return (
    <nav
      aria-label={t("nav.menu")}
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-leaf-200 bg-white/95 backdrop-blur"
    >
      <ul className={`mx-auto grid h-[4.5rem] max-w-lg ${items.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors sm:text-sm ${
                  active ? "text-leaf-700" : "text-zinc-500 active:text-leaf-600"
                }`}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-leaf-100" : ""}`}>
                  <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} />
                </span>
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
