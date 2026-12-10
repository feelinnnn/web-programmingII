import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const UserSchema = new mongoose.Schema(
  {
    user_id:           String,
    email:             { type: String, required: true, unique: true },
    authProvider:      String, // "local", "google", etc.
    password_hash:     String, // stores bcrypt hash
    display_name:      String,
    role: {
      type:            String,
      enum:            ["user", "admin"],
      default:         "user",
    },
    profile_image_url: String,
    bio:               String,
    sub_namebio:        { type: String, default: "" }, // ex. "Home Cook", "Pastry Chef"
    social_links: {
      instagram:       String,
      facebook:        String,
      twitter:         String,
      tiktok:          String,
      youtube:         String,
    },
    created_at:        { type: Date, default: Date.now },
  },
  {
    collection: "users",
  }
);

// Auto-hash password (skip if already bcrypt-hashed)
UserSchema.pre("save", async function () {
  const user = this as any;
  if (!user.isModified("password_hash") || !user.password_hash) return;
  // bcrypt hashes always start with "$2a$", "$2b$", or "$2y$"
  if (user.password_hash.startsWith("$2")) return;
  user.password_hash = await bcrypt.hash(user.password_hash, 10);
});

// Helper method
UserSchema.methods.comparePassword = async function (plainPassword: string) {
  return bcrypt.compare(plainPassword, this.password_hash);
};

const User = mongoose.models.User || mongoose.model("User", UserSchema);
export default User;