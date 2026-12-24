import "./globals.css";
import AuthFetchBootstrap from "@/components/auth/AuthFetchBootstrap";
import PushPermissionPrompt from "@/components/notifications/PushPermissionPrompt";
import ToastProvider from "@/components/ui/ToastProvider";

export const metadata = {
  title: "Investor Ally",
  description: "Where startups meet the right investors.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <AuthFetchBootstrap />
        {children}
        <PushPermissionPrompt />
        <ToastProvider />
      </body>
    </html>
  );
}
