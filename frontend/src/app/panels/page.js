import Link from "next/link";
import PublicNav from "@/components/layout/PublicNav";
import PublicFooter from "@/components/layout/PublicFooter";
import TiltIcon from "@/components/ui/TiltIcon";
import TiltCard3D from "@/components/ui/TiltCard3D";

const panels = [
  {
    title: "Investor Panel",
    href: "/investor-panel",
    icon: "CircleDollarSign",
    variant: "emerald",
    badge: "Bids & Portfolio",
    description: "Track your active bids, confirmed investments, portfolio stage allocation in ₹ INR, and place bids on verified projects.",
  },
  {
    title: "Add a Project",
    href: "/submit-startup",
    icon: "Rocket",
    variant: "orb",
    badge: "Project Studio",
    description: "Submit your project with a thumbnail image, live website URL, leadership team, tags, and funding target for admin verification.",
  },
  {
    title: "My Projects",
    href: "/my-projects",
    icon: "FolderKanban",
    variant: "emerald",
    badge: "Owner & Team",
    description: "View all projects you added or joined as a team member, check admin approval status, and edit details anytime.",
  },
  {
    title: "Admin Console",
    href: "/admin",
    icon: "ShieldCheck",
    variant: "orb",
    badge: "Approvals & Control",
    description: "Verify new submissions, inspect before/after user edits, manage project stages, bid states, users, and analytics.",
  },
  {
    title: "Project Marketplace",
    href: "/startups",
    icon: "Globe2",
    variant: "glass",
    badge: "Public Discovery",
    description: "Explore live investment deals across Pre-Seed, Seed, and Multi-Round stages open for investor bidding.",
  },
  {
    title: "Investors Directory",
    href: "/investors",
    icon: "Users",
    variant: "glass",
    badge: "Network",
    description: "Discover active angels, VC firms, family offices, and syndicates backing projects on Investors Buddy.",
  },
];

export default function PanelsHubPage() {
  return (
    <main className="min-h-screen bg-slate-50">
      <PublicNav />
      <section className="relative overflow-hidden border-b border-slate-200 bg-white py-16">
        <div className="hero-grid absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-7xl px-5 text-center md:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50/80 px-4 py-1.5 text-xs font-semibold text-indigo-700">
            <TiltIcon iconName="LayoutDashboard" size={14} /> Workspaces
          </span>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-950 md:text-5xl">
            Every workflow has a <span className="vuronix-gradient-text">dedicated workspace.</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600">
            Jump directly into the Investor Panel, Add Project Studio, My Projects, Marketplace, or Admin Console.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-14 md:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {panels.map((panel) => (
            <TiltCard3D
              key={panel.title}
              intensity={8}
              lift={-6}
              className="vuronix-surface rounded-3xl border border-slate-200 bg-white p-6 shadow-sm hover:border-indigo-300 hover:shadow-xl"
            >
              <Link href={panel.href} className="card-3d-depth flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <TiltIcon iconName={panel.icon} variant={panel.variant} float size={20} className="h-12 w-12" />
                    <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700">
                      {panel.badge}
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-semibold text-slate-950">{panel.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{panel.description}</p>
                </div>
                <div className="mt-6 flex items-center gap-1.5 text-sm font-semibold text-indigo-600">
                  Open {panel.title} <TiltIcon iconName="ArrowRight" size={15} />
                </div>
              </Link>
            </TiltCard3D>
          ))}
        </div>
      </section>
      <PublicFooter />
    </main>
  );
}
