const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://reviewgrin.vercel.app").replace(
  /\/+$/,
  ""
);

export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/privacy", "/terms", "/faq", "/login", "/register"],
        disallow: ["/dashboard", "/admin", "/chat", "/auth", "/api", "/review"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
