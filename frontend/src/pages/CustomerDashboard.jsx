import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Calendar, CheckCircle2, Clock, Search } from 'lucide-react';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const [bookings, setBookings] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function fetchOverview() {
      try {
        const [bookingsRes, servicesRes] = await Promise.all([
          apiClient.get('/bookings/my'),
          apiClient.get('/services?available=true'),
        ]);
        if (mounted) {
          setBookings(bookingsRes.data.bookings || []);
          setServices((servicesRes.data.services || []).slice(0, 4));
        }
      } catch (err) {
        if (mounted) toast.error(err.message);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchOverview();
    return () => {
      mounted = false;
    };
  }, [toast]);

  const activeCount = bookings.filter((b) =>
    ['Pending', 'Accepted', 'Confirmed', 'In Progress'].includes(b.status)
  ).length;
  const completedCount = bookings.filter((b) => b.status === 'Completed').length;

  return (
    <DashboardLayout
      title={`Welcome back, ${user?.name?.split(' ')[0] || 'Customer'}`}
      subtitle="Manage your service requests, AI recommendations, and upcoming appointments."
    >
      {loading ? (
        <LoadingSpinner label="Loading your dashboard..." />
      ) : (
        <div className="space-y-8">
          {/* Quick Action Banner */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-600 p-6 text-white shadow-md sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold">Need help choosing the right service?</h2>
              <p className="mt-1 text-sm text-brand-100">
                Tell our AI Assistant what is wrong and get instant matched recommendations from
                our live catalog.
              </p>
            </div>
            <Link
              to="/ai-assistant"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand-700 shadow hover:bg-brand-50"
            >
              <Bot className="h-4 w-4" />
              Launch AI Assistant
            </Link>
          </div>

          {/* Metrics */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Total Bookings</span>
                <Calendar className="h-5 w-5 text-brand-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{bookings.length}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Active Appointments</span>
                <Clock className="h-5 w-5 text-amber-500" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{activeCount}</p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Completed Services</span>
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{completedCount}</p>
            </div>
          </div>

          {/* Recent Bookings & Featured Services */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Recent Bookings</h3>
                <Link
                  to="/my-bookings"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700"
                >
                  View all <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
              {bookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                  <p className="text-sm text-slate-500">You have not booked any services yet.</p>
                  <Link to="/services" className="btn-primary mt-4">
                    Explore Services
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {bookings.slice(0, 5).map((booking) => (
                    <div
                      key={booking._id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {booking.serviceId?.serviceName || 'Service'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {booking.appointmentDate} at {booking.appointmentTime} · Provider:{' '}
                          {booking.providerId?.name || 'Assigned'}
                        </p>
                      </div>
                      <StatusBadge status={booking.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">Popular Services</h3>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-600"
                >
                  <Search className="h-4 w-4" /> Browse
                </Link>
              </div>
              <div className="space-y-3">
                {services.map((svc) => (
                  <Link
                    key={svc._id}
                    to={`/book?serviceId=${svc._id}`}
                    className="block rounded-xl border border-slate-200/80 p-3.5 transition hover:border-brand-300 hover:bg-brand-50/30"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        {svc.serviceName}
                      </span>
                      <span className="text-sm font-bold text-brand-600">${svc.price}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {svc.category} · {svc.duration} mins
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
