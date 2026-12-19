import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";

export default function AboutPage() {
  return (
    <main>
      <PublicNav />
      <section className="mx-auto max-w-5xl px-5 py-16 md:px-8 md:py-24">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700">
          <TiltIcon iconName="Clock" size={15} className="text-slate-900" /> About Investors Buddy × Recoz Innovations
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950 md:text-5xl">
          One global platform uniting Recoz Innovations startups and independent founders worldwide.
        </h1>
        <p className="mt-6 text-lg leading-8 text-slate-600">
          Investors Buddy was built with a clear mission: bring together every startup incubated inside <strong>Recoz Innovations</strong> and open the doors to ambitious <strong>external startups</strong> across the globe so worldwide investors can discover, evaluate, and fund ventures at every stage of maturity.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {[
            ["Rocket", "MVP & Early Builders", "Startups validating prototypes and initial pilots gain visibility to early angels and studio partners."],
            ["TrendingUp", "In-Market Startups", "Live products with paying customers and measurable MoM traction raise Pre-Seed and Seed capital."],
            ["Award", "Multi-Round Leaders", "Proven ventures that have closed 2–3+ prior funding rounds access institutional Series A/B global investors."],
          ].map(([icon, title, copy], idx) => (
            <TiltCard3D key={title} intensity={9} lift={-6} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-emerald-300 hover:shadow-xl">
              <div className="card-3d-depth">
                <TiltIcon iconName={icon} variant={idx === 1 ? "emerald" : "orb"} float size={20} className="h-12 w-12" />
                <h2 className="mt-5 text-lg font-semibold text-slate-950">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{copy}</p>
              </div>
            </TiltCard3D>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link href="/startups" className="rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white">
            Explore Startups
          </Link>
          <Link href="/submit-startup" className="rounded-full border border-slate-300 px-6 py-3 text-sm font-semibold text-slate-800">
            Register Your Startup
          </Link>
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
