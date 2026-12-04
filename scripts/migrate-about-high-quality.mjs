/**
 * Adds "high quality" to the About intro in any saved page content (safe to re-run).
 * Usage: node --env-file=.env.local scripts/migrate-about-high-quality.mjs
 */
import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
const col = mongoose.connection.db.collection("pagecontents");
let n = 0;
for (const doc of await col.find({}).toArray()) {
  const json = JSON.stringify(doc.data ?? {});
  if (!json.includes("small, durable keepsakes")) continue;
  const data = JSON.parse(json.replaceAll("small, durable keepsakes", "small, high quality, durable keepsakes"));
  await col.updateOne({ _id: doc._id }, { $set: { data, updatedAt: new Date() } });
  console.log("updated", doc.key);
  n++;
}
console.log("done,", n, "updated");
await mongoose.disconnect();
