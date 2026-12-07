import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ClipboardIcon, InboxIcon, StarIcon, MailIcon, WrenchIcon, ChartIcon, ShieldIcon, EditIcon } from "./ui/Icons";
import NotificationBell from "./NotificationBell";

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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="workspace-toggle !w-auto flex-1 order-1"
          aria-expanded={open}
          aria-controls="workspace-links"
          onClick={() => setOpen(!open)}
        >
          <strong>{current || "Workspace"}</strong>
          <span>
            {open ? "Close menu" : "Workspace menu"} <span aria-hidden="true">{open ? "−" : "+"}</span>
          </span>
        </button>

        <div className="order-2 min-[1021px]:order-3 py-1.5">
          <NotificationBell darkBar />
        </div>

        <div
          id="workspace-links"
          data-open={open}
          className="workspace-links order-3 min-[1021px]:order-1 w-full min-[1021px]:w-auto min-[1021px]:flex-1 !mx-0 !px-0"
        >
          {destinations.map(([label, href, Icon]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              aria-current={pathname === href ? "page" : undefined}
              className="workspace-link"
            >
              <Icon />{label}
            </Link>
          ))}
        </div>
      </div>
    </nav>
  );
}
