import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    icon: Bot,
    title: 'AI-Powered Service Matching',
    description:
      'Describe your issue in plain English—our AI classifies your problem and matches you with verified services in seconds.',
  },
  {
    icon: CalendarCheck2,
    title: 'Conflict-Free Slot Booking',
    description:
      'Real-time provider availability and slot locking prevent double bookings and eliminate scheduling friction.',
  },
  {
    icon: ShieldCheck,
    title: 'End-to-End Status Tracking',
    description:
      'Track every request from Pending through Confirmed, In Progress, and Completed across dedicated role dashboards.',
  },
];

const SAMPLE_CATEGORIES = [
  'Home Appliance Repair',
  'Plumbing',
  'Electrical',
  'Home Cleaning',
  'IT & Tech Support',
  'Auto Care',
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();

  const dashboardRoute =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'provider'
      ? '/provider'
      : '/dashboard';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Bot className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">ServiSphere AI</span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <Link to="/services" className="hover:text-brand-600">
              Services
            </Link>
            <a href="#features" className="hover:text-brand-600">
              How It Works
            </a>
            <a href="#categories" className="hover:text-brand-600">
              Categories
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link to={dashboardRoute} className="btn-primary">
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">
                  Sign In
                </Link>
                <Link to="/register" className="btn-primary">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50/70 via-white to-white py-20 sm:py-28">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-xs font-semibold text-brand-700">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Driven Smart Service Booking Platform
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Describe your problem.{' '}
              <span className="text-brand-600">Book the right expert</span> in seconds.
            </h1>
            <p className="mt-6 text-lg leading-relaxed text-slate-600">
              From AC repairs and plumbing emergencies to IT support and deep cleaning—ServiSphere
              uses AI classification to recommend the exact service you need and guarantees
              conflict-free appointment scheduling.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                to={isAuthenticated ? '/ai-assistant' : '/register'}
                className="btn-primary px-6 py-3 text-base"
              >
                <Bot className="h-5 w-5" />
                Try AI Assistant
              </Link>
              <Link to="/services" className="btn-secondary px-6 py-3 text-base">
                Browse Services
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-sm text-slate-500">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                Verified Professionals
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-brand-500" />
                Real-Time Slot Availability
              </span>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/50">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
                  <Bot className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">AI Service Advisor</p>
                  <p className="text-xs text-slate-500">Instant request classification</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                Catalog Verified
              </span>
            </div>

            <div className="space-y-4">
              <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-600 px-4 py-3 text-sm text-white">
                "My AC is not cooling properly and blows warm air."
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="mb-2 flex flex-wrap gap-2">
                  <span className="rounded-md bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-800">
                    Category: Home Appliance Repair
                  </span>
                </div>
                <p className="text-xs font-medium text-slate-500">
                  Detected Issue: Air conditioner cooling issue
                </p>
                <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">AC Repair</span>
                    <span className="text-xs font-bold text-brand-600">$89 · 90 min</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    Suitable for diagnosing and fixing cooling problems, refrigerant checks, and
                    coil cleaning.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-slate-100 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              Built for Customers, Providers & Admins
            </h2>
            <p className="mt-3 text-slate-600">
              A complete SaaS booking workflow backed by MongoDB Atlas, Redis caching, and AI
              service classification.
            </p>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="card p-6 transition hover:shadow-md">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section id="categories" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Popular Service Categories</h2>
              <p className="mt-1 text-sm text-slate-600">
                Explore transparent pricing and instant scheduling across categories.
              </p>
            </div>
            <Link to="/services" className="btn-secondary">
              View All Services
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SAMPLE_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                to={`/services?category=${encodeURIComponent(cat)}`}
                className="card flex items-center justify-between p-5 transition hover:border-brand-300 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <span className="font-semibold text-slate-900">{cat}</span>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} ServiSphere AI — Smart Service Booking System
      </footer>
    </div>
  );
}
