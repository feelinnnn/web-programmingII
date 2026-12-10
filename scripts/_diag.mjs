import mongoose from "mongoose";
const URI = "mongodb://admin:1234@ac-1u4y1fe-shard-00-00.1tewcq3.mongodb.net:27017,ac-1u4y1fe-shard-00-01.1tewcq3.mongodb.net:27017,ac-1u4y1fe-shard-00-02.1tewcq3.mongodb.net:27017/Cookcult?authSource=admin&tls=true";
await mongoose.connect(URI);

const users = await mongoose.connection.db.collection("users").find({}).toArray();
const byUserId = new Map();
const byId = new Map();
for (const u of users) {
  if (u.user_id) byUserId.set(String(u.user_id), u);
  byId.set(u._id.toString(), u);
}

const posts = await mongoose.connection.db.collection("posts").find({}).toArray();
console.log("total posts:", posts.length);

// For each post, determine who can "edit" it according to the PATCH logic:
// matchedUserId = userDoc.user_id (userDoc resolved by user_id then _id)
console.log("\n=== POST -> OWNER RESOLUTION ===");
for (const p of posts) {
  const pu = p.post?.user_id;
  const owner = byUserId.get(String(pu)) || byId.get(String(pu));
  const ownerLabel = owner
    ? `${owner.email} (authProvider=${owner.authProvider}, user_id=${owner.user_id}, _id=${owner._id})`
    : `NO-OWNER-FOUND (post.user_id=${JSON.stringify(pu)})`;
  console.log(`${p._id} | user_id=${JSON.stringify(pu)} | content=${JSON.stringify((p.post?.content||'').slice(0,24))} | -> ${ownerLabel}`);
}

// List local users and their _id/user_id
console.log("\n=== LOCAL USERS ===");
for (const u of users) {
  if (u.authProvider === "local") {
    console.log(`${u.email} | _id=${u._id} | user_id=${u.user_id}`);
  }
}

await mongoose.disconnect();
