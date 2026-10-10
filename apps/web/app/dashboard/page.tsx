"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Package,
  Truck,
  User,
  LogOut,
  Clock,
  MapPin,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api/client";
import { formatNaira, formatDate, timeAgo } from "@malique/shared-utils";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_COLORS,
  type OrderStatus,
} from "@malique/shared-types";

interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  order_count: number;
  total_spent: number;
  loyalty_points: number;
}

export default function DashboardPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const { user: authUser, logout } = useAuth();

  useEffect(() => {
    async function loadProfile() {
      if (!authUser) {
        router.push("/login?redirect=/dashboard");
        return;
      }

      try {
        const profile = await api.get<UserProfile>('/customers/profile');
        setUser(profile);
      } catch {
        // Fallback to auth user data
        setUser({
          fullName: authUser.fullName || "Customer",
          email: authUser.email || "",
          phone: authUser.phone || "",
          order_count: 0,
          total_spent: 0,
          loyalty_points: 0,
        });
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [authUser, router]);

  async function handleLogout() {
    await logout();
    router.push("/");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const navItems = [
    { icon: Package, label: "My Orders", href: "/dashboard/orders", desc: "View order history" },
    { icon: Truck, label: "Track Delivery", href: "/dashboard/deliveries", desc: "Active deliveries" },
    { icon: MapPin, label: "Addresses", href: "/dashboard/addresses", desc: "Manage delivery addresses" },
    { icon: User, label: "Profile", href: "/dashboard/profile", desc: "Account settings" },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="Malique Oil and Gas logo" className="w-8 h-8 rounded-full" />
            <span className="text-base font-bold text-navy-900">Malique</span>
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-red-600 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Welcome Card */}
        <div className="rounded-2xl gradient-navy p-6 md:p-8 text-white mb-8 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-48 h-48 bg-amber-500 rounded-full blur-3xl" />
          </div>
          <div className="relative">
            <h1 className="text-2xl font-bold mb-1">
              Welcome back, {user?.fullName?.split(" ")[0]}
            </h1>
            <p className="text-slate-400 text-sm mb-6">
              Here&apos;s your account overview
            </p>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white/10 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold">{user?.order_count || 0}</div>
                <div className="text-xs text-slate-400">Orders</div>
              </div>
              <div className="bg-white/10 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold">
                  {user?.total_spent ? formatNaira(user.total_spent) : "₦0"}
                </div>
                <div className="text-xs text-slate-400">Total Spent</div>
              </div>
              <div className="bg-white/10 rounded-xl p-3 text-center">
                <div className="text-2xl font-bold">{user?.loyalty_points || 0}</div>
                <div className="text-xs text-slate-400">Loyalty Pts</div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-4 p-4 rounded-xl border border-slate-200 bg-white hover:shadow-md transition-all group"
            >
              <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                <item.icon className="w-5 h-5 text-amber-600" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-navy-900 text-sm">{item.label}</div>
                <div className="text-xs text-slate-500">{item.desc}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
            </Link>
          ))}
        </div>

        {/* Order Again CTA */}
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <h3 className="text-lg font-bold text-navy-900 mb-2">Need a refill?</h3>
          <p className="text-sm text-slate-600 mb-4">
            Order now and get it delivered to your doorstep
          </p>
          <Link
            href="/order"
            className="inline-flex items-center justify-center h-11 px-8 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition-colors"
          >
            Order Gas Now
          </Link>
        </div>
      </div>
    </div>
  );
}
