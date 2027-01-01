require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('./config/db');
const User = require('./models/User');
const MenuItem = require('./models/MenuItem');
const Table = require('./models/Table');
const Order = require('./models/Order');
const Payment = require('./models/Payment');
const Settings = require('./models/Settings');
const { generateSessionToken } = require('./services/securityService');
const { generateQR } = require('./services/qrService');

async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !force) {
    return { skipped: true };
  }

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      MenuItem.deleteMany({}),
      Table.deleteMany({}),
      Order.deleteMany({}),
      Payment.deleteMany({}),
      Settings.deleteMany({}),
    ]);
  }

  // 0. Seed Default Brand Settings
  await Settings.findOneAndUpdate(
    { key: 'default' },
    {
      $setOnInsert: {
        key: 'default',
        cafe_name: 'Harman Live Bakery',
        tagline: 'Live Cakes, Fresh Breads & Café • Bhaktapur',
        address: 'Kaushaltar–Balkot Road, Bhaktapur',
        phone: '+977 985-1060246',
        pan_vat: 'PAN 601234567',
        currency: 'NPR',
        primary_color: '#1B365D',
        accent_color: '#2C5E7A',
      },
    },
    { upsert: true, new: true }
  );

  // 1. Seed Staff
  const isProd = process.env.NODE_ENV === 'production';
  const adminPass = process.env.SEED_ADMIN_PASSWORD || (isProd ? '' : 'admin123');
  const kitchenPass = process.env.SEED_KITCHEN_PASSWORD || (isProd ? '' : 'kitchen123');
  const waiterPass = process.env.SEED_WAITER_PASSWORD || (isProd ? '' : 'waiter123');

  if (!adminPass || !kitchenPass || !waiterPass) {
    throw new Error(
      'In production, SEED_ADMIN_PASSWORD, SEED_KITCHEN_PASSWORD, and SEED_WAITER_PASSWORD must be set to seed the database.'
    );
  }

  const [adminHash, kitchenHash, waiterHash] = await Promise.all([
    bcrypt.hash(adminPass, 10),
    bcrypt.hash(kitchenPass, 10),
    bcrypt.hash(waiterPass, 10),
  ]);

  await User.insertMany([
    { name: 'Suman Shrestha', email: 'admin@smartqr.com', password_hash: adminHash, role: 'Admin', active: true },
    { name: 'Ramesh Dai', email: 'kitchen@smartqr.com', password_hash: kitchenHash, role: 'Kitchen', active: true },
    { name: 'Bikash', email: 'waiter@smartqr.com', password_hash: waiterHash, role: 'Waiter', active: true },
  ]);

  // 2. Seed Menu Items (Herman Live Bakery, Balkot + Café Kitchen, NPR)
  const menuItems = await MenuItem.insertMany([
    // Breads & Rolls
    {
      name: 'Milk Bread',
      category: 'Breads & Rolls',
      base_price: 80,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Soft freshly baked daily white milk bread loaf.',
      image_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Brown Bread',
      category: 'Breads & Rolls',
      base_price: 90,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Wholesome whole-wheat brown loaf baked fresh every morning.',
      image_url: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Multi-Grain Bread',
      category: 'Breads & Rolls',
      base_price: 200,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Hearty loaf topped with oats, flax, and sesame seeds.',
      image_url: 'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Garlic Bread',
      category: 'Breads & Rolls',
      base_price: 220,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Warm toasted loaf brushed with herb garlic butter.',
      image_url: 'https://images.unsplash.com/photo-1619535860434-ba1d8fa12536?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'French Baguette',
      category: 'Breads & Rolls',
      base_price: 160,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Crisp golden crust with an airy, tender crumb.',
      image_url: 'https://images.unsplash.com/photo-1597079910443-60c43fc4f729?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Sesame Roll',
      category: 'Breads & Rolls',
      base_price: 60,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Light golden bakery roll finished with toasted sesame.',
      image_url: 'https://images.unsplash.com/photo-1608198093002-ad4e005484ec?auto=format&fit=crop&w=600&q=80',
    },

    // Cakes & Pastries
    {
      name: 'Black Forest Cake',
      category: 'Cakes & Pastries',
      base_price: 140,
      variants: [
        { label: 'Slice', price: 140 },
        { label: '1 Pound', price: 850 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Classic chocolate sponge layered with whipped cream and cherries.',
      image_url: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'White Forest Cake',
      category: 'Cakes & Pastries',
      base_price: 140,
      variants: [
        { label: 'Slice', price: 140 },
        { label: '1 Pound', price: 850 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Vanilla sponge with white chocolate shavings and fresh cream.',
      image_url: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Chocolate Truffle Cake',
      category: 'Cakes & Pastries',
      base_price: 170,
      variants: [
        { label: 'Slice', price: 170 },
        { label: '1 Pound', price: 1050 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Rich dark chocolate ganache over moist cocoa sponge.',
      image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Red Velvet Cake',
      category: 'Cakes & Pastries',
      base_price: 180,
      variants: [
        { label: 'Slice', price: 180 },
        { label: '1 Pound', price: 1100 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Velvety cocoa sponge paired with smooth cream cheese frosting.',
      image_url: 'https://images.unsplash.com/photo-1586788680434-30d324b2d46f?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Blueberry Cheesecake',
      category: 'Cakes & Pastries',
      base_price: 220,
      variants: [
        { label: 'Slice', price: 220 },
        { label: '1 Pound', price: 1300 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Creamy baked cheesecake topped with blueberry compote.',
      image_url: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Swiss Roll',
      category: 'Cakes & Pastries',
      base_price: 110,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Light rolled sponge filled with vanilla cream.',
      image_url: 'https://images.unsplash.com/photo-1558301211-0d8c8ddee6ec?auto=format&fit=crop&w=600&q=80',
    },

    // Bakery Bites
    {
      name: 'Butter Croissant',
      category: 'Bakery Bites',
      base_price: 120,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Flaky, golden-brown French-style butter pastry.',
      image_url: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Chicken Puff Patty',
      category: 'Bakery Bites',
      base_price: 95,
      variants: [],
      is_veg: false,
      is_available: true,
      description: 'Crisp puff pastry stuffed with spiced minced chicken.',
      image_url: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Veg Puff Patty',
      category: 'Bakery Bites',
      base_price: 75,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Flaky pastry filled with spiced potato and peas.',
      image_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Chicken Burger',
      category: 'Bakery Bites',
      base_price: 160,
      variants: [],
      is_veg: false,
      is_available: true,
      description: 'Fresh sesame bun with crispy chicken patty, lettuce, and house mayo.',
      image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
    },

    // Café & Kitchen
    {
      name: 'Chicken Momo',
      category: 'Café & Kitchen',
      base_price: 220,
      variants: [
        { label: 'Half', price: 140 },
        { label: 'Full', price: 220 },
      ],
      is_veg: false,
      is_available: true,
      description: 'Juicy steamed dumplings served with house-roasted tomato achar.',
      image_url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Veg Momo',
      category: 'Café & Kitchen',
      base_price: 180,
      variants: [
        { label: 'Half', price: 110 },
        { label: 'Full', price: 180 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Fresh cabbage, paneer & herb dumplings served with tomato sesame chutney.',
      image_url: 'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Veg Chowmein',
      category: 'Café & Kitchen',
      base_price: 160,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Wok-tossed Nepali style noodles with crisp vegetables and soy-garlic.',
      image_url: 'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Buff Sekuwa',
      category: 'Café & Kitchen',
      base_price: 320,
      variants: [],
      is_veg: false,
      is_available: true,
      description: 'Charcoal-grilled spiced buff with beaten rice & pickled radish.',
      image_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Thakali Khana Set',
      category: 'Café & Kitchen',
      base_price: 450,
      variants: [
        { label: 'Veg', price: 380 },
        { label: 'Chicken', price: 450 },
      ],
      is_veg: false,
      is_available: true,
      description: 'Traditional Mustang platter with jimbu dal, basmati rice, gundruk, & achar.',
      image_url: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Paneer Chili',
      category: 'Café & Kitchen',
      base_price: 280,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Crispy cottage cheese tossed with bell peppers, onions, and chili sauce.',
      image_url: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Masala Chiya',
      category: 'Beverages',
      base_price: 60,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Slow-brewed milk tea with cardamom & fresh ginger.',
      image_url: 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Cappuccino',
      category: 'Beverages',
      base_price: 140,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Freshly pulled espresso topped with velvety steamed milk foam.',
      image_url: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Cold Coffee',
      category: 'Beverages',
      base_price: 150,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Chilled espresso blended with creamy milk and ice.',
      image_url: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Coke',
      category: 'Beverages',
      base_price: 80,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Chilled 250ml Coca-Cola glass bottle.',
      image_url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Café Latte',
      category: 'Beverages',
      base_price: 160,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Smooth double-shot espresso poured over silky steamed milk.',
      image_url: 'https://images.unsplash.com/photo-1541167760496-1628856ab772?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Iced Americano',
      category: 'Beverages',
      base_price: 130,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Bold espresso shots over chilled water and ice.',
      image_url: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Caramel Macchiato',
      category: 'Beverages',
      base_price: 190,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Espresso layered with steamed milk and rich caramel drizzle.',
      image_url: 'https://images.unsplash.com/photo-1485808191679-5f86510681a2?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Oreo Milkshake',
      category: 'Beverages',
      base_price: 210,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Thick vanilla ice-cream shake blended with crushed Oreo cookies.',
      image_url: 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Fresh Lemon Mint Cooler',
      category: 'Beverages',
      base_price: 110,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Zesty fresh lime muddled with garden mint leaves and soda.',
      image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80',
    },

    // Pizzas
    {
      name: 'Margherita Pizza',
      category: 'Pizzas',
      base_price: 350,
      variants: [
        { label: 'Medium (8")', price: 350 },
        { label: 'Large (12")', price: 580 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Wood-fired crust topped with San Marzano style tomato sauce, mozzarella & basil.',
      image_url: 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Chicken Tikka Pizza',
      category: 'Pizzas',
      base_price: 450,
      variants: [
        { label: 'Medium (8")', price: 450 },
        { label: 'Large (12")', price: 720 },
      ],
      is_veg: false,
      is_available: true,
      description: 'Spiced tandoori chicken, red onions, capsicum & melted mozzarella.',
      image_url: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Mushroom & Cheese Pizza',
      category: 'Pizzas',
      base_price: 400,
      variants: [
        { label: 'Medium (8")', price: 400 },
        { label: 'Large (12")', price: 650 },
      ],
      is_veg: true,
      is_available: true,
      description: 'Garlic-sautéed button mushrooms, olives & double mozzarella.',
      image_url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
    },

    // Burgers & Sandwiches
    {
      name: 'Crispy Chicken Burger',
      category: 'Burgers & Sandwiches',
      base_price: 260,
      variants: [
        { label: 'Single', price: 260 },
        { label: 'With Fries', price: 340 },
      ],
      is_veg: false,
      is_available: true,
      description: 'Golden crunchy chicken fillet with slaw and house garlic mayo in a brioche bun.',
      image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Double Cheese Buff Burger',
      category: 'Burgers & Sandwiches',
      base_price: 290,
      variants: [
        { label: 'Single', price: 290 },
        { label: 'With Fries', price: 370 },
      ],
      is_veg: false,
      is_available: true,
      description: 'Juicy double buff patty with melted cheddar, caramelized onions & pickles.',
      image_url: 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Veg Club Sandwich',
      category: 'Burgers & Sandwiches',
      base_price: 210,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Triple-decker toasted sandwich with grilled paneer, lettuce, tomato & cheese.',
      image_url: 'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=600&q=80',
    },

    // Bakery Treats
    {
      name: 'Walnut Chocolate Brownie',
      category: 'Cakes & Pastries',
      base_price: 150,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Fudgy dark chocolate brownie baked with roasted walnuts.',
      image_url: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=600&q=80',
    },
    {
      name: 'Blueberry Muffin',
      category: 'Cakes & Pastries',
      base_price: 120,
      variants: [],
      is_veg: true,
      is_available: true,
      description: 'Soft bakery muffin bursting with wild blueberries and sugar crumble.',
      image_url: 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?auto=format&fit=crop&w=600&q=80',
    },
  ]);

  const byName = Object.fromEntries(menuItems.map((m) => [m.name, m]));

  // 3. Seed Tables 1 to 8
  const tables = [];
  for (let num = 1; num <= 8; num += 1) {
    const token = generateSessionToken();
    const table = new Table({
      table_number: num,
      session_token: token,
      status: 'Free',
    });
    table.qr_code_url = await generateQR(num, table._id.toString(), token);
    await table.save();
    tables.push(table);
  }

  // 4. Seed 18 Historical Paid Orders (Bakery + Café pairings)
  const combos = [
    ['Chicken Momo', 'Coke', 'Veg Chowmein'],
    ['Chicken Momo', 'Coke'],
    ['Chicken Momo', 'Coke', 'Veg Chowmein'],
    ['Chicken Momo', 'Coke'],
    ['Chicken Momo', 'Veg Chowmein'],
    ['Chicken Momo', 'Coke', 'Masala Chiya'],
    ['Chicken Momo', 'Coke'],
    ['Black Forest Cake', 'Cold Coffee'],
    ['Butter Croissant', 'Cappuccino'],
    ['Chicken Puff Patty', 'Masala Chiya'],
    ['Blueberry Cheesecake', 'Cappuccino'],
    ['Chicken Burger', 'Coke'],
    ['Red Velvet Cake', 'Cold Coffee'],
    ['Milk Bread', 'Butter Croissant', 'Masala Chiya'],
    ['Thakali Khana Set', 'Coke'],
    ['Buff Sekuwa', 'Coke', 'Chicken Momo'],
    ['Veg Momo', 'Masala Chiya'],
    ['Paneer Chili', 'Veg Chowmein', 'Cold Coffee'],
  ];

  const now = Date.now();
  const methods = ['eSewa', 'Khalti', 'Cash'];

  for (let i = 0; i < combos.length; i += 1) {
    const combo = combos[i];
    const table = tables[i % tables.length];
    const daysAgo = i < 4 ? 0 : (i % 6) + 1;
    const createdAt = new Date(now - daysAgo * 86400000 - (i + 1) * 1800000);
    const preparingAt = new Date(createdAt.getTime() + 2 * 60000);
    const readyAt = new Date(createdAt.getTime() + 12 * 60000);

    const items = combo.map((dishName) => {
      const m = byName[dishName];
      const variant = m.variants && m.variants.length > 0 ? m.variants[m.variants.length - 1] : null;
      return {
        item_id: m._id,
        name: m.name,
        variant: variant ? variant.label : 'Standard',
        qty: 1,
        unit_price: variant ? variant.price : m.base_price,
        notes: '',
      };
    });

    const totalAmount = items.reduce((s, it) => s + it.unit_price * it.qty, 0);
    const order = await Order.create({
      order_code: `ORD-${101 + i}`,
      table_id: table._id,
      session_token: `hist-${i}`,
      items,
      status: 'Paid',
      total_amount: totalAmount,
      created_at: createdAt,
      preparing_at: preparingAt,
      ready_at: readyAt,
    });

    await Payment.create({
      order_id: order._id,
      table_id: table._id,
      method: methods[i % methods.length],
      amount: totalAmount,
      status: 'Verified',
      transaction_ref: `SEED-${1000 + i}`,
      paid_at: readyAt,
    });
  }

  return {
    skipped: false,
    users: 3,
    menuItems: menuItems.length,
    tables: tables.length,
    orders: combos.length,
  };
}

if (require.main === module) {
  connectDB()
    .then(() => seedDatabase({ force: true }))
    .then((res) => {
      console.log('Seed completed:', res);
      return disconnectDB();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
