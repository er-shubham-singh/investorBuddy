import "./globals.css";
import AnalyticsTracker from "@/components/analytics/AnalyticsTracker";
import AuthFetchBootstrap from "@/components/auth/AuthFetchBootstrap";
import FeedbackWidget from "@/components/feedback/FeedbackWidget";
import PushPermissionPrompt from "@/components/notifications/PushPermissionPrompt";
import ToastProvider from "@/components/ui/ToastProvider";

const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "";

export const metadata = {
  title: "Investor Ally",
  description: "Where startups meet the right investors.",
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
