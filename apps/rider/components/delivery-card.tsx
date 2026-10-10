"use client";

import { MapPin, Phone, Navigation, CheckCircle } from "lucide-react";

export interface DeliveryItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export interface Delivery {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  latitude?: number;
  longitude?: number;
  items: DeliveryItem[];
  deliveryFee: number;
  status: "pending" | "in-progress" | "delivered" | "cancelled";
  createdAt: string;
  deliveredAt?: string;
  totalAmount?: number;
}

interface DeliveryCardProps {
  delivery: Delivery;
  onMarkDelivered?: (id: string) => void;
  showActions?: boolean;
  compact?: boolean;
}

export function DeliveryCard({
  delivery,
  onMarkDelivered,
  showActions = true,
  compact = false,
}: DeliveryCardProps) {
  const statusColors: Record<string, string> = {
    pending: "bg-slate-100 text-slate-700",
    "in-progress": "bg-amber-100 text-amber-700",
    delivered: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-red-100 text-red-700",
  };

  const statusLabels: Record<string, string> = {
    pending: "Pending",
    "in-progress": "In Progress",
    delivered: "Delivered",
    cancelled: "Cancelled",
  };

  const mapsUrl =
    delivery.latitude && delivery.longitude
      ? `https://www.google.com/maps/dir/?api=1&destination=${delivery.latitude},${delivery.longitude}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(delivery.deliveryAddress)}`;

  const total =
    delivery.totalAmount ??
    delivery.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="card p-4 animate-fade-in">
      {/* Header: Status + Customer Name */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold text-navy-900 truncate">
            {delivery.customerName}
          </h3>
          <p className="text-sm text-slate-500 mt-0.5 flex items-start gap-1">
            <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
            <span className="line-clamp-2">{delivery.deliveryAddress}</span>
          </p>
        </div>
        <span
          className={`ml-2 px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${statusColors[delivery.status]}`}
        >
          {statusLabels[delivery.status]}
        </span>
      </div>

      {/* Items */}
      {!compact && (
        <div className="mb-3 space-y-1">
          {delivery.items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-slate-600">
                {item.name}{" "}
                <span className="text-slate-400">x{item.quantity}</span>
              </span>
              <span className="text-slate-700 font-medium">
                ₦{(item.price * item.quantity).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Fee */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <div>
          <p className="text-xs text-slate-400">Order Total</p>
          <p className="text-sm font-semibold text-navy-900">
            ₦{total.toLocaleString()}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400">Delivery Fee</p>
          <p className="text-sm font-semibold text-amber-600">
            ₦{delivery.deliveryFee.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      {showActions && delivery.status !== "delivered" && delivery.status !== "cancelled" && (
        <div className="flex gap-2 mt-3">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 active:bg-blue-800 transition-colors"
          >
            <Navigation className="w-4 h-4" />
            Navigate
          </a>
          <a
            href={`tel:${delivery.customerPhone}`}
            className="flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 active:bg-slate-300 transition-colors"
          >
            <Phone className="w-4 h-4" />
            Call
          </a>
          {onMarkDelivered && delivery.status === "in-progress" && (
            <button
              onClick={() => onMarkDelivered(delivery.id)}
              className="flex-1 flex items-center justify-center gap-1.5 h-11 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 active:bg-emerald-800 transition-colors"
            >
              <CheckCircle className="w-4 h-4" />
              Delivered
            </button>
          )}
        </div>
      )}
    </div>
  );
}
