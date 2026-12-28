import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DashboardLayout, type SidebarNavItem } from '../../components/layout/DashboardLayout';
import { getArtisanNav } from '../artisan/ArtisanDashboardPages';
import { ProductCard } from '../../components/ui/ProductCard';
import { SeoHead } from '../../components/ui/SeoHead';
import { StatusLabel } from '../../components/ui/StatusLabel';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useLanguage } from '../../context/LanguageContext';
import { marketplaceService } from '../../services/marketplaceService';
import {
  formatDateUz,
  formatUZS,
  getOrderStatusLabel,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  UZBEKISTAN_REGIONS,
} from '../../utils/format';
import { canCustomerCancelOrder } from '../../utils/marketplaceLogic';
import { OrderDetailsModal } from '../../components/orders/OrderDetailsModal';
import type { Order } from '../../types/marketplace';
const CUSTOMER_NAV: SidebarNavItem[] = [
  { label: 'Boshqaruv paneli', to: '/account', end: true },
  { label: "Mening e'lonlarim", to: '/dashboard/listings' },
  { label: "E'lon joylashtirish", to: '/dashboard/listings/new' },
  { label: 'Buyurtmalarim', to: '/account/orders' },
  { label: 'Saralanganlar', to: '/account/favorites' },
  { label: 'Manzillar', to: '/account/addresses' },
  { label: 'Xabarlar', to: '/account/messages' },
  { label: 'Bildirishnomalar', to: '/account/notifications' },
  { label: 'Sharhlarim', to: '/account/reviews' },
  { label: 'Profil', to: '/account/profile' },
  { label: 'Sozlamalar', to: '/account/settings' },
  { label: 'Xavfsizlik', to: '/account/security' },
];

export function CustomerOverviewPage() {
  const { user } = useAuth();
  const { data, favorites } = useMarketplace();
  if (!user) return null;

  const orders = data.orders.filter((o) => o.customerId === user.id);
  const unreadNotifs = data.notifications.filter((n) => n.userId === user.id && !n.isRead);

  return (
    <DashboardLayout
      workspaceTitle="Xaridor kabineti"
      breadcrumb="Kabinet / Umumiy ko'rinish"
      navItems={CUSTOMER_NAV}
      primaryAction={{ label: 'Xaridni davom ettirish', to: '/products' }}
    >
      <SeoHead title="Xaridor kabineti" />
      <div className="space-y-8">
        <div>
          <h1 className="font-display text-3xl font-semibold">Xush kelibsiz, {user.fullName}</h1>
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3] mt-1">
            Buyurtmalaringiz holati, saralangan mahsulotlar va ustalar bilan yozishmalar shu yerda.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[
            { label: 'Jami buyurtmalar', value: orders.length },
            { label: 'Faol buyurtmalar', value: orders.filter((o) => !['delivered', 'cancelled', 'refunded'].includes(o.status)).length },
            { label: 'Saralanganlar', value: favorites.length },
            { label: 'Yangi bildirishnomalar', value: unreadNotifs.length },
          ].map((stat) => (
            <div key={stat.label} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">{stat.label}</p>
              <p className="font-mono-tabular text-2xl font-semibold mt-1">{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">So'nggi buyurtmalar</h2>
            <Link to="/account/orders" className="text-xs text-[#1d4e89] hover:underline">Barchasi</Link>
          </div>
          {orders.length === 0 ? (
            <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">Hali buyurtmalar mavjud emas.</p>
          ) : (
            <div className="divide-y divide-[#e4e2da] dark:divide-[#272c36]">
              {orders.slice(0, 5).map((order) => (
                <div key={order.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <Link to={`/account/orders/${order.id}`} className="font-mono-tabular font-semibold hover:underline">
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                      {order.shopName} · {formatDateUz(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <StatusLabel
                      label={getOrderStatusLabel(order.status)}
                      tone={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : 'warning'}
                    />
                    <span className="font-mono-tabular font-semibold">{formatUZS(order.totalUzs)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function CustomerOrdersPage() {
  const { user } = useAuth();
  const { data } = useMarketplace();
  if (!user) return null;
  const orders = data.orders.filter((o) => o.customerId === user.id);
  const [modalOrder, setModalOrder] = useState<Order | null>(null);
  return (
    <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Buyurtmalarim" navItems={CUSTOMER_NAV}>
      <SeoHead title="Buyurtmalarim" />
      <h1 className="font-display text-3xl font-semibold mb-6">Buyurtmalarim</h1>
      <div className="space-y-4">
        {orders.length === 0 ? (
          <div className="p-8 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] text-sm">
            Sizda hali buyurtmalar yo'q.
          </div>
        ) : (
          orders.map((order) => (
            <Link
              key={order.id}
              to={`/account/orders/${order.id}`}
              className="block p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] hover:border-[#1d4e89]"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono-tabular text-sm font-semibold">{order.orderNumber}</p>
                  <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                    {order.shopName} · {formatDateUz(order.createdAt)} · {order.items.length} xil mahsulot
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <StatusLabel
                    label={getOrderStatusLabel(order.status)}
                    tone={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : 'warning'}
                  />
                  <span className="font-mono-tabular text-sm font-semibold">{formatUZS(order.totalUzs)}</span>
                </div>
                <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setModalOrder(order);
                    }}
                    className="rounded-md border border-[#e4e2da] dark:border-[#272c36] px-2.5 py-1 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    To‘liq ma’lumot
                  </button>
              </div>
            </Link>
          ))
        )}
      </div>
      <OrderDetailsModal
        order={modalOrder}
        role="customer"
        onClose={() => setModalOrder(null)}
      />-
    </DashboardLayout>
  );
}

export function CustomerOrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, refreshData } = useMarketplace();
  const [cancelReason, setCancelReason] = useState('');
  const [error, setError] = useState('');

  if (!user) return null;
  const order = data.orders.find((o) => o.id === id && o.customerId === user.id);

  if (!order) {
    return (
      <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Buyurtma" navItems={CUSTOMER_NAV}>
        <p className="text-sm">Buyurtma topilmadi.</p>
      </DashboardLayout>
    );
  }

  const handleCancel = async () => {
    setError('');
    try {
      await marketplaceService.cancelCustomerOrder(user.id, order.id, cancelReason);
      await refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bekor qilib bo‘lmadi');
    }
  };

  return (
    <DashboardLayout
      workspaceTitle="Xaridor kabineti"
      breadcrumb={`Kabinet / Buyurtmalar / ${order.orderNumber}`}
      navItems={CUSTOMER_NAV}
    >
      <SeoHead title={`Buyurtma ${order.orderNumber}`} />
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-xs text-[#525866] dark:text-[#a1a7b3]">{order.checkoutReference}</p>
            <h1 className="font-display text-3xl font-semibold">Buyurtma {order.orderNumber}</h1>
          </div>
          <StatusLabel
            label={getOrderStatusLabel(order.status)}
            tone={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'danger' : 'warning'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
            <h2 className="text-base font-semibold">Buyurtma tarkibi ({order.shopName})</h2>
            <div className="divide-y divide-[#e4e2da] dark:divide-[#272c36] text-sm">
              {order.items.map((item) => (
                <div key={item.id} className="py-3 flex justify-between gap-4">
                  <span>{item.productName} × {item.quantity}</span>
                  <span className="font-mono-tabular font-semibold">{formatUZS(item.lineTotalUzs)}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-[#e4e2da] dark:border-[#272c36] space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-[#525866] dark:text-[#a1a7b3]">Yetkazish</span>
                <span className="font-mono-tabular">{formatUZS(order.shippingFeeUzs)}</span>
              </div>
              <div className="flex justify-between font-semibold text-base">
                <span>Jami</span>
                <span className="font-mono-tabular">{formatUZS(order.totalUzs)}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-2 text-xs">
              <h2 className="text-sm font-semibold">Yetkazib berish va to'lov</h2>
              <p><strong>Qabul qiluvchi:</strong> {order.customerName} ({order.customerPhone})</p>
              <p><strong>Manzil:</strong> {order.deliveryRegion}, {order.deliveryAddress}</p>
              <p><strong>To'lov usuli:</strong> {getPaymentMethodLabel(order.paymentMethod)}</p>
              <p><strong>To'lov holati:</strong> {getPaymentStatusLabel(order.paymentStatus)}</p>
            </div>

            <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
              <h2 className="text-sm font-semibold">Holat tarixi</h2>
              <ul className="space-y-2 text-xs">
                {order.statusHistory.map((ev, idx) => (
                  <li key={idx} className="flex justify-between gap-2">
                    <span>{getOrderStatusLabel(ev.status)} — {ev.note}</span>
                    <span className="font-mono-tabular text-[#525866] dark:text-[#a1a7b3] shrink-0">{formatDateUz(ev.at)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {canCustomerCancelOrder(order) && (
              <div className="p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
                <h2 className="text-sm font-semibold">Buyurtmani bekor qilish</h2>
                <input
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Bekor qilish sababi..."
                  className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-xs"
                />
                {error && <p className="text-xs text-[#b91c1c]">{error}</p>}
                <button
                  type="button"
                  onClick={handleCancel}
                  className="px-4 py-2 rounded-md border border-[#b91c1c] text-[#b91c1c] text-xs font-medium"
                >
                  Buyurtmani bekor qilish
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export function CustomerFavoritesPage() {
  const { data, favorites } = useMarketplace();
  const favProducts = data.products.filter((p) => favorites.includes(p.id) && p.status === 'published');

  return (
    <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Saralanganlar" navItems={CUSTOMER_NAV}>
      <SeoHead title="Saralangan mahsulotlar" />
      <h1 className="font-display text-3xl font-semibold mb-6">Saralangan mahsulotlar ({favProducts.length})</h1>
      {favProducts.length === 0 ? (
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">Saralangan mahsulotlar yo'q.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {favProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function CustomerAddressesPage() {
  const { user } = useAuth();
  const { data, refreshData } = useMarketplace();
  const [label, setLabel] = useState('Uy');
  const [recipientName, setRecipientName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [region, setRegion] = useState('Toshkent shahri');
  const [district, setDistrict] = useState('');
  const [streetAddress, setStreetAddress] = useState('');

  if (!user) return null;
  const addresses = data.addresses.filter((a) => a.userId === user.id);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    marketplaceService.saveAddress(user.id, {
      label,
      recipientName,
      phone,
      region,
      district,
      streetAddress,
      isDefault: addresses.length === 0,
    });
    refreshData();
    setDistrict('');
    setStreetAddress('');
  };

  return (
    <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Manzillar" navItems={CUSTOMER_NAV}>
      <SeoHead title="Yetkazib berish manzillari" />
      <h1 className="font-display text-3xl font-semibold mb-6">Yetkazib berish manzillari</h1>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          {addresses.map((addr) => (
            <div key={addr.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex justify-between gap-4">
              <div className="text-sm">
                <p className="font-semibold">{addr.label} — {addr.recipientName}</p>
                <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1">
                  {addr.region}, {addr.district}, {addr.streetAddress}
                </p>
                <p className="text-xs font-mono-tabular mt-1">{addr.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  marketplaceService.deleteAddress(user.id, addr.id);
                  refreshData();
                }}
                className="text-xs text-[#b91c1c] self-start"
              >
                O'chirish
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="lg:col-span-6 p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-3">
          <h2 className="text-base font-semibold">Yangi manzil qo'shish</h2>
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Nomlanishi (Uy, Ish)" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <input required value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Qabul qiluvchi ismi" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Telefon" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm">
            {UZBEKISTAN_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <input required value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Tuman / Shahar" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <input required value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} placeholder="Ko'cha va uy" className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
          <button type="submit" className="px-4 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
            Manzilni saqlash
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}

export function CustomerMessagesPage() {
  const { user } = useAuth();
  const { data, refreshData } = useMarketplace();
  const [selectedConvId, setSelectedConvId] = useState<string>('');
  const [replyText, setReplyText] = useState('');

  if (!user) return null;
  const convs = data.conversations.filter((c) => c.customerId === user.id);
  const activeConv = convs.find((c) => c.id === selectedConvId) ?? convs[0];
  const messages = activeConv ? data.messages.filter((m) => m.conversationId === activeConv.id) : [];

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !replyText.trim()) return;
    marketplaceService.sendMessage({
      senderId: user.id,
      senderName: user.fullName,
      customerId: user.id,
      customerName: user.fullName,
      artisanId: activeConv.artisanId,
      productId: activeConv.productId,
      productName: activeConv.productName,
      body: replyText,
    });
    refreshData();
    setReplyText('');
  };

  return (
    <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Xabarlar" navItems={CUSTOMER_NAV}>
      <SeoHead title="Ustalar bilan xabarlar" />
      <h1 className="font-display text-3xl font-semibold mb-6">Xabarlar</h1>
      {convs.length === 0 ? (
        <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">Hozircha yozishmalar yo'q.</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {convs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedConvId(c.id)}
                className={`w-full text-left p-4 rounded-lg border ${
                  activeConv?.id === c.id
                    ? 'bg-white dark:bg-[#171a20] border-[#1d4e89]'
                    : 'bg-white dark:bg-[#171a20] border-[#e4e2da] dark:border-[#272c36]'
                }`}
              >
                <p className="text-sm font-semibold">{c.shopName}</p>
                <p className="text-xs text-[#525866] dark:text-[#a1a7b3] truncate">{c.productName ?? c.artisanName}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 p-5 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex flex-col justify-between min-h-[380px]">
            <div className="space-y-3 overflow-y-auto max-h-[300px] mb-4">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-md text-sm max-w-[85%] ${
                    m.senderId === user.id
                      ? 'ml-auto bg-[#1d4e89] text-white'
                      : 'bg-[#f3f2ee] dark:bg-[#1e222a]'
                  }`}
                >
                  <p className="text-xs opacity-80 mb-1">{m.senderName}</p>
                  <p>{m.body}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Xabar yozing..."
                className="flex-1 min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm"
              />
              <button type="submit" className="px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
                Yuborish
              </button>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

export function CustomerNotificationsPage() {
  const { user } = useAuth();
  const { data, refreshData } = useMarketplace();
  if (!user) return null;
  const notifs = data.notifications.filter((n) => n.userId === user.id);

  return (
    <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Bildirishnomalar" navItems={CUSTOMER_NAV}>
      <SeoHead title="Bildirishnomalar" />
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-display text-3xl font-semibold">Bildirishnomalar</h1>
        <button
          type="button"
          onClick={() => {
            marketplaceService.markNotificationRead(user.id);
            refreshData();
          }}
          className="text-xs font-medium text-[#1d4e89] hover:underline"
        >
          Barchasini o'qilgan deb belgilash
        </button>
      </div>
      <div className="space-y-3">
        {notifs.length === 0 ? (
          <p className="text-sm text-[#525866] dark:text-[#a1a7b3]">Bildirishnomalar yo'q.</p>
        ) : (
          notifs.map((n) => (
            <div key={n.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] flex justify-between gap-4">
              <div>
                <p className="text-sm font-semibold">{n.title}</p>
                <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-1">{n.body}</p>
              </div>
              <span className="text-xs font-mono-tabular text-[#525866] shrink-0">
                {n.isRead ? "O'qilgan" : 'Yangi'}
              </span>
            </div>
          ))
        )}
      </div>
    </DashboardLayout>
  );
}

export function CustomerReviewsPage() {
  const { user } = useAuth();
  const { data } = useMarketplace();
  if (!user) return null;
  const reviews = data.reviews.filter((r) => r.customerId === user.id);

  return (
    <DashboardLayout workspaceTitle="Xaridor kabineti" breadcrumb="Kabinet / Sharhlarim" navItems={CUSTOMER_NAV}>
      <SeoHead title="Sharhlarim" />
      <h1 className="font-display text-3xl font-semibold mb-6">Mening sharhlarim ({reviews.length})</h1>
      <div className="space-y-4">
        {reviews.map((r) => {
          const prod = data.products.find((p) => p.id === r.productId);
          return (
            <div key={r.id} className="p-4 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36]">
              <p className="text-sm font-semibold">{prod?.name ?? 'Mahsulot'} · {r.rating}/5</p>
              <p className="text-sm mt-1">{r.comment}</p>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3] mt-2">{formatDateUz(r.createdAt)}</p>
            </div>
          );
        })}
      </div>
    </DashboardLayout>
  );
}

export function CustomerProfileAndSettingsPage({ section, layout = 'customer' }: { section: 'profile' | 'settings' | 'security'; layout?: 'customer' | 'artisan' }) {
  const { user, refreshUser } = useAuth();
  const { refreshData, theme, toggleTheme } = useMarketplace();
  const { language } = useLanguage();
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== "O'CHIRISH") return;
    setIsDeletingAccount(true);
    setDeleteError(null);
    try {
      await marketplaceService.deleteAccount();
      window.location.href = '/';
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Profilni o'chirib bo'lmadi."
      );
      setIsDeletingAccount(false);
    }
  };
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [region, setRegion] = useState(user?.region ?? 'Toshkent shahri');
  const [saved, setSaved] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await marketplaceService.updateProfile(user.id, { fullName, phone, region });
    await refreshUser();
    refreshData();
    setSaved(true);
  };

  return (
    <DashboardLayout
      workspaceTitle={layout === 'artisan' ? 'Hunarmand paneli' : 'Xaridor kabineti'}
      breadcrumb={`${layout === 'artisan' ? 'Ustaxona' : 'Kabinet'} / ${section === 'profile' ? 'Profil' : section === 'settings' ? 'Sozlamalar' : 'Xavfsizlik'}`}
      navItems={layout === 'artisan' ? getArtisanNav(language) : CUSTOMER_NAV}
    >
      <SeoHead title="Profil va sozlamalar" />
      <h1 className="font-display text-3xl font-semibold mb-6">
        {section === 'profile' ? 'Shaxsiy profil' : section === 'settings' ? 'Hisob sozlamalari' : 'Xavfsizlik'}
      </h1>
      <div className="max-w-[540px] p-6 rounded-lg bg-white dark:bg-[#171a20] border border-[#e4e2da] dark:border-[#272c36] space-y-4">
        {section === 'profile' && (
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">To'liq ism</label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Telefon</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Hudud</label>
              <select value={region} onChange={(e) => setRegion(e.target.value)} className="w-full min-h-10 px-3 rounded-md bg-[#faf9f6] dark:bg-[#101216] border border-[#e4e2da] dark:border-[#272c36] text-sm">
                {UZBEKISTAN_REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            {saved && <p className="text-xs text-[#15803d]">Ma'lumotlar saqlandi.</p>}
            <button type="submit" className="px-4 py-2.5 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
              Saqlash
            </button>
          </form>
        )}
        {section === 'settings' && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span>Interfeys ko'rinishi ({theme === 'dark' ? "Qorong'i" : "Yorug'"})</span>
              <button type="button" onClick={toggleTheme} className="px-4 py-2 rounded-md border border-[#e4e2da] dark:border-[#272c36] text-xs font-medium">
                Almashtirish
              </button>
            </div>
          </div>
        )}
        {section === 'security' && (
          <div className="space-y-3 text-sm">
            <p>Email tasdiqlangan: <strong>{user.emailVerified ? 'Ha' : "Yo'q"}</strong></p>
            <p>Hisob holati: <strong>{user.accountStatus === 'active' ? 'Faol' : 'Bloklangan'}</strong></p>
            <Link to="/auth/forgot-password" className="inline-block px-4 py-2 rounded-md bg-[#1d4e89] text-white text-xs font-medium">
              Parolni yangilash
            </Link>
            <div className="mt-6 pt-5 border-t border-red-500/30 space-y-2">
              <p className="text-xs font-semibold text-red-400">Xavfli zona</p>
              <p className="text-xs text-[#525866] dark:text-[#a1a7b3]">
                Profil o'chirilsa, hisobingiz va kirish huquqingiz qaytarib bo'lmaydigan tarzda o'chiriladi.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteConfirmText('');
                  setShowDeleteModal(true);
                }}
                className="px-4 py-2 rounded-md bg-red-600 text-white text-xs font-medium hover:bg-red-700"
              >
                Profilni o'chirish
              </button>
            </div>
          </div>
        )}
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-[#272c36] bg-[#171a20] p-6 text-white space-y-3">
            <h4 className="text-lg font-semibold">Profilni rostdan o'chirasizmi?</h4>
            <p className="text-xs text-[#a1a7b3]">
              Tasdiqlash uchun pastga <strong>O&apos;CHIRISH</strong> deb yozing.
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="O'CHIRISH"
              className="w-full min-h-10 px-3 rounded-md bg-[#101216] border border-[#272c36] text-sm text-white outline-none focus:border-red-500"
            />
            {deleteError && <p className="text-xs text-red-400">{deleteError}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeletingAccount}
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-md border border-[#272c36] text-xs text-[#a1a7b3] hover:bg-[#222731]"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={isDeletingAccount || deleteConfirmText.trim().toUpperCase() !== "O'CHIRISH"}
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-md bg-red-600 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-40"
              >
                {isDeletingAccount ? "O'chirilmoqda..." : "Butunlay o'chirish"}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
