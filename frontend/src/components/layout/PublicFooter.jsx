import Link from "next/link";

export default function PublicFooter() {
  return (
    <footer className="ia-forest-footer border-t border-[#d7dec9] bg-[#eef1e8] text-[#1d352c]">
      <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center">
              <img
                src="/IALogo.png"
                alt="Investor Ally"
                className="h-12 w-auto rounded-lg bg-white/95 object-contain px-2 py-1 shadow-xs"
              />
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-6 text-[#445c52]">
              Independent venture discovery, investor bidding, and expert consultancy platform connecting startups across every stage with verified capital.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0a2e24]">Marketplace</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-[#445c52]">
              <Link href="/startups" className="transition hover:text-[#0a2e24]">Explore Startup</Link>
              <Link href="/investors" className="transition hover:text-[#0a2e24]">Explore Investors</Link>
              <Link href="/founders" className="transition hover:text-[#0a2e24]">Explore Founder</Link>
              <Link href="/co-founders" className="transition hover:text-[#0a2e24]">My Co-Founder</Link>
              <Link href="/consultancy" className="transition hover:text-[#0a2e24]">Explore Consultants</Link>
              <Link href="/courses" className="transition hover:text-[#0a2e24]">Courses</Link>
              <Link href="/events" className="transition hover:text-[#0a2e24]">Networking Events</Link>
              <Link href="/consultancy-panel" className="transition hover:text-[#0a2e24]">Consultants Dashboard</Link>
              <Link href="/submit-startup" className="transition hover:text-[#0a2e24]">Add Project</Link>
              <Link href="/my-projects" className="transition hover:text-[#0a2e24]">My Projects</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0a2e24]">Company</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-[#445c52]">
              <Link href="/about" className="transition hover:text-[#0a2e24]">About Us</Link>
              <Link href="/services" className="transition hover:text-[#0a2e24]">Services</Link>
              <Link href="/partners" className="transition hover:text-[#0a2e24]">Clients &amp; Partners</Link>
              <Link href="/careers" className="transition hover:text-[#0a2e24]">Careers</Link>
              <Link href="/contact" className="font-medium text-[#123c30] hover:underline">Contact Us</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0a2e24]">Resources</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-[#445c52]">
              <Link href="/blog" className="transition hover:text-[#0a2e24]">Blog &amp; Insights</Link>
              <Link href="/testimonials" className="transition hover:text-[#0a2e24]">Testimonials</Link>
              <Link href="/faqs" className="transition hover:text-[#0a2e24]">FAQs</Link>
              <Link href="/privacy" className="transition hover:text-[#0a2e24]">Privacy Policy</Link>
              <Link href="/terms" className="transition hover:text-[#0a2e24]">Terms of Service</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0a2e24]">Account</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-[#445c52]">
              <Link href="/login" className="transition hover:text-[#0a2e24]">Sign In</Link>
              <Link href="/register" className="transition hover:text-[#0a2e24]">Create Account</Link>
              <Link href="/user-panel" className="transition hover:text-[#0a2e24]">Startup Panel</Link>
              <Link href="/investor-panel" className="transition hover:text-[#0a2e24]">Investor Panel</Link>
              <Link href="/consultancy-panel" className="transition hover:text-[#0a2e24]">Consultants Dashboard</Link>
              <Link href="/admin" className="transition hover:text-[#0a2e24]">Admin Console</Link>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-[#d7dec9] pt-6 text-xs text-[#546d62] sm:flex-row">
          <span>© 2026 Investor Ally. All rights reserved.</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-[#0a2e24]">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-[#0a2e24]">Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
