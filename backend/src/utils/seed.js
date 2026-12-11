const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Service = require('../models/Service');
const Booking = require('../models/Booking');

const SEED_CATEGORIES = [
  {
    name: 'Home Appliance Repair',
    icon: 'snowflake',
    description: 'AC, refrigerator, washing machine, and microwave diagnostics and repair.',
  },
  {
    name: 'Plumbing',
    icon: 'droplets',
    description: 'Leak detection, pipe repair, drain unclogging, and fixture installation.',
  },
  {
    name: 'Electrical',
    icon: 'zap',
    description: 'Circuit breakers, wiring, smart switches, lighting, and power troubleshooting.',
  },
  {
    name: 'Home Cleaning',
    icon: 'sparkles',
    description: 'Deep home sanitization, carpet steam cleaning, and move-in cleaning.',
  },
  {
    name: 'IT & Tech Support',
    icon: 'laptop',
    description: 'Wi-Fi optimization, PC tune-ups, smart home setup, and troubleshooting.',
  },
  {
    name: 'Auto Care',
    icon: 'car',
    description: 'Mobile car detailing, battery replacement, and pre-trip inspections.',
  },
];

async function runSeed() {
  if (!env.mongodbUri) {
    console.error('MONGODB_URI is required to run the seed script.');
    process.exit(1);
  }

  await connectDB();
  console.log('[Seed] Connected to MongoDB. Seeding categories, users, services, and bookings...');

  await Category.deleteMany({ slug: null });

  for (const cat of SEED_CATEGORIES) {
    const existing = await Category.findOne({ name: cat.name });
    if (!existing) {
      await Category.create(cat);
    }
  }

  const demoPassword = 'Password123!';

  const usersToSeed = [
    {
      name: 'System Admin',
      email: 'admin@smartbooking.com',
      password: demoPassword,
      role: 'admin',
      phone: '+1-555-0100',
    },
    {
      name: 'Alex Rivera',
      email: 'customer@smartbooking.com',
      password: demoPassword,
      role: 'customer',
      phone: '+1-555-0101',
    },
    {
      name: 'Marcus Vance',
      email: 'provider.hvac@smartbooking.com',
      password: demoPassword,
      role: 'provider',
      phone: '+1-555-0201',
      specialty: 'HVAC & Home Appliances',
    },
    {
      name: 'Elena Rostova',
      email: 'provider.home@smartbooking.com',
      password: demoPassword,
      role: 'provider',
      phone: '+1-555-0202',
      specialty: 'Plumbing, Electrical & Cleaning',
    },
    {
      name: 'Devon Brooks',
      email: 'provider.tech@smartbooking.com',
      password: demoPassword,
      role: 'provider',
      phone: '+1-555-0203',
      specialty: 'IT Support & Auto Care',
    },
  ];

  const userMap = {};
  for (const u of usersToSeed) {
    let existing = await User.findOne({ email: u.email });
    if (!existing) {
      existing = await User.create(u);
    }
    userMap[u.email] = existing;
  }

  const hvacProvider = userMap['provider.hvac@smartbooking.com'];
  const homeProvider = userMap['provider.home@smartbooking.com'];
  const techProvider = userMap['provider.tech@smartbooking.com'];
  const customer = userMap['customer@smartbooking.com'];

  const seedServices = [
    {
      serviceName: 'AC Repair',
      category: 'Home Appliance Repair',
      description: 'Complete air conditioner diagnostics, refrigerant check, coil cleaning, and cooling restoration.',
      price: 89,
      duration: 90,
      availability: true,
      providerId: hvacProvider._id,
    },
    {
      serviceName: 'Refrigerator Diagnostics & Repair',
      category: 'Home Appliance Repair',
      description: 'Fix thermostat faults, compressor cooling issues, and door seal leaks for all fridge models.',
      price: 75,
      duration: 60,
      availability: true,
      providerId: hvacProvider._id,
    },
    {
      serviceName: 'Washing Machine Service',
      category: 'Home Appliance Repair',
      description: 'Resolve drum spin failures, drainage blockages, and unusual vibration issues.',
      price: 70,
      duration: 60,
      availability: true,
      providerId: hvacProvider._id,
    },
    {
      serviceName: 'Emergency Pipe & Leak Repair',
      category: 'Plumbing',
      description: 'Rapid leak isolation, pipe joint sealing, and faucet/sink valve replacement.',
      price: 85,
      duration: 60,
      availability: true,
      providerId: homeProvider._id,
    },
    {
      serviceName: 'Drain Unclogging & Hydro-Jetting',
      category: 'Plumbing',
      description: 'Clear stubborn kitchen, shower, and main drain blockages safely.',
      price: 65,
      duration: 45,
      availability: true,
      providerId: homeProvider._id,
    },
    {
      serviceName: 'Electrical Panel & Wiring Inspection',
      category: 'Electrical',
      description: 'Troubleshoot tripping breakers, faulty outlets, and install smart switches or surge protection.',
      price: 95,
      duration: 90,
      availability: true,
      providerId: homeProvider._id,
    },
    {
      serviceName: 'Deep Home Cleaning & Sanitization',
      category: 'Home Cleaning',
      description: 'Top-to-bottom residential deep clean covering kitchen, baths, floors, and high-touch surfaces.',
      price: 120,
      duration: 180,
      availability: true,
      providerId: homeProvider._id,
    },
    {
      serviceName: 'Home Wi-Fi & Smart Device Setup',
      category: 'IT & Tech Support',
      description: 'Eliminate dead zones, configure mesh routers, and connect smart home hubs securely.',
      price: 60,
      duration: 60,
      availability: true,
      providerId: techProvider._id,
    },
    {
      serviceName: 'Laptop & PC Performance Tune-Up',
      category: 'IT & Tech Support',
      description: 'Malware removal, OS optimization, thermal paste check, and hardware diagnostics.',
      price: 55,
      duration: 60,
      availability: true,
      providerId: techProvider._id,
    },
    {
      serviceName: 'Mobile Car Battery & Detailing',
      category: 'Auto Care',
      description: 'On-site battery health test, replacement assistance, and full interior/exterior detailing.',
      price: 110,
      duration: 120,
      availability: true,
      providerId: techProvider._id,
    },
  ];

  const createdServices = [];
  for (const svc of seedServices) {
    let existing = await Service.findOne({ serviceName: svc.serviceName });
    if (!existing) {
      existing = await Service.create(svc);
    }
    createdServices.push(existing);
  }

  const existingBookings = await Booking.countDocuments();
  if (existingBookings === 0 && createdServices.length >= 2) {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const dayAfter = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

    await Booking.create([
      {
        customerId: customer._id,
        providerId: hvacProvider._id,
        serviceId: createdServices[0]._id,
        appointmentDate: tomorrow,
        appointmentTime: '10:00',
        customerDescription: 'Living room split AC blows warm air after 10 minutes.',
        aiRecommendation: {
          category: 'Home Appliance Repair',
          problem: 'Air conditioner cooling issue',
          reason: 'Suitable for diagnosing and fixing cooling problems',
          source: 'fallback',
        },
        status: 'Confirmed',
        statusHistory: [
          { status: 'Pending', changedBy: customer._id, note: 'Initial booking' },
          { status: 'Confirmed', changedBy: hvacProvider._id, note: 'Confirmed by technician' },
        ],
      },
      {
        customerId: customer._id,
        providerId: homeProvider._id,
        serviceId: createdServices[3]._id,
        appointmentDate: dayAfter,
        appointmentTime: '14:00',
        customerDescription: 'Slow drip under the kitchen sink trap.',
        status: 'Pending',
        statusHistory: [{ status: 'Pending', changedBy: customer._id, note: 'Initial booking' }],
      },
    ]);
  }

  console.log('[Seed] Seed complete!');
  console.log('Demo Credentials (password: Password123!):');
  console.log('  Admin:    admin@smartbooking.com');
  console.log('  Customer: customer@smartbooking.com');
  console.log('  Provider: provider.hvac@smartbooking.com');

  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
