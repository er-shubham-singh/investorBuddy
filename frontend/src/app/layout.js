import "./globals.css";
import ToastProvider from "@/components/ui/ToastProvider";

export const metadata = {
  title: "Investors Buddy",
  description: "Where startups meet the right investors.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        {children}
        <ToastProvider />
      </body>
    </html>
  );
}
