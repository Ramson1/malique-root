"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Loader2,
  RefreshCw,
  Package,
} from "lucide-react";
import { api } from "@/lib/api/client";
import { RiderLayout } from "@/components/rider-layout";
import { DeliveryCard, type Delivery } from "@/components/delivery-card";

export default function ActiveDeliveriesPage() {
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);

  const fetchDeliveries = useCallback(async () => {
    try {
      const data = await api.get<Delivery[]>(
        "/deliveries?status=in-progress&status=pending",
      );
      setDeliveries(data);
    } catch {
      setDeliveries([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDeliveries();
  }, [fetchDeliveries]);

  async function handleRefresh() {
    setRefreshing(true);
    await fetchDeliveries();
  }

  async function handleMarkDelivered(id: string) {
    if (!confirm("Mark this delivery as completed?")) return;

    setMarkingId(id);
    try {
      await api.patch(`/deliveries/${id}/status`, { status: "delivered" });
      setDeliveries((prev) =>
        prev.map((d) =>
          d.id === id
            ? { ...d, status: "delivered", deliveredAt: new Date().toISOString() }
            : d,
        ),
      );
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Failed to mark as delivered",
      );
    } finally {
      setMarkingId(null);
    }
  }

  return (
    <RiderLayout title="Active Deliveries">
      <div className="px-4 py-5 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-navy-900">
              Active Deliveries
            </h1>
            <p className="text-sm text-slate-500">
              {deliveries.length} delivery{deliveries.length !== 1 ? "ies" : "y"}{" "}
              to handle
            </p>
          </div>
          <button
            onClick={handleRefresh}
            className="touch-target text-slate-400 hover:text-navy-900 transition-colors"
            aria-label="Refresh"
          >
            <RefreshCw
              className={`w-5 h-5 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
          </div>
        ) : deliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mb-4">
              <Package className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-base font-semibold text-navy-900 mb-1">
              No active deliveries
            </h3>
            <p className="text-sm text-slate-500 max-w-[240px]">
              You&apos;re all caught up. New deliveries will appear here when
              assigned.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {deliveries.map((delivery) => (
              <DeliveryCard
                key={delivery.id}
                delivery={delivery}
                onMarkDelivered={handleMarkDelivered}
                showActions
              />
            ))}
            {markingId && (
              <div className="fixed inset-0 z-50 bg-black/20 flex items-center justify-center">
                <div className="bg-white rounded-xl p-6 flex flex-col items-center gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                  <p className="text-sm text-slate-600">
                    Updating delivery status...
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </RiderLayout>
  );
}
