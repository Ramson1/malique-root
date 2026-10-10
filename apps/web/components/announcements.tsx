"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Megaphone,
  Flame,
  Tag,
  TrendingDown,
  Newspaper,
  Info,
  Pin,
  ArrowRight,
  Users,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { WHATSAPP_GROUP_URL } from "@/lib/whatsapp";

interface Announcement {
  id: string;
  title: string;
  body: string;
  type: string;
  pinned: boolean;
  linkLabel?: string;
  linkUrl?: string;
  startsAt?: string;
  endsAt?: string;
  publishedAt?: string;
  createdAt: string;
}

const TYPE_META: Record<
  string,
  { label: string; icon: typeof Info; chip: string; ring: string }
> = {
  general: { label: "Update", icon: Info, chip: "bg-navy-900/5 text-navy-700", ring: "text-navy-700" },
  stock: { label: "Stock Alert", icon: Flame, chip: "bg-red-50 text-red-700", ring: "text-red-600" },
  promo: { label: "Promo", icon: Tag, chip: "bg-amber-50 text-amber-700", ring: "text-amber-600" },
  price: { label: "Price News", icon: TrendingDown, chip: "bg-blue-50 text-blue-700", ring: "text-blue-600" },
  news: { label: "News", icon: Newspaper, chip: "bg-emerald-50 text-emerald-700", ring: "text-emerald-600" },
};

function metaFor(type: string) {
  return TYPE_META[type] ?? TYPE_META.general;
}

function formatWhen(iso?: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function Announcements() {
  const [items, setItems] = useState<Announcement[] | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .get<{ announcements: Announcement[] }>("/announcements/active")
      .then((data) => {
        if (alive) setItems(data.announcements ?? []);
      })
      .catch(() => {
        if (alive) setItems([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section id="updates" className="section-padding bg-white">
      <div className="container-custom">
        {/* Section header */}
        <div data-reveal className="mx-auto mb-12 max-w-2xl text-center">
          <span className="mb-4 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-700">
            Latest Updates
          </span>
          <h2 className="mb-4 text-3xl font-bold text-navy-900 md:text-4xl">
            Announcements &amp; Price News
          </h2>
          <p className="text-lg text-slate-600">
            Stock availability, promo prices and the latest news from Malique —
            straight from our team.
          </p>
        </div>

        {/* Join-the-group CTA — always present */}
        <div
          data-reveal
          className="mx-auto mb-12 flex max-w-4xl flex-col items-center justify-between gap-5 rounded-2xl bg-gradient-to-r from-[#128C7E] to-[#25D366] p-6 text-white shadow-lg shadow-green-600/20 sm:flex-row sm:p-7"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <Users className="h-7 w-7" />
            </div>
            <div>
              <p className="text-lg font-bold leading-tight">
                Join our WhatsApp group
              </p>
              <p className="text-sm text-white/85">
                Stay first on gas prices, promos and availability — no spam.
              </p>
            </div>
          </div>
          <a
            href={WHATSAPP_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-[#128C7E] shadow-md transition-transform hover:scale-105 active:scale-95"
          >
            <svg viewBox="0 0 32 32" fill="currentColor" className="h-5 w-5" aria-hidden="true">
              <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.26.6 4.47 1.74 6.42L3.2 28.8l6.56-1.72a12.74 12.74 0 0 0 6.24 1.62h.01c7.06 0 12.8-5.74 12.8-12.8s-5.75-12.7-12.81-12.7zm5.83 15.41c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.51-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55l-.61-.01c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.1 1.31 3.31c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.77.24 1.47.21 2.02.13.62-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
            </svg>
            Join the group
          </a>
        </div>

        {/* Feed */}
        {items === null ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-slate-50" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Megaphone className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-navy-900">No announcements right now</p>
            <p className="text-xs text-slate-500">
              Join our WhatsApp group above and we&apos;ll let you know the moment
              there&apos;s an update.
            </p>
          </div>
        ) : (
          <div data-reveal-group className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((a) => {
              const m = metaFor(a.type);
              const Icon = m.icon;
              const isInternal = !!a.linkUrl && a.linkUrl.startsWith("/");
              return (
                <article
                  key={a.id}
                  className="relative flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow duration-300 hover:shadow-lg"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${m.chip}`}
                    >
                      <Icon className={`h-3.5 w-3.5 ${m.ring}`} />
                      {m.label}
                    </span>
                    {a.pinned && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                        <Pin className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        Pinned
                      </span>
                    )}
                  </div>
                  <h3 className="mb-2 text-lg font-bold text-navy-900">{a.title}</h3>
                  <p className="mb-4 whitespace-pre-line text-sm leading-relaxed text-slate-600">
                    {a.body}
                  </p>
                  <div className="mt-auto flex items-center justify-between">
                    <time className="text-xs text-slate-400">
                      {formatWhen(a.publishedAt || a.createdAt)}
                    </time>
                    {a.linkUrl &&
                      a.linkUrl !== "" &&
                      (isInternal ? (
                        <Link
                          href={a.linkUrl}
                          className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 hover:text-amber-700"
                        >
                          {a.linkLabel || "View"} <ArrowRight className="h-4 w-4" />
                        </Link>
                      ) : (
                        <a
                          href={a.linkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sm font-semibold text-amber-600 hover:text-amber-700"
                        >
                          {a.linkLabel || "View"} <ArrowRight className="h-4 w-4" />
                        </a>
                      ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
