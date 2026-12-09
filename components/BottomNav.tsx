"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, History, ScanLine } from "lucide-react";

const items = [
  { href: "/", label: "สแกน", icon: ScanLine },
  { href: "/history", label: "ประวัติ", icon: History },
  { href: "/diseases", label: "คลังความรู้", icon: BookOpen },
] as const;

export default function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="เมนูหลัก"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-leaf-200 bg-white/95 backdrop-blur"
    >
      <ul className="mx-auto grid h-[4.5rem] max-w-lg grid-cols-3">
        {items.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-full flex-col items-center justify-center gap-1 text-sm font-semibold transition-colors ${
                  active ? "text-leaf-700" : "text-zinc-500 active:text-leaf-600"
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full ${
                    active ? "bg-leaf-100" : ""
                  }`}
                >
                  <Icon className="h-6 w-6" strokeWidth={active ? 2.5 : 2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
