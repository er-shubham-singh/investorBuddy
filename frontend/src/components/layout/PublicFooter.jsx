import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";

export default function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px] shadow-sm">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                  <TiltIcon iconName="Building2" size={15} className="text-indigo-700" />
                </span>
              </span>
              <p className="vuronix-gradient-text font-extrabold tracking-tight">INVESTOR ALLY</p>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-500">
              Independent venture discovery and bidding platform connecting ambitious startups across Pre-Seed, Seed, and growth stages with verified investors.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Marketplace</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/startups" className="hover:text-indigo-600">All Projects</Link>
              <Link href="/investors" className="hover:text-indigo-600">Investors</Link>
              <Link href="/submit-startup" className="hover:text-indigo-600">Add Project</Link>
              <Link href="/my-projects" className="hover:text-indigo-600">My Projects</Link>
              <Link href="/pricing" className="hover:text-indigo-600">Pricing</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Company</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/about" className="hover:text-indigo-600">About Us</Link>
              <Link href="/services" className="hover:text-indigo-600">Services</Link>
              <Link href="/partners" className="hover:text-indigo-600">Clients &amp; Partners</Link>
              <Link href="/careers" className="hover:text-indigo-600">Careers</Link>
              <Link href="/contact" className="font-medium text-indigo-600 hover:underline">Contact Us</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Resources</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/blog" className="hover:text-indigo-600">Blog &amp; Insights</Link>
              <Link href="/testimonials" className="hover:text-indigo-600">Testimonials</Link>
              <Link href="/faqs" className="hover:text-indigo-600">FAQs</Link>
              <Link href="/privacy" className="hover:text-indigo-600">Privacy Policy</Link>
              <Link href="/terms" className="hover:text-indigo-600">Terms of Service</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Account</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/login" className="hover:text-indigo-600">Sign In</Link>
              <Link href="/register" className="hover:text-indigo-600">Create Account</Link>
              <Link href="/user-panel" className="hover:text-indigo-600">Startup Panel</Link>
              <Link href="/investor-panel" className="hover:text-indigo-600">Investor Panel</Link>
              <Link href="/admin" className="hover:text-indigo-600">Admin Console</Link>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-400 sm:flex-row">
          <span>© 2026 Investor Ally. All rights reserved.</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-slate-700">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-slate-700">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
