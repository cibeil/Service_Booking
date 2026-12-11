import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, Plus, XCircle } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

const STATUS_FILTERS = [
  'All',
  'Pending',
  'Accepted',
  'Confirmed',
  'In Progress',
  'Completed',
  'Rejected',
  'Cancelled',
];

const CANCELLABLE = ['Pending', 'Accepted', 'Confirmed'];

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);

  const toast = useToast();

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const query = statusFilter !== 'All' ? `?status=${encodeURIComponent(statusFilter)}` : '';
      const { data } = await apiClient.get(`/bookings/my${query}`);
      setBookings(data.bookings || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, toast]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleCancel = async (bookingId) => {
    setCancellingId(bookingId);
    try {
      await apiClient.patch(`/bookings/${bookingId}/cancel`, {
        reason: 'Cancelled by customer from My Bookings',
      });
      toast.success('Booking cancelled.');
      fetchBookings();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <DashboardLayout
      title="My Bookings"
      subtitle="Track appointment progress, view booking history, and manage eligible cancellations."
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  statusFilter === st
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
          <Link to="/book" className="btn-primary">
            <Plus className="h-4 w-4" />
            New Booking
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your booking history..." />
        ) : bookings.length === 0 ? (
          <div className="card p-12 text-center">
            <p className="font-semibold text-slate-800">No bookings found</p>
            <p className="mt-1 text-sm text-slate-500">
              Book a service or adjust your status filter.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <div
                key={booking._id}
                className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-base font-bold text-slate-900">
                      {booking.serviceId?.serviceName || 'Service'}
                    </h3>
                    <StatusBadge status={booking.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {booking.appointmentDate}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {booking.appointmentTime}
                    </span>
                    <span>
                      Provider: <strong>{booking.providerId?.name || 'Assigned'}</strong>
                    </span>
                    {booking.serviceId?.price !== undefined && (
                      <span className="font-semibold text-slate-800">
                        ${booking.serviceId.price}
                      </span>
                    )}
                  </div>
                  {booking.customerDescription && (
                    <p className="text-xs text-slate-600">
                      Note: {booking.customerDescription}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {CANCELLABLE.includes(booking.status) && (
                    <button
                      type="button"
                      disabled={cancellingId === booking._id}
                      onClick={() => handleCancel(booking._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === booking._id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
