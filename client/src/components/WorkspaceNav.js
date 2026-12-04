import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ClipboardIcon, InboxIcon, StarIcon, MailIcon, WrenchIcon, ChartIcon, ShieldIcon, EditIcon } from "./ui/Icons";

const destinations = [
  ["Overview", "/dashboard", ClipboardIcon],
  ["Inbox", "/dashboard/inbox", InboxIcon],
  ["Reviews", "/dashboard/reviews", StarIcon],
  ["Review requests", "/dashboard/review-requests", MailIcon],
  ["Services", "/dashboard/services", WrenchIcon],
  ["Analytics", "/dashboard/analytics", ChartIcon],
  ["Team", "/dashboard/team", ShieldIcon],
  ["Settings", "/dashboard/settings", EditIcon],
];

export default function WorkspaceNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = destinations.find(([, href]) => href === pathname)?.[0];
  return (
    <nav aria-label="Workspace" className="workspace-menu">
      <button type="button" className="workspace-toggle" aria-expanded={open} aria-controls="workspace-links" onClick={() => setOpen(!open)}>
        <strong>{current || "Workspace"}</strong><span>{open ? "Close menu" : "Workspace menu"} <span aria-hidden="true">{open ? "−" : "+"}</span></span>
      </button>
      <div id="workspace-links" data-open={open} className="workspace-links">
        {destinations.map(([label, href, Icon]) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={pathname === href ? "page" : undefined}
            className="workspace-link">
            <Icon />{label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
