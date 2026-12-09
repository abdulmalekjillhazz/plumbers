import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://reviewgrin.vercel.app").replace(
  /\/+$/,
  ""
);

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: "ReviewGrin — Google Review Management, AI Replies & Live Client Chat",
  description:
    "Collect verified Google reviews, draft privacy-safe AI replies, send review invitations, and connect customers with service providers via live chat and encrypted video.",
  keywords: [
    "Google review management",
    "Google Business Profile software",
    "AI review reply generator",
    "dental reputation management",
    "service provider live chat",
    "ReviewGrin",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "ReviewGrin — Google Review Management, AI Replies & Live Client Chat",
    description:
      "Manage verified Google reviews, draft compliant AI responses, and connect with customers via real-time chat.",
    url: SITE_URL,
    siteName: "ReviewGrin",
    type: "website",
    images: [{ url: "/logo-256.png", width: 256, height: 256, alt: "ReviewGrin Logo" }],
  },
  twitter: {
    card: "summary",
    title: "ReviewGrin — Google Review Management & Live Chat",
    description:
      "Collect verified Google reviews, write thoughtful AI replies, and chat live with customers.",
    images: ["/logo-256.png"],
  },
  verification: {
    google: "6UOyMQimyUrZyh3pDdWochUcxxG1NugbpEQmo1mERPE",
  },
  icons: {
    icon: [
      { url: "/logo-light.svg", type: "image/svg+xml" },
      { url: "/logo-32.png", sizes: "32x32", type: "image/png" },
      { url: "/logo-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/logo-256.png", sizes: "256x256", type: "image/png" }],
  },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem("reviewgrin_theme");
                if (theme === "dark" || (!theme && window.matchMedia("(prefers-color-scheme: dark)").matches)) {
                  document.documentElement.classList.add("dark");
                } else {
                  document.documentElement.classList.remove("dark");
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col font-sans" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
