// Zero-dependency overlap-guarded cron job that auto-notifies selected user categories
// when a scheduled blog article reaches its `publishAt` date/time.

const CmsItem = require("../models/CmsItem");
const { broadcastToAllUsers } = require("./notifications");

let timer = null;
let running = false;

async function tickScheduledBlogs() {
  if (running) return;
  running = true;
  try {
    const now = new Date();
    const due = await CmsItem.find({
      collectionType: "blog",
      isPublished: true,
      notifyOnPublish: true,
      notifiedAt: null,
      publishAt: { $ne: null, $lte: now },
    })
      .select("_id title slug description category notifyCategories")
      .limit(10)
      .lean();

    for (const post of due) {
      // Atomic claim so a post can never notify twice even across retries
      const claimed = await CmsItem.findOneAndUpdate(
        { _id: post._id, notifiedAt: null },
        { $set: { notifiedAt: now } },
        { returnDocument: "after" },
      );
      if (!claimed) continue;

      const cats = Array.isArray(post.notifyCategories) && post.notifyCategories.length
        ? post.notifyCategories
        : ["all"];
      if (cats.includes("none")) continue;

      await broadcastToAllUsers({
        title: `New Article: ${post.title}`,
        message: post.description || `A new ${post.category || "insights"} article is now live on Investor Ally.`,
        link: `/blog/${post.slug}`,
        targetCategories: cats,
        meta: { kind: "new_blog", blogId: String(post._id), tag: `blog-${post._id}` },
      }).catch((err) => console.error("[blogCron] broadcast error:", err.message));
    }
  } catch (err) {
    console.error("[blogCron] tick failed:", err.message);
  } finally {
    running = false;
  }
}

function startBlogCron(intervalMs = 60 * 1000) {
  if (timer) return;
  tickScheduledBlogs().catch(() => {});
  timer = setInterval(tickScheduledBlogs, intervalMs);
  if (typeof timer.unref === "function") timer.unref();
  console.log(`Blog scheduler cron started (every ${Math.round(intervalMs / 1000)}s)`);
}

function stopBlogCron() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}

module.exports = { startBlogCron, stopBlogCron, tickScheduledBlogs };
