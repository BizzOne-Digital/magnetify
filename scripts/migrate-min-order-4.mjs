/**
 * Minimum order 6 -> 4 on every product, and in any saved FAQ copy (safe to re-run).
 * Usage: node --env-file=.env.local scripts/migrate-min-order-4.mjs
 */
import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
const db = mongoose.connection.db;
const before = await db.collection("products").find({}, { projection: { slug: 1, minOrder: 1 } }).toArray();
console.log("before:", before.map((p) => `${p.slug}=${p.minOrder}`).join(", "));
const r = await db.collection("products").updateMany({ minOrder: 6 }, { $set: { minOrder: 4, updatedAt: new Date() } });
console.log("products updated:", r.modifiedCount);
let pages = 0;
for (const doc of await db.collection("pagecontents").find({}).toArray()) {
  const json = JSON.stringify(doc.data ?? {});
  const next = json.replaceAll("(minimum 6 of either)", "(minimum 4 of either)").replaceAll("a minimum of 6 per design set", "a minimum of 4 per design set");
  if (next === json) continue;
  await db.collection("pagecontents").updateOne({ _id: doc._id }, { $set: { data: JSON.parse(next), updatedAt: new Date() } });
  pages++;
}
console.log("pages updated:", pages);
await mongoose.disconnect();
