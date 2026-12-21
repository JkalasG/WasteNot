"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

export type Tab = { href: string; label: string; icon: IconName; also?: string[] };

/** The bottom bar of the app. The current section is the one whose path the page is under. */
export function TabBar({ tabs, label }: { tabs: Tab[]; label: string }) {
  const pathname = usePathname();
  const isCurrent = ({ href, also = [] }: Tab) =>
    [href, ...also].some((path) => (path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`)));

  return (
    <nav aria-label={label} className="tabbar">
      {tabs.map((tab) => (
        <Link key={tab.href} href={tab.href} aria-current={isCurrent(tab) ? "page" : undefined} className="tab">
          <Icon name={tab.icon} />
          <span className="tab-label">{tab.label}</span>
        </Link>
      ))}
    </nav>
  );
}
