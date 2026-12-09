const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://reviewgrin.vercel.app").replace(
  /\/+$/,
  ""
);

export default function sitemap() {
  const lastModified = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/faq`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/privacy`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/terms`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/login`, lastModified, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/register`, lastModified, changeFrequency: "monthly", priority: 0.6 },
  ];
}
