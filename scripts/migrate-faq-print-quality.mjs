/**
 * Adds the "best print quality" FAQ to any saved home/pricing FAQ list (safe to re-run).
 * Usage: node --env-file=.env.local scripts/migrate-faq-print-quality.mjs
 */
import mongoose from "mongoose";

const FAQ = {
  q: "How do I get the best print quality?",
  a: "For best results, please upload bright and clear photos. Well-lit, in-focus photos taken straight from your phone camera print sharp and vivid. Avoid dark, blurry, screenshot or heavily zoomed-in photos.",
};
await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
const col = mongoose.connection.db.collection("pagecontents");
for (const doc of await col.find({ "data.faqs": { $exists: true } }).toArray()) {
  const faqs = doc.data.faqs ?? [];
  if (faqs.some((f) => f.q === FAQ.q)) { console.log(doc.key, "already has it"); continue; }
  faqs.splice(Math.min(1, faqs.length), 0, FAQ);
  await col.updateOne({ _id: doc._id }, { $set: { "data.faqs": faqs, updatedAt: new Date() } });
  console.log(doc.key, "added");
}
console.log("done");
await mongoose.disconnect();
