import { API_URL } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.investorally.cv").replace(/\/+$/, "");
  const now = new Date();
  const staticRoutes = [
    "",
    "/startups",
    "/investors",
    "/founders",
    "/consultancy",
    "/courses",
    "/events",
    "/about",
    "/services",
    "/blog",
    "/careers",
    "/contact",
    "/partners",
    "/testimonials",
    "/faqs",
    "/privacy",
    "/terms",
  ];

  const entries = staticRoutes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/startups" || route === "/blog" || route === "/events" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route === "/startups" || route === "/investors" || route === "/blog" ? 0.9 : 0.7,
  }));

  try {
    const res = await fetch(`${API_URL}/cms/items/blog`, { cache: "no-store" });
    if (res.ok) {
      const payload = await res.json();
      const posts = payload?.data?.items || [];
      for (const post of posts) {
        if (!post?.slug) continue;
        entries.push({
          url: `${siteUrl}/blog/${post.slug}`,
          lastModified: post.publishAt ? new Date(post.publishAt) : post.updatedAt ? new Date(post.updatedAt) : now,
          changeFrequency: "weekly",
          priority: 0.8,
        });
      }
    }
  } catch {
    // Keep static sitemap entries even if backend is transiently unreachable
  }

  return entries;
}
