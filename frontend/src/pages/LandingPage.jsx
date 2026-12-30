import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  ShieldCheck,
  PlugZap,
  BarChart3,
  Bell,
  Building2,
  Check,
  Terminal,
  Database,
  Layers,
  Sparkles,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const FEATURES = [
  {
    icon: PlugZap,
    title: 'Native MCP Server',
    description:
      'Connect your own Claude subscription directly to RenewalRadar via remote Streamable HTTP MCP with OAuth 2.1 or Bearer tokens.',
  },
  {
    icon: CalendarClock,
    title: 'Renewal & Deadline Radar',
    description:
      'Track renewal dates, cancellation windows, and billing cycles in one calendar before surprise auto-charges hit your card.',
  },
  {
    icon: BarChart3,
    title: 'Real-Time Spend Analytics',
    description:
      'Normalize monthly, quarterly, half-yearly, and annual contracts into clear recurring cost and vendor concentration charts.',
  },
  {
    icon: Bell,
    title: 'Always-On Reminders',
    description:
      'Background schedulers monitor upcoming renewals and cancellation deadlines even when Claude is closed.',
  },
  {
    icon: Building2,
    title: 'Vendor Directory',
    description:
      'Group subscriptions by vendor to spot overlapping tools, review upcoming commitments, and negotiate better renewals.',
  },
  {
    icon: ShieldCheck,
    title: 'Zero AI Inside',
    description:
      'No hidden LLM fees, no prompt data sent to third-party APIs. RenewalRadar is pure deterministic SaaS infrastructure.',
  },
];

const PLANS = [
  {
    name: 'Starter',
    price: 'Free',
    cadence: 'forever',
    description: 'Perfect for freelancers and solo founders getting organized.',
    features: ['Up to 5 contracts', 'Basic renewal tracking', 'Remote MCP connectivity', 'Dashboard & calendar'],
    cta: 'Start Free',
    highlight: false,
  },
  {
    name: 'Pro',
    price: '₹499',
    cadence: '/month',
    description: 'Built for growing startups and lean finance teams.',
    features: [
      'Up to 100 contracts',
      'Advanced spend analytics',
      'Automated renewal reminders',
      'Vendor management directory',
      'Full 9-tool MCP server access',
    ],
    cta: 'Get Started with Pro',
    highlight: true,
  },
  {
    name: 'Business',
    price: '₹1,499',
    cadence: '/month',
    description: 'For agencies and multi-team organizations scaling SaaS spend.',
    features: [
      'Unlimited contracts',
      'Team access & governance',
      'Advanced reporting & exports',
      'Priority support',
      'OAuth 2.1 + API token management',
    ],
    cta: 'Start Business Trial',
    highlight: false,
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition">Features</a>
            <a href="#how-it-works" className="hover:text-slate-900 transition">How MCP Works</a>
            <a href="#benefits" className="hover:text-slate-900 transition">Benefits</a>
            <a href="#pricing" className="hover:text-slate-900 transition">Pricing</a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary py-2">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-slate-900 px-3 py-2">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-slate-50 via-white to-white">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(79,70,229,0.08),_transparent_55%)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-20 lg:pt-28 lg:pb-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 mb-6">
              <PlugZap className="h-3.5 w-3.5" />
              MCP-Powered Contract & Subscription Management
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.1]">
              Your contracts. Your control.{' '}
              <span className="bg-gradient-to-r from-indigo-600 to-slate-900 bg-clip-text text-transparent">
                Zero missed renewals.
              </span>
            </h1>
            <p className="mt-6 text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
              RenewalRadar centralizes every SaaS subscription, vendor contract, and cancellation deadline in a real
              database — and connects directly to your own Claude subscription through the Model Context Protocol.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <Link to={user ? '/dashboard' : '/register'} className="btn-primary px-6 py-3 text-base w-full sm:w-auto">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how-it-works" className="btn-secondary px-6 py-3 text-base w-full sm:w-auto">
                See How It Works
              </a>
            </div>
            <p className="mt-4 text-xs font-medium text-slate-500">
              Demo ready with sample contracts • Zero AI API costs inside • Bring your own Claude
            </p>
          </div>

          {/* Preview card */}
          <div className="mx-auto mt-14 max-w-5xl rounded-2xl border border-slate-200 bg-white p-2 shadow-elevated">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-5 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-center">
                <div className="lg:col-span-2 rounded-xl bg-slate-900 p-5 text-white shadow-sm">
                  <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300 mb-3">
                    <Terminal className="h-3.5 w-3.5" />
                    Claude → RenewalRadar MCP
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed font-mono bg-slate-800/80 rounded-lg p-3 border border-slate-700">
                    “Add AWS Cloud Hosting for ₹12,000/month renewing 15 Feb 2027 under Cloud Infrastructure.”
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-xs text-emerald-400 font-medium">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Tool executed: add_contract → Saved to MongoDB Atlas
                  </div>
                </div>

                <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Active Contracts</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">8</p>
                    <p className="mt-1 text-xs text-emerald-600 font-medium">All synced live</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Monthly Spend</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">₹47,767</p>
                    <p className="mt-1 text-xs text-slate-500">Normalized MRR</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Renewals (30d)</p>
                    <p className="mt-2 text-2xl font-bold text-amber-600">5</p>
                    <p className="mt-1 text-xs text-slate-500">Alerts active</p>
                  </div>
                  <div className="sm:col-span-3 rounded-xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">AWS Cloud Hosting</p>
                      <p className="text-xs text-slate-500">Cloud Infrastructure • Renews 15 Feb 2027</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900">₹12,000/mo</p>
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        Active
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Platform Features</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Everything finance teams need to stay ahead of renewals
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Purpose-built SaaS infrastructure for tracking recurring obligations, vendor spend, and contract deadlines.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, description }) => (
              <div key={title} className="card p-6 transition hover:border-indigo-200 hover:shadow-elevated">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How MCP Works */}
      <section id="how-it-works" className="py-20 bg-slate-50 border-y border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Bring Your Own Claude</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">How RenewalRadar + MCP Works</h2>
            <p className="mt-3 text-base text-slate-600">
              Claude handles natural language reasoning. RenewalRadar stores your data, validates every request, and
              tracks every deadline reliably.
            </p>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                icon: Sparkles,
                title: 'Ask Claude Naturally',
                desc: 'Type a request in your own Claude app to add, update, list, or audit contracts.',
              },
              {
                step: '02',
                icon: PlugZap,
                title: 'MCP Tool Call',
                desc: 'Claude discovers and invokes RenewalRadar tools over secure Streamable HTTP MCP.',
              },
              {
                step: '03',
                icon: Database,
                title: 'MongoDB Persistence',
                desc: 'Our backend validates ownership, updates MongoDB Atlas, and logs an activity record.',
              },
              {
                step: '04',
                icon: Layers,
                title: 'Live Dashboard & Alerts',
                desc: 'View, edit, chart, and receive reminders in RenewalRadar — even when Claude is closed.',
              },
            ].map(({ step, icon: Icon, title, desc }) => (
              <div key={step} className="relative rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <span className="text-xs font-extrabold tracking-widest text-indigo-600">{step}</span>
                <div className="mt-3 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Business Benefits */}
      <section id="benefits" className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Why RenewalRadar</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Built for capital-efficient startups & agencies
            </h2>
            <p className="mt-4 text-base text-slate-600 leading-relaxed">
              Stop discovering forgotten annual renewals on your bank statement. RenewalRadar eliminates accidental
              auto-renewals while keeping your AI costs at exactly zero.
            </p>
            <ul className="mt-6 space-y-3.5 text-sm text-slate-700">
              {[
                'Zero AI inference costs — customers bring their own Claude subscription.',
                'Isolated per-user data with OAuth 2.1 + hashed Bearer API tokens.',
                'Full audit log showing whether changes came from Web or Claude MCP.',
                'Works seamlessly on desktop and mobile with responsive tables & calendars.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-900 p-8 text-white shadow-elevated">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-indigo-300">9 Ready-to-Use MCP Tools</h3>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
              {[
                'add_contract',
                'list_contracts',
                'get_contract',
                'update_contract',
                'delete_contract',
                'get_upcoming_renewals',
                'get_spending_summary',
                'add_reminder',
                'list_reminders',
              ].map((tool) => (
                <div
                  key={tool}
                  className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-indigo-200 flex items-center gap-2"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {tool}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Simple Pricing</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              Predictable infrastructure pricing
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Start free. Upgrade as your SaaS stack grows. No per-token AI markups ever.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-1 lg:grid-cols-3 gap-6">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-7 flex flex-col ${
                  plan.highlight
                    ? 'border-2 border-indigo-600 bg-white shadow-elevated relative'
                    : 'border border-slate-200 bg-white shadow-card'
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-6 rounded-full bg-indigo-600 px-3 py-0.5 text-xs font-semibold text-white">
                    Most Popular
                  </span>
                )}
                <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{plan.description}</p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-extrabold tracking-tight text-slate-900">{plan.price}</span>
                  <span className="text-sm font-medium text-slate-500">{plan.cadence}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-slate-700 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className={`mt-7 w-full ${plan.highlight ? 'btn-primary' : 'btn-secondary'}`}
                >
                  {plan.cta}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-xs text-slate-500">
            Never miss a renewal. Never waste money. Built for Volopay Product & Tech Assignment.
          </p>
          <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
            <Link to="/login" className="hover:text-slate-900">Sign in</Link>
            <Link to="/register" className="hover:text-slate-900">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
