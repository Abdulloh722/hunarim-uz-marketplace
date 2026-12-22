import React, { useEffect } from 'react';
import type { Order } from '../../types/marketplace';
import { StatusLabel } from '../ui/StatusLabel';
import {
  formatDateUz,
  formatUZS,
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from '../../utils/format';
export interface OrderDetailsModalProps {
  order: Order | null;
  role: 'admin' | 'artisan' | 'customer';
  onClose: () => void;
  actions?: React.ReactNode;
}

export const OrderDetailsModal: React.FC<OrderDetailsModalProps> = ({
  order,
  role,
  onClose,
  actions,
}) => {
  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#e4e2da] dark:border-[#272c36] bg-white dark:bg-[#171a20] text-[#111318] dark:text-[#f2f4f7] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-[#e4e2da] dark:border-[#272c36] bg-white dark:bg-[#171a20] px-6 py-4">
          <div>
            <h3 className="font-mono-tabular text-lg font-semibold">
              {order.orderNumber}
            </h3>
            <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
              {order.checkoutReference} · {new Date(order.createdAt).toLocaleString('uz-UZ')}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusLabel
              label={getOrderStatusLabel(order.status)}
              tone={order.status === 'delivered' ? 'success' : 'warning'}
            />
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#e4e2da] dark:border-[#272c36] px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
            >
              Yopish
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6 text-sm">
          {/* Asosiy ma'lumotlar */}
          <div className="grid gap-3 rounded-lg border border-[#e4e2da] dark:border-[#272c36] p-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="text-[#525866] dark:text-[#a1a7b3]">Xaridor</p>
              <p className="font-medium mt-0.5">{order.customerName}</p>
            </div>
            <div>
              <p className="text-[#525866] dark:text-[#a1a7b3]">Telefon</p>
              <p className="font-mono-tabular font-medium mt-0.5">{order.customerPhone}</p>
            </div>
            <div>
              <p className="text-[#525866] dark:text-[#a1a7b3]">Hunarmand / Do‘kon</p>
              <p className="font-medium mt-0.5">{order.shopName}</p>
            </div>
            <div>
              <p className="text-[#525866] dark:text-[#a1a7b3]">Yetkazish turi</p>
              <p className="font-medium mt-0.5">{order.deliveryMethod}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-[#525866] dark:text-[#a1a7b3]">Yetkazish manzili</p>
              <p className="font-medium mt-0.5">
                {order.deliveryRegion}, {order.deliveryAddress}
              </p>
            </div>
            {order.customerNote && (
              <div className="sm:col-span-2">
                <p className="text-[#525866] dark:text-[#a1a7b3]">Xaridor izohi</p>
                <p className="mt-0.5 italic">{order.customerNote}</p>
              </div>
            )}
          </div>

          {/* Mahsulotlar */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#525866] dark:text-[#a1a7b3]">
              Mahsulotlar ({order.items.length})
            </h4>
            <div className="divide-y divide-[#e4e2da] dark:divide-[#272c36] rounded-lg border border-[#e4e2da] dark:border-[#272c36]">
              {order.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 text-xs">
                  <div>
                    <p className="font-medium">{item.productName}</p>
                    <p className="text-[#525866] dark:text-[#a1a7b3]">
                      {item.quantity} dona
                    </p>
                  </div>
                  <span className="font-mono-tabular font-semibold">
                    {formatUZS(item.lineTotalUzs)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* To'lov tafsiloti */}
          <div className="rounded-lg border border-[#e4e2da] dark:border-[#272c36] p-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#525866] dark:text-[#a1a7b3]">To‘lov usuli</span>
              <span className="font-medium">{order.paymentMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525866] dark:text-[#a1a7b3]">To‘lov holati</span>
              <StatusLabel
                label={getPaymentStatusLabel(order.paymentStatus)}
                tone={
                  order.paymentStatus === 'paid'
                    ? 'success'
                    : order.paymentStatus === 'refunded' || order.paymentStatus === 'cancelled'
                    ? 'danger'
                    : 'warning'
                }
              />
            </div>
            <div className="flex justify-between pt-2 border-t border-[#e4e2da] dark:border-[#272c36]">
              <span className="text-[#525866] dark:text-[#a1a7b3]">Mahsulotlar summasi</span>
              <span className="font-mono-tabular">{formatUZS(order.subtotalUzs)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#525866] dark:text-[#a1a7b3]">Yetkazib berish</span>
              <span className="font-mono-tabular">{formatUZS(order.shippingFeeUzs)}</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#e4e2da] dark:border-[#272c36] text-sm font-semibold">
              <span>Jami</span>
              <span className="font-mono-tabular">{formatUZS(order.totalUzs)}</span>
            </div>
          </div>

          {/* Status tarixi */}
          {order.statusHistory?.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#525866] dark:text-[#a1a7b3]">
                Holat tarixi
              </h4>
              <div className="space-y-1.5 text-xs">
                {order.statusHistory.map((ev, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between rounded border border-[#e4e2da] dark:border-[#272c36] px-3 py-2"
                  >
                    <span>{getOrderStatusLabel(ev.status)}</span>
                    <span className="text-[#525866] dark:text-[#a1a7b3]">
                      {new Date(ev.at).toLocaleString('uz-UZ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Rolga xos qo'shimcha tugmalar */}
          {actions && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-[#e4e2da] dark:border-[#272c36] pt-4">
              {actions}
            </div>
          )}

          {role === 'admin' && (
            <p className="text-[11px] text-[#525866] dark:text-[#a1a7b3]">
              Order ID: <span className="font-mono-tabular">{order.id}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};