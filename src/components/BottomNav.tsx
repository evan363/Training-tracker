"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Today" },
  { href: "/weight", label: "Weight" },
  { href: "/scans", label: "Scans" },
  { href: "/trends", label: "Trends" },
  { href: "/more", label: "More" },
];

export function BottomNav() {
  const path = usePathname();
  if (path.startsWith("/signin")) return null;
  return (
    <nav className="fixed bottom-0 inset-x-0 border-t border-border bg-bg/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto max-w-lg grid grid-cols-5">
        {TABS.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                className={`block py-3.5 text-center text-sm ${on ? "text-accent font-semibold" : "text-muted"}`}
              >
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
