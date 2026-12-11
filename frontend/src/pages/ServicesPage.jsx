import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, DollarSign, Search, UserCheck } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import CategoryIcon from '../components/common/CategoryIcon';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function ServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'All');
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  const { isAuthenticated, user } = useAuth();
  const toast = useToast();

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (selectedCategory && selectedCategory !== 'All') params.set('category', selectedCategory);

      const [svcRes, catRes] = await Promise.all([
        apiClient.get(`/services?${params.toString()}`),
        apiClient.get('/services/categories'),
      ]);

      setServices(svcRes.data.services || []);
      setCategories(catRes.data.categories || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, toast]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const handleCategorySelect = (catName) => {
    setSelectedCategory(catName);
    const next = new URLSearchParams(searchParams);
    if (catName === 'All') next.delete('category');
    else next.set('category', catName);
    setSearchParams(next);
  };

  const Content = (
    <div className="space-y-6">
      {/* Search and Category Filter */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search services (e.g., AC repair, plumbing, cleaning)..."
              className="input-field pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCategorySelect('All')}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                selectedCategory === 'All'
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => handleCategorySelect(cat.name)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  selectedCategory === cat.name
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <CategoryIcon category={cat.name} className="h-3.5 w-3.5" />
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Service Grid */}
      {loading ? (
        <LoadingSpinner label="Loading available services..." />
      ) : services.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-base font-semibold text-slate-800">No matching services found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your filters or ask our AI Assistant for a recommendation.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <div key={service._id} className="card flex flex-col justify-between p-5 transition hover:shadow-md">
              <div>
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="inline-flex items-center gap-2 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                    <CategoryIcon category={service.category} className="h-3.5 w-3.5" />
                    {service.category}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      service.availability
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {service.availability ? 'Available' : 'Unavailable'}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900">{service.serviceName}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {service.description}
                </p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                    <DollarSign className="h-4 w-4 text-emerald-600" />
                    {service.price}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {service.duration} mins
                  </span>
                  <span className="inline-flex items-center gap-1 truncate">
                    <UserCheck className="h-3.5 w-3.5" />
                    {service.providerId?.name || 'Verified Pro'}
                  </span>
                </div>

                {(!isAuthenticated || user?.role === 'customer') && (
                  <Link
                    to={isAuthenticated ? `/book?serviceId=${service._id}` : '/login'}
                    className={`btn-primary w-full ${
                      !service.availability ? 'pointer-events-none opacity-50' : ''
                    }`}
                  >
                    {service.availability ? 'Book Service' : 'Currently Unavailable'}
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  if (isAuthenticated) {
    return (
      <DashboardLayout
        title="Service Catalog"
        subtitle="Browse verified services with live Redis-cached performance and transparent pricing."
      >
        {Content}
      </DashboardLayout>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link to="/" className="text-lg font-bold text-slate-900">
            ServiSphere AI
          </Link>
          <div className="flex gap-3">
            <Link to="/login" className="btn-secondary">
              Sign In
            </Link>
            <Link to="/register" className="btn-primary">
              Get Started
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">{Content}</main>
    </div>
  );
}
