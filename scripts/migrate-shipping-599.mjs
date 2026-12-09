/**
 * Shipping: BC $5.99, every other province $7.99 (safe to re-run).
 * Usage: node --env-file=.env.local scripts/migrate-shipping-599.mjs
 */
import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
const db = mongoose.connection.db;
const col = db.collection("shippingsettings");
const before = await col.findOne({ key: "shipping" });
console.log("before:", JSON.stringify({ mode: before?.mode, flat: before?.flatShippingRate, zones: before?.zones, free: before?.freeShippingThreshold }));
await col.updateOne(
  { key: "shipping" },
  { $set: { mode: "zone", flatShippingRate: 7.99, zones: [{ name: "British Columbia", provinces: ["BC"], rate: 5.99 }], updatedAt: new Date() } },
);
const after = await col.findOne({ key: "shipping" });
console.log("after:", JSON.stringify({ mode: after.mode, flat: after.flatShippingRate, zones: after.zones, free: after.freeShippingThreshold }));
let pages = 0;
for (const doc of await db.collection("pagecontents").find({}).toArray()) {
  const json = JSON.stringify(doc.data ?? {});
  const next = json.replaceAll("$6.99 within British Columbia and $8.99", "$5.99 within British Columbia and $7.99");
  if (next === json) continue;
  await db.collection("pagecontents").updateOne({ _id: doc._id }, { $set: { data: JSON.parse(next), updatedAt: new Date() } });
  pages++;
}
console.log("pages updated:", pages);
await mongoose.disconnect();
