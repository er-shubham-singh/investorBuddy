import Link from "next/link";
import TiltIcon from "@/components/ui/TiltIcon";

export default function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-5 py-14 md:px-8">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-blue-600 via-indigo-500 to-teal-400 p-[2px] shadow-sm">
                <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-slate-900">
                  <TiltIcon iconName="Building2" size={15} className="text-indigo-700" />
                </span>
              </span>
              <p className="vuronix-gradient-text font-extrabold tracking-tight">INVESTORS BUDDY</p>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-500">
              Global venture discovery uniting Recoz Innovations portfolio companies and independent startups worldwide across MVP, In-Market, and Multi-Round growth stages.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Marketplace</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/startups" className="hover:text-indigo-600">All Startups</Link>
              <Link href="/startups?originType=recoz" className="hover:text-indigo-600">Recoz Innovations</Link>
              <Link href="/startups?lifecycleStage=MVP" className="hover:text-indigo-600">MVP Stage Deals</Link>
              <Link href="/startups?lifecycleStage=Multi-Round+Funded" className="hover:text-indigo-600">Multi-Round Winners</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Ecosystem</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/investors" className="hover:text-indigo-600">Global Investors</Link>
              <Link href="/submit-startup" className="hover:text-indigo-600">Register Startup</Link>
              <Link href="/co-founders" className="hover:text-indigo-600">Find Co-Founder</Link>
              <Link href="/about" className="hover:text-indigo-600">About Recoz & IB</Link>
              <Link href="/contact" className="font-medium text-indigo-600 hover:underline">Contact Us</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Dedicated Panels</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
              <Link href="/investor-panel" className="hover:text-indigo-600">Investor Panel</Link>
              <Link href="/founder-panel" className="hover:text-indigo-600">Founder Panel</Link>
              <Link href="/cofounder-panel" className="hover:text-indigo-600">Co-Founder Panel</Link>
              <Link href="/recoz-panel" className="hover:text-indigo-600">Recoz Studio Panel</Link>
              <Link href="/admin" className="hover:text-indigo-600">Admin Console</Link>
            </div>
          </div>
        </div>
        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-400 sm:flex-row">
          <span>© 2026 Investors Buddy · Powered by Recoz Innovations.</span>
          <span>Open to global investors & external founders worldwide.</span>
        </div>
      </div>
    </footer>
  );
}
