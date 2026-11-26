/**
 * Ship to all of Canada: BC $6.99, every other province $8.99 (safe to re-run).
 * Usage: node --env-file=.env.local scripts/migrate-shipping-provinces.mjs
 */
import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
const col = mongoose.connection.db.collection("shippingsettings");
const before = await col.findOne({ key: "shipping" });
console.log("before:", JSON.stringify({ mode: before?.mode, flat: before?.flatShippingRate, zones: before?.zones, allowed: before?.allowedProvinces, notice: before?.shippingNotice, free: before?.freeShippingThreshold }));
await col.updateOne(
  { key: "shipping" },
  {
    $set: {
      mode: "zone",
      flatShippingRate: 8.99,
      zones: [{ name: "British Columbia", provinces: ["BC"], rate: 6.99 }],
      allowedProvinces: [],
      shippingNotice: "",
      updatedAt: new Date(),
    },
  },
  { upsert: true },
);
const after = await col.findOne({ key: "shipping" });
console.log("after:", JSON.stringify({ mode: after.mode, flat: after.flatShippingRate, zones: after.zones, allowed: after.allowedProvinces, notice: after.shippingNotice }));
await mongoose.disconnect();
