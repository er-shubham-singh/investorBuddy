export default function robots() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://investorally.cv").replace(/\/+$/, "");
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/dashboard", "/user-panel", "/my-projects", "/verify-email", "/api/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
