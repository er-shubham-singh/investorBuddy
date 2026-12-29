import "./globals.css";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import AuthFetchBootstrap from "@/components/auth/AuthFetchBootstrap";
import FeedbackWidget from "@/components/feedback/FeedbackWidget";
import PushPermissionPrompt from "@/components/notifications/PushPermissionPrompt";
import ToastProvider from "@/components/ui/ToastProvider";

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "";
const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL && !/localhost|127\.0\.0\.1/i.test(process.env.NEXT_PUBLIC_SITE_URL)
    ? process.env.NEXT_PUBLIC_SITE_URL
    : "https://www.investorally.cv"
).replace(/\/+$/, "");

export const viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};

export const metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Investor Ally — Where startups meet the right investors",
    template: "%s | Investor Ally",
  },
  description:
    "Connect with verified startups, 2,480+ global investors, AI angels, YC founders, and 1-on-1 expert consultants on Investor Ally.",
  applicationName: "Investor Ally",
  keywords: [
    "Investor Ally",
    "startups",
    "investors",
    "venture capital",
    "angel investors",
    "YC founders",
    "startup consultancy",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteUrl,
    siteName: "Investor Ally",
    title: "Investor Ally — Where startups meet the right investors",
    description:
      "Connect with verified startups, 2,480+ global investors, AI angels, YC founders, and 1-on-1 expert consultants.",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Investor Ally — Where startups meet the right investors",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Investor Ally — Where startups meet the right investors",
    description:
      "Connect with verified startups, 2,480+ global investors, AI angels, YC founders, and 1-on-1 expert consultants.",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: [{ url: "/IAIcon.png", type: "image/png", sizes: "512x512" }],
    shortcut: ["/IAIcon.png"],
    apple: [{ url: "/IAIcon.png", sizes: "512x512" }],
  },
  ...(googleVerification ? { verification: { google: googleVerification } } : {}),
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <AuthFetchBootstrap />
        <AnalyticsTracker />
        {children}
        <FeedbackWidget />
        <PushPermissionPrompt />
        <ToastProvider />
      </body>
    </html>
  );
}
