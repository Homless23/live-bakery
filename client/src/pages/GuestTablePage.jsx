import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  ShoppingBag,
  Bell,
  Receipt,
  Plus,
  Minus,
  X,
  AlertTriangle,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import api, { resolveAssetUrl } from '../api';
import { useSocket } from '../hooks/useSocket';
import { useBrand } from '../context/BrandContext';
import GuestOrderTracker from '../components/guest/GuestOrderTracker';
import GuestCartDrawer from '../components/guest/GuestCartDrawer';
import GuestCheckoutModal from '../components/guest/GuestCheckoutModal';

const STATUS_STEPS = ['Pending', 'Preparing', 'Ready', 'Served'];
const STATUS_LABELS = {
  Pending: 'Order received — waiting for the chef',
  Preparing: 'Sizzling in the kitchen now',
  Ready: 'Fresh off the stove — on its way!',
  Served: 'Served! Enjoy your meal.',
  Paid: 'Paid',
};
const QUICK_NOTE_CHIPS = ['Less Sugar', 'Birthday Message', 'Less Spicy', 'Serve Hot'];

export default function GuestTablePage() {
  const { brand } = useBrand();
  const { tableId } = useParams();
  const [searchParams] = useSearchParams();
  const sessionToken = searchParams.get('token') || '';
  const queryLat = searchParams.get('lat');
  const queryLon = searchParams.get('lon');
  const [coords, setCoords] = useState({
    lat: queryLat ? parseFloat(queryLat) : null,
    lon: queryLon ? parseFloat(queryLon) : null,
  });

  const [sessionState, setSessionState] = useState({ loading: true, valid: false, error: '' });
  const [table, setTable] = useState(null);
  const [menu, setMenu] = useState([]);
  const [activeOrders, setActiveOrders] = useState([]);

  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);

  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [recommendations, setRecommendations] = useState([]);

  const [variantModalItem, setVariantModalItem] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [itemNotes, setItemNotes] = useState('');

  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('eSewa');
  const [splitAmount, setSplitAmount] = useState('');
  const [paying, setPaying] = useState(false);
  const [socketDisconnected, setSocketDisconnected] = useState(false);
  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    let mounted = true;
    async function init() {
      let activeLat = coords.lat;
      let activeLon = coords.lon;

      if (activeLat === null && typeof navigator !== 'undefined' && navigator.geolocation) {
        try {
          const pos = await new Promise((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 2500 })
          );
          activeLat = pos.coords.latitude;
          activeLon = pos.coords.longitude;
          if (mounted) setCoords({ lat: activeLat, lon: activeLon });
        } catch {
          // Optional unless strict geofence is enabled
        }
      }

      try {
        const { data } = await api.get(`/guest/session/${tableId}`, {
          params: {
            token: sessionToken,
            ...(activeLat !== null ? { lat: activeLat, lon: activeLon } : {}),
          },
        });
        if (!mounted) return;
        setTable(data.table);
        setMenu(data.menu || []);
        setActiveOrders(data.activeOrders || []);
        setSessionState({ loading: false, valid: true, error: '' });
      } catch (err) {
        if (!mounted) return;
        const friendlyError = err.response?.data?.geofenceBlocked
          ? "Looks like you're away from the restaurant. Dine-in ordering only works while you're seated inside."
          : 'This table session has closed. Please scan the fresh QR on your table or wave at a staff member.';
        setSessionState({
          loading: false,
          valid: false,
          error: friendlyError,
        });
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [tableId, sessionToken]);

  useSocket({
    room: 'table',
    tableId,
    sessionToken,
    handlers: {
      connect: () => setSocketDisconnected(false),
      disconnect: () => setSocketDisconnected(true),
      stock_update: (updatedItem) => {
        setMenu((prev) =>
          prev.map((m) => (m._id === updatedItem._id ? { ...m, ...updatedItem } : m))
        );
      },
      status_update: (payload) => {
        if (payload?.order) {
          setActiveOrders((prev) => {
            const exists = prev.some((o) => o._id === payload.order._id);
            if (exists) {
              return prev.map((o) => (o._id === payload.order._id ? payload.order : o));
            }
            return [payload.order, ...prev];
          });
          setCheckoutOrder((prev) =>
            prev && prev._id === payload.order._id ? payload.order : prev
          );
          showToast(`Order ${payload.order_code}: ${STATUS_LABELS[payload.status] || payload.status}`);
        }
      },
    },
  });

  useEffect(() => {
    if (cart.length === 0) {
      setRecommendations([]);
      return;
    }
    const cartIds = [...new Set(cart.map((c) => c.item_id))];
    api
      .post('/guest/recommendations', { cartIds, k: 3 })
      .then(({ data }) => setRecommendations(data.recommendations || []))
      .catch(() => {});
  }, [cart]);

  const categories = useMemo(() => {
    const cats = new Set(menu.map((m) => m.category));
    return ['All', ...Array.from(cats)];
  }, [menu]);

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (vegOnly && !item.is_veg) return false;
      if (search && !item.name.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [menu, category, vegOnly, search]);

  const getItemCartQty = (itemId) =>
    cart.filter((c) => c.item_id === itemId).reduce((sum, c) => sum + c.qty, 0);

  const openCustomizeModal = (item) => {
    if (!item.is_available) return;
    setSelectedVariant(item.variants?.length > 0 ? item.variants[0].label : 'Standard');
    setItemNotes('');
    setVariantModalItem(item);
  };

  const handleInlineAdd = (item) => {
    if (!item.is_available) return;
    if (item.variants && item.variants.length > 0) {
      openCustomizeModal(item);
      return;
    }
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.item_id === item._id && c.variant === 'Standard' && !c.notes
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          item_id: item._id,
          name: item.name,
          variant: 'Standard',
          unit_price: item.base_price,
          qty: 1,
          notes: '',
        },
      ];
    });
  };

  const handleInlineDecrement = (itemId) => {
    setCart((prev) => {
      const idx = prev.findLastIndex((c) => c.item_id === itemId);
      if (idx < 0) return prev;
      const copy = [...prev];
      if (copy[idx].qty <= 1) {
        copy.splice(idx, 1);
      } else {
        copy[idx] = { ...copy[idx], qty: copy[idx].qty - 1 };
      }
      return copy;
    });
  };

  const confirmAddToCart = () => {
    if (!variantModalItem) return;
    const matchedVariant = variantModalItem.variants?.find((v) => v.label === selectedVariant);
    const unitPrice = matchedVariant ? matchedVariant.price : variantModalItem.base_price;

    setCart((prev) => {
      const idx = prev.findIndex(
        (c) =>
          c.item_id === variantModalItem._id &&
          c.variant === selectedVariant &&
          c.notes === itemNotes.trim()
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          item_id: variantModalItem._id,
          name: variantModalItem.name,
          variant: selectedVariant,
          unit_price: unitPrice,
          qty: 1,
          notes: itemNotes.trim(),
        },
      ];
    });
    setVariantModalItem(null);
    showToast(`Added ${variantModalItem.name}`);
  };

  const quickAddRecommendation = (item) => {
    const firstVar = item.variants?.[0];
    const variantLabel = firstVar ? firstVar.label : 'Standard';
    const unitPrice = firstVar ? firstVar.price : item.base_price;
    setCart((prev) => {
      const idx = prev.findIndex(
        (c) => c.item_id === item._id && c.variant === variantLabel && c.notes === ''
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          item_id: item._id,
          name: item.name,
          variant: variantLabel,
          unit_price: unitPrice,
          qty: 1,
          notes: '',
        },
      ];
    });
    showToast(`Added ${item.name}`);
  };

  const updateCartQty = (idx, delta) => {
    setCart((prev) =>
      prev
        .map((c, i) => (i === idx ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const cartTotal = cart.reduce((s, c) => s + c.unit_price * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  const placeOrder = async () => {
    if (cart.length === 0) return;
    try {
      const { data } = await api.post('/orders', {
        table_id: tableId,
        session_token: sessionToken,
        items: cart,
        ...(coords.lat !== null ? { lat: coords.lat, lon: coords.lon } : {}),
      });
      setActiveOrders((prev) => [data.order, ...prev]);
      setCart([]);
      setCartOpen(false);
      showToast("Got it! Your order is on the kitchen screen. Sit back—we'll update you live.");
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to place order');
    }
  };

  const sendWaiterAlert = async (type) => {
    try {
      await api.post('/guest/call-waiter', {
        tableId,
        sessionToken,
        type,
      });
      const tNum = String(table?.table_number || 0).padStart(2, '0');
      showToast(
        type === 'bill'
          ? 'Bill requested — you can also pay right here via eSewa or Khalti.'
          : `A waiter has been notified for Table #${tNum}.`
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Request failed');
    }
  };

  const handleCheckout = async () => {
    if (!checkoutOrder) return;
    const remaining = Math.max(
      0,
      Math.round((checkoutOrder.total_amount - (checkoutOrder.paid_amount || 0)) * 100) / 100
    );
    const charge = splitAmount ? Number(splitAmount) : remaining;
    setPaying(true);
    try {
      const { data } = await api.post('/payments/checkout', {
        order_id: checkoutOrder._id,
        method: paymentMethod,
        session_token: sessionToken,
        split_amount: splitAmount ? charge : undefined,
      });
      setActiveOrders((prev) =>
        prev.map((o) => (o._id === checkoutOrder._id ? data.order : o))
      );
      setCheckoutOrder(data.order);
      setSplitAmount('');
      if (paymentMethod === 'Cash') {
        showToast('Your waiter has been notified to collect cash at your table.');
      } else if (data.order.status === 'Paid') {
        showToast('Payment received — thank you for dining with us!');
      } else {
        const newRemaining = Math.max(
          0,
          Math.round((data.order.total_amount - (data.order.paid_amount || 0)) * 100) / 100
        );
        showToast(`Paid ${brand.currency} ${charge}. Remaining: ${brand.currency} ${newRemaining}`);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  const reorderItems = (ord) => {
    const next = [];
    for (const it of ord.items || []) {
      const liveItem = menu.find((m) => m._id === it.item_id && m.is_available);
      if (liveItem) {
        const matchedVar = liveItem.variants?.find((v) => v.label === it.variant);
        next.push({
          item_id: liveItem._id,
          name: liveItem.name,
          variant: matchedVar ? matchedVar.label : 'Standard',
          unit_price: matchedVar ? matchedVar.price : liveItem.base_price,
          qty: it.qty,
          notes: it.notes || '',
        });
      }
    }
    if (next.length > 0) {
      setCart((prev) => [...prev, ...next]);
      setCartOpen(true);
      showToast('Added previous items to cart');
    }
  };

  if (sessionState.loading) {
    return (
      <div className="min-h-screen bg-[#FAFAF9] max-w-3xl mx-auto p-4 space-y-4">
        <div className="h-14 rounded-2xl bg-stone-200 animate-pulse" />
        <div className="h-10 rounded-xl bg-stone-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-stone-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!sessionState.valid) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9] p-4">
        <div className="max-w-md w-full bg-white rounded-3xl p-6 shadow-lg border border-red-100 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#1C1917]">Session Ended</h1>
          <p className="text-sm text-stone-600">{sessionState.error}</p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold"
          >
            View All Tables
          </Link>
        </div>
      </div>
    );
  }

  const paddedTable = String(table?.table_number || 0).padStart(2, '0');

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#1C1917] pb-32">
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-[#1C1917] text-white px-4 py-2 rounded-full shadow-lg text-xs font-semibold">
          {toast}
        </div>
      )}

      {socketDisconnected && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-semibold text-center py-1.5 px-4">
          Connection dipped — reconnecting to the kitchen…
        </div>
      )}

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="px-2.5 py-1 rounded-lg bg-[#EA580C] text-white text-xs font-extrabold shrink-0">
              Table #{paddedTable}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-sm sm:text-base text-[#1C1917] truncate leading-tight">
                  {brand.cafe_name}
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-[#059669]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
                  Kitchen is open
                </span>
              </div>
              <p className="text-[11px] text-stone-500 truncate">
                Namaste! You&apos;re ordering from Table #{paddedTable}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setSearchOpen((s) => !s)}
              aria-label="Toggle search"
              className={`p-2 rounded-xl border transition ${
                searchOpen
                  ? 'bg-orange-50 border-[#EA580C] text-[#EA580C]'
                  : 'bg-white border-stone-200 text-stone-600'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Veg-Only Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={vegOnly}
              onClick={() => setVegOnly((v) => !v)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700"
            >
              <span
                className={`w-7 h-4 rounded-full p-0.5 transition flex items-center ${
                  vegOnly ? 'bg-[#059669] justify-end' : 'bg-stone-300 justify-start'
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-white shadow-sm" />
              </span>
              <span className={vegOnly ? 'text-[#059669] font-bold' : ''}>Veg</span>
            </button>

            <button
              onClick={() => sendWaiterAlert('waiter')}
              className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-[#1C1917] text-xs font-semibold flex items-center gap-1"
            >
              <Bell className="w-3.5 h-3.5 text-[#EA580C]" />
              <span className="hidden sm:inline">Call Waiter</span>
            </button>
            <button
              onClick={() => sendWaiterAlert('bill')}
              className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-[#1C1917] text-xs font-semibold flex items-center gap-1"
            >
              <Receipt className="w-3.5 h-3.5 text-[#059669]" />
              <span className="hidden sm:inline">Ask for Bill</span>
            </button>
          </div>
        </div>

        {/* Expandable Search Input */}
        {searchOpen && (
          <div className="max-w-3xl mx-auto px-4 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                autoFocus
                placeholder="Search breads, cakes, momo, coffee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-200 bg-[#FAFAF9] text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 text-stone-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Horizontal Category Pills */}
        <div className="max-w-3xl mx-auto px-4 pb-2.5 flex gap-2 overflow-x-auto no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                category === cat
                  ? 'bg-[#EA580C] text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-4 space-y-5">
        <GuestOrderTracker
          activeOrders={activeOrders}
          statusSteps={STATUS_STEPS}
          statusLabels={STATUS_LABELS}
          brand={brand}
          sessionToken={sessionToken}
          onReorder={reorderItems}
          onPayOrder={setCheckoutOrder}
        />

        {/* Menu Grid */}
        {filteredMenu.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-10 text-center space-y-2">
            <p className="font-bold text-[#1C1917] text-sm">No dishes match your filter</p>
            <button
              onClick={() => {
                setSearch('');
                setCategory('All');
                setVegOnly(false);
              }}
              className="text-xs font-bold text-[#EA580C] hover:underline"
            >
              Show all dishes
            </button>
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredMenu.map((item) => {
              const qtyInCart = getItemCartQty(item._id);
              const hasVariants = item.variants && item.variants.length > 0;
              return (
                <div
                  key={item._id}
                  className={`bg-white rounded-2xl border border-stone-200/90 p-3.5 flex gap-3.5 shadow-sm hover:shadow-md transition ${
                    !item.is_available ? 'opacity-55' : ''
                  }`}
                >
                  {item.image_url && (
                    <img
                      src={resolveAssetUrl(item.image_url)}
                      alt={item.name}
                      className="w-24 h-24 rounded-xl object-cover shrink-0 bg-stone-100"
                    />
                  )}
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-[#1C1917] text-sm leading-snug truncate">
                          {item.name}
                        </h3>
                        <span
                          title={item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}
                          className={`w-3.5 h-3.5 rounded-sm border shrink-0 mt-0.5 flex items-center justify-center ${
                            item.is_veg ? 'border-[#059669]' : 'border-red-600'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_veg ? 'bg-[#059669]' : 'bg-red-600'
                            }`}
                          />
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 line-clamp-2 mt-0.5">
                        {item.description || item.category}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2.5">
                      <span className="font-extrabold text-[#1C1917] text-sm">
                        {brand.currency}{' '}
                        {hasVariants ? `${item.variants[0].price}+` : item.base_price}
                      </span>

                      {!item.is_available ? (
                        <button
                          type="button"
                          disabled
                          className="px-2.5 py-1 rounded-lg bg-stone-100 text-stone-500 text-[11px] font-bold cursor-not-allowed"
                        >
                          Finished for today
                        </button>
                      ) : qtyInCart > 0 && !hasVariants ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openCustomizeModal(item)}
                            aria-label={`Add note for ${item.name}`}
                            className="p-1.5 rounded-lg border border-stone-200 text-stone-500 hover:text-[#EA580C]"
                            title="Add note"
                          >
                            <SlidersHorizontal className="w-3 h-3" />
                          </button>
                          <div className="flex items-center bg-[#EA580C] text-white rounded-xl overflow-hidden shadow-sm">
                            <button
                              onClick={() => handleInlineDecrement(item._id)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="px-2 py-1 hover:bg-orange-700"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2 text-xs font-extrabold">{qtyInCart}</span>
                            <button
                              onClick={() => handleInlineAdd(item)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="px-2 py-1 hover:bg-orange-700"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleInlineAdd(item)}
                          className="px-3.5 py-1.5 rounded-xl bg-orange-50 hover:bg-[#EA580C] text-[#EA580C] hover:text-white border border-orange-200 hover:border-[#EA580C] text-xs font-extrabold flex items-center gap-1 transition"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        )}
      </main>

      {/* Sticky Floating Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-3xl z-30">
          <button
            onClick={() => setCartOpen(true)}
            className="w-full bg-[#1C1917] hover:bg-black text-white rounded-2xl px-5 py-3.5 shadow-2xl flex items-center justify-between transition"
          >
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-[#EA580C]">
                <ShoppingBag className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold text-sm">
                {cartCount} {cartCount === 1 ? 'item' : 'items'} | {brand.currency} {cartTotal}
              </span>
            </div>
            <span className="font-extrabold text-sm text-orange-300 flex items-center gap-1">
              View Cart <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      {/* Customize / Variants Bottom Sheet */}
      {variantModalItem && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#1C1917] text-lg">{variantModalItem.name}</h3>
              <button onClick={() => setVariantModalItem(null)} aria-label="Close item options">
                <X className="w-5 h-5 text-stone-400" />
              </button>
            </div>

            {variantModalItem.variants?.length > 0 && (
              <div>
                <p className="text-xs font-bold text-stone-500 mb-2">Choose Size / Portion</p>
                <div className="grid grid-cols-2 gap-2.5">
                  {variantModalItem.variants.map((v) => (
                    <button
                      key={v.label}
                      onClick={() => setSelectedVariant(v.label)}
                      className={`p-3 rounded-2xl border text-left text-xs font-bold transition ${
                        selectedVariant === v.label
                          ? 'border-[#EA580C] bg-orange-50 text-[#EA580C]'
                          : 'border-stone-200 text-stone-700'
                      }`}
                    >
                      <div>{v.label}</div>
                      <div className="text-sm font-extrabold mt-0.5">
                        {brand.currency} {v.price}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-stone-500 mb-1.5">
                Kitchen Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="Any spice preference or note for the chef?"
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_NOTE_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setItemNotes((prev) =>
                        prev ? (prev.includes(chip) ? prev : `${prev}, ${chip}`) : chip
                      )
                    }
                    className="px-2.5 py-1 rounded-full bg-stone-100 hover:bg-orange-50 hover:text-[#EA580C] text-[11px] font-semibold text-stone-700 transition"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={confirmAddToCart}
              className="w-full py-3.5 rounded-2xl bg-[#EA580C] hover:bg-orange-700 text-white font-bold text-sm transition"
            >
              Add to Cart
            </button>
          </div>
        </div>
      )}

      <GuestCartDrawer
        open={cartOpen}
        cart={cart}
        cartTotal={cartTotal}
        recommendations={recommendations}
        brand={brand}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onQuickAddRecommendation={quickAddRecommendation}
        onPlaceOrder={placeOrder}
      />

      <GuestCheckoutModal
        checkoutOrder={checkoutOrder}
        brand={brand}
        sessionToken={sessionToken}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        splitAmount={splitAmount}
        setSplitAmount={setSplitAmount}
        paying={paying}
        onClose={() => setCheckoutOrder(null)}
        onCheckout={handleCheckout}
      />
    </div>
  );
}
