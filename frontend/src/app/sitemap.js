export default function sitemap() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://investorally.cv").replace(/\/+$/, "");
  const now = new Date();
  const routes = [
    "",
    "/startups",
    "/investors",
    "/consultancy",
    "/pricing",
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
  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: route === "" || route === "/startups" || route === "/blog" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : route === "/startups" || route === "/investors" ? 0.9 : 0.7,
  }));
}
