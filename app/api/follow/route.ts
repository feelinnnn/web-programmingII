import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/mongodb";
import Follow from "@/models/Follow";
import User from "@/models/User";

async function resolveUserId(rawId: string): Promise<string | null> {
  if (!rawId || rawId === "null" || rawId === "undefined") return null;
  try {
    const isValid = /^[0-9a-fA-F]{24}$/.test(rawId);
    const user = isValid
      ? (await User.findById(rawId).lean() || await User.findOne({ user_id: rawId }).lean())
      : (await User.findOne({ user_id: rawId }).lean() || await User.findById(rawId).lean());
    return user ? (user.user_id || user._id.toString()) : null;
  } catch {
    return null;
  }
}

// POST /api/follow — toggle follow/unfollow
export async function POST(req: NextRequest) {
  try {
    await dbConnect();
    const { followerUserId, followingUserId } = await req.json();

    if (!followerUserId || !followingUserId) {
      return NextResponse.json(
        { errors: [{ status: "400", title: "Bad Request", detail: "Missing followerUserId or followingUserId" }] },
        { status: 400 }
      );
    }

    // Resolve both IDs to user_id format
    const fid = await resolveUserId(followerUserId);
    const tid = await resolveUserId(followingUserId);

    if (!fid || !tid) {
      return NextResponse.json(
        { errors: [{ status: "400", title: "Bad Request", detail: "Invalid user ID" }] },
        { status: 400 }
      );
    }

    // Prevent self-follow
    if (fid === tid) {
      return NextResponse.json(
        { errors: [{ status: "400", title: "Bad Request", detail: "Cannot follow yourself" }] },
        { status: 400 }
      );
    }

    const existing = await Follow.findOne({
      "comment.follower_user_id": fid,
      "comment.following_user_id": tid
    });

    if (existing) {
      // Unfollow
      await Follow.deleteOne({ _id: existing._id });
      return NextResponse.json({
        data: { isFollowing: false, message: "Unfollowed" }
      });
    }

    // Follow
    await Follow.create({
      comment: {
        follow_id: crypto.randomUUID(),
        follower_user_id: fid,
        following_user_id: tid,
        created_at: new Date()
      }
    });

    return NextResponse.json(
      { data: { isFollowing: true, message: "Followed" } },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { errors: [{ detail: error.message }] },
      { status: 500 }
    );
  }
}

// GET /api/follow?listFollowing=USER_ID — list all users this user follows
// GET /api/follow?followerUserId=&followingUserId= — check if following
export async function GET(req: NextRequest) {
  try {
    await dbConnect();
    const { searchParams } = new URL(req.url);
    const listFollowing = searchParams.get("listFollowing");
    const followerUserId = searchParams.get("followerUserId");
    const followingUserId = searchParams.get("followingUserId");

    // List all followed users
    if (listFollowing) {
      const fid = await resolveUserId(listFollowing);
      if (!fid) return NextResponse.json({ data: [] });

      const follows = await Follow.find({ "comment.follower_user_id": fid }).lean();
      const followedIds = follows.map(f => f.comment.following_user_id);

      // Look up user details (by user_id first, then fall back to _id for local users)
      const users = await User.find({ user_id: { $in: followedIds } }).lean();
      const foundUserIds = new Set(users.map((u: any) => u.user_id));
      const missingIds = followedIds.filter(id => id && !foundUserIds.has(id));
      for (const mid of missingIds) {
        if (/^[0-9a-fA-F]{24}$/.test(mid)) {
          try {
            const u = await User.findById(mid).lean();
            if (u) users.push(u);
          } catch {}
        }
      }

      const userMap = new Map();
      users.forEach((u: any) => {
        if (u.user_id) userMap.set(u.user_id, u);
        userMap.set(u._id.toString(), u);
      });

      const result = follows.map(f => {
        const u = userMap.get(f.comment.following_user_id);
        return {
          followId: f._id,
          userId: f.comment.following_user_id,
          displayName: u?.display_name || "Unknown",
          profileImageUrl: u?.profile_image_url || "/avatar/Avatar.png",
          sub_namebio: u?.sub_namebio || "",
        };
      });

      return NextResponse.json({ data: result });
    }

    // Check single follow status
    if (!followerUserId || !followingUserId) {
      return NextResponse.json({ data: { isFollowing: false } });
    }

    const fid = await resolveUserId(followerUserId);
    const tid = await resolveUserId(followingUserId);

    const existing = await Follow.findOne({
      "comment.follower_user_id": fid,
      "comment.following_user_id": tid
    });

    return NextResponse.json({
      data: { isFollowing: !!existing }
    });
  } catch (error: any) {
    return NextResponse.json(
      { errors: [{ detail: error.message }] },
      { status: 500 }
    );
  }
}
