import mongoose from 'mongoose';

// One shared connection per process (also reused across warm serverless invocations).
let cached = globalThis.__mongoose;
if (!cached) cached = globalThis.__mongoose = { conn: null, promise: null };

let memoryServer;

// Connections per API process: 5 suits a serverless function; the VPS sets DB_POOL_SIZE=10.
export function poolSize(env = process.env) {
  const n = parseInt(env.DB_POOL_SIZE, 10);
  return n > 0 ? n : 5;
}

async function open() {
  let uri = process.env.MONGODB_URI;
  if (process.env.USE_MEMORY_DB === '1') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('isha_leads');
    console.log('Using in-memory MongoDB (data is lost when the server stops)');
  }
  if (!uri) throw new Error('MONGODB_URI is not set');
  // dbName is set here so the connection string doesn't need to include it.
  const connection = await mongoose.connect(uri, { dbName: 'isha_leads', maxPoolSize: poolSize(), serverSelectionTimeoutMS: 8000 });
  await upgradeLeadStatuses();
  if (memoryServer) await seedMemoryAdmin();
  return connection;
}

// "Follow-up" was split into three stages: leads saved before that are at the first one.
// Safe to run on every start; updatedAt is left alone because nobody edited the lead.
async function upgradeLeadStatuses() {
  const { default: Lead, FOLLOW_UPS } = await import('./models/Lead.js');
  await Lead.updateMany({ status: 'Follow-up' }, { status: FOLLOW_UPS[0] }, { timestamps: false });
}

export async function connectDB() {
  if (cached.conn) return cached.conn;
  // Set before anything is awaited, so two callers at once share one connection.
  cached.promise ||= open();
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }
  return cached.conn;
}

// The in-memory database starts empty each run, so create the seed admin automatically.
async function seedMemoryAdmin() {
  const { SEED_ADMIN_NAME = 'Admin', SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD } = process.env;
  if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PASSWORD) return;
  const [{ default: bcrypt }, { default: User }] = await Promise.all([import('bcryptjs'), import('./models/User.js')]);
  const email = SEED_ADMIN_EMAIL.toLowerCase();
  if (await User.exists({ email })) return;
  const admin = await User.create({ name: SEED_ADMIN_NAME, email, passwordHash: await bcrypt.hash(SEED_ADMIN_PASSWORD, 10), role: 'admin' });
  console.log(`Dev admin created: ${email}`);
  const demoCount = parseInt(process.env.DEMO_LEADS, 10);
  if (demoCount > 0) await seedDemoLeads(admin, demoCount, bcrypt);
}

// Local testing only: fill the in-memory database with fake leads (DEMO_LEADS=5000).
async function seedDemoLeads(admin, count, bcrypt) {
  const [{ default: User }, { default: Lead, LEAD_STATUSES }] = await Promise.all([import('./models/User.js'), import('./models/Lead.js')]);
  const hash = await bcrypt.hash('staff123', 10);
  const names = ['Ravi Shetty', 'Priya Rao', 'Kiran Kumar', 'Anil Pai'];
  const staff = await User.insertMany(names.map((n) => ({ name: n, email: `${n.split(' ')[0].toLowerCase()}@isha.local`, passwordHash: hash, role: 'staff' })));
  const creators = [...staff, admin];
  const first = ['Suresh', 'Lakshmi', 'Mahesh', 'Deepa', 'Ganesh', 'Kavya', 'Prakash', 'Sunita', 'Naveen', 'Asha'];
  const areas = ['Udupi', 'Manipal', 'Mangaluru', 'Kundapura', 'Karkala', 'Brahmavar', 'Surathkal', 'Padubidri'];
  const now = Date.now();
  const docs = Array.from({ length: count }, (_, i) => ({
    ownerName: `${first[i % first.length]} ${String.fromCharCode(65 + (i % 26))}.`,
    phone: String(9000000000 + ((i * 7919) % 999999999)),
    address: `${(i % 200) + 1}, ${['MG Road', 'Temple Street', 'Beach Road', 'Station Road'][i % 4]}, ${areas[i % areas.length]}`,
    status: LEAD_STATUSES[i % LEAD_STATUSES.length],
    remarks: i % 2 ? 'Wants lighting and curtain automation' : '',
    // Every third demo lead has no area, like leads saved before the Area field existed.
    area: i % 3 === 2 ? '' : areas[i % areas.length],
    createdBy: creators[i % creators.length]._id,
    createdAt: new Date(now - i * 3600_000),
  }));
  await Lead.insertMany(docs);
  console.log(`Demo data: ${count} leads, staff logins ${staff.map((s) => s.email).join(', ')} (password staff123)`);
}
