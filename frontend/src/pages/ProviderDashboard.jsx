import { useEffect, useState, useCallback } from 'react';
import { Calendar, Check, Clock, Play, Power, Wrench, X } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function ProviderDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('bookings');
  const [updatingId, setUpdatingId] = useState(null);
  const [schedule, setSchedule] = useState({
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    startHour: '09:00',
    endHour: '18:00',
    isAvailable: true,
  });

  const toast = useToast();

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/providers/dashboard');
      setData(res.data);
      if (res.data.availabilitySchedule) {
        setSchedule(res.data.availabilitySchedule);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleStatusChange = async (bookingId, status) => {
    setUpdatingId(bookingId);
    try {
      await apiClient.patch(`/bookings/${bookingId}/status`, { status });
      toast.success(`Booking marked as ${status}`);
      fetchDashboard();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleService = async (serviceId) => {
    try {
      const res = await apiClient.patch(`/providers/services/${serviceId}/availability`);
      toast.success(res.data.message);
      fetchDashboard();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleSaveSchedule = async (e) => {
    e.preventDefault();
    try {
      await apiClient.patch('/providers/availability', schedule);
      toast.success('Availability schedule updated!');
      fetchDashboard();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const toggleDay = (day) => {
    setSchedule((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(day)
        ? prev.workingDays.filter((d) => d !== day)
        : [...prev.workingDays, day],
    }));
  };

  const summary = data?.summary || {};
  const bookings = data?.bookings || [];
  const services = data?.services || [];

  return (
    <DashboardLayout
      title="Provider Dashboard"
      subtitle="Manage assigned appointments, update booking status, and control your availability."
    >
      {loading ? (
        <LoadingSpinner label="Loading provider workspace..." />
      ) : (
        <div className="space-y-6">
          {/* Summary Stats */}
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="card p-5">
              <span className="text-xs font-semibold uppercase text-slate-400">Pending Requests</span>
              <p className="mt-2 text-3xl font-bold text-amber-600">{summary.pending || 0}</p>
            </div>
            <div className="card p-5">
              <span className="text-xs font-semibold uppercase text-slate-400">Active Schedule</span>
              <p className="mt-2 text-3xl font-bold text-brand-600">{summary.active || 0}</p>
            </div>
            <div className="card p-5">
              <span className="text-xs font-semibold uppercase text-slate-400">Completed</span>
              <p className="mt-2 text-3xl font-bold text-emerald-600">{summary.completed || 0}</p>
            </div>
            <div className="card p-5">
              <span className="text-xs font-semibold uppercase text-slate-400">My Services</span>
              <p className="mt-2 text-3xl font-bold text-slate-900">{summary.servicesCount || 0}</p>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            {[
              { id: 'bookings', label: 'Assigned Bookings' },
              { id: 'schedule', label: 'Appointment Schedule' },
              { id: 'availability', label: 'Services & Availability' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  activeTab === tab.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Bookings Tab */}
          {activeTab === 'bookings' && (
            <div className="space-y-4">
              {bookings.length === 0 ? (
                <div className="card p-10 text-center text-sm text-slate-500">
                  No bookings assigned to you yet.
                </div>
              ) : (
                bookings.map((b) => (
                  <div
                    key={b._id}
                    className="card flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-bold text-slate-900">
                          {b.serviceId?.serviceName || 'Service'}
                        </h3>
                        <StatusBadge status={b.status} />
                      </div>
                      <p className="text-xs text-slate-500">
                        Customer: <strong>{b.customerId?.name}</strong> ({b.customerId?.email}
                        {b.customerId?.phone ? ` · ${b.customerId.phone}` : ''})
                      </p>
                      <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {b.appointmentDate}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {b.appointmentTime}
                        </span>
                      </div>
                      {b.customerDescription && (
                        <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                          <strong>Customer Requirements:</strong> {b.customerDescription}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {b.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            disabled={updatingId === b._id}
                            onClick={() => handleStatusChange(b._id, 'Accepted')}
                            className="btn-primary px-3 py-2 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" /> Accept
                          </button>
                          <button
                            type="button"
                            disabled={updatingId === b._id}
                            onClick={() => handleStatusChange(b._id, 'Rejected')}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        </>
                      )}
                      {b.status === 'Accepted' && (
                        <button
                          type="button"
                          disabled={updatingId === b._id}
                          onClick={() => handleStatusChange(b._id, 'Confirmed')}
                          className="btn-primary px-3 py-2 text-xs"
                        >
                          Confirm Slot
                        </button>
                      )}
                      {(b.status === 'Accepted' || b.status === 'Confirmed') && (
                        <button
                          type="button"
                          disabled={updatingId === b._id}
                          onClick={() => handleStatusChange(b._id, 'In Progress')}
                          className="btn-secondary px-3 py-2 text-xs"
                        >
                          <Play className="h-3.5 w-3.5" /> Start Work
                        </button>
                      )}
                      {b.status === 'In Progress' && (
                        <button
                          type="button"
                          disabled={updatingId === b._id}
                          onClick={() => handleStatusChange(b._id, 'Completed')}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* Schedule Tab */}
          {activeTab === 'schedule' && (
            <div className="card overflow-hidden">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="font-bold text-slate-900">Upcoming Appointment Timeline</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Date</th>
                      <th className="px-6 py-3">Time</th>
                      <th className="px-6 py-3">Service</th>
                      <th className="px-6 py-3">Customer</th>
                      <th className="px-6 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings
                      .filter((b) => !['Rejected', 'Cancelled'].includes(b.status))
                      .map((b) => (
                        <tr key={b._id} className="hover:bg-slate-50/60">
                          <td className="px-6 py-3.5 font-medium text-slate-900">
                            {b.appointmentDate}
                          </td>
                          <td className="px-6 py-3.5 text-slate-700">{b.appointmentTime}</td>
                          <td className="px-6 py-3.5 font-medium text-slate-900">
                            {b.serviceId?.serviceName}
                          </td>
                          <td className="px-6 py-3.5 text-slate-600">{b.customerId?.name}</td>
                          <td className="px-6 py-3.5">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Availability Tab */}
          {activeTab === 'availability' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleSaveSchedule} className="card space-y-5 p-6">
                <h3 className="text-base font-bold text-slate-900">Global Availability</h3>
                <label className="flex items-center justify-between rounded-xl border border-slate-200 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Accepting New Bookings</p>
                    <p className="text-xs text-slate-500">
                      Turn off when taking time off or fully booked.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={schedule.isAvailable}
                    onChange={(e) =>
                      setSchedule((p) => ({ ...p, isAvailable: e.target.checked }))
                    }
                    className="h-5 w-5 accent-brand-600"
                  />
                </label>

                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase text-slate-500">
                    Working Days
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {ALL_DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleDay(day)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          schedule.workingDays.includes(day)
                            ? 'bg-brand-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      Start Hour
                    </label>
                    <input
                      type="time"
                      value={schedule.startHour}
                      onChange={(e) =>
                        setSchedule((p) => ({ ...p, startHour: e.target.value }))
                      }
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-600">
                      End Hour
                    </label>
                    <input
                      type="time"
                      value={schedule.endHour}
                      onChange={(e) =>
                        setSchedule((p) => ({ ...p, endHour: e.target.value }))
                      }
                      className="input-field"
                    />
                  </div>
                </div>

                <button type="submit" className="btn-primary">
                  Save Schedule Settings
                </button>
              </form>

              <div className="card space-y-4 p-6">
                <h3 className="text-base font-bold text-slate-900">Your Service Listings</h3>
                {services.length === 0 ? (
                  <p className="text-sm text-slate-500">No services assigned to you yet.</p>
                ) : (
                  services.map((svc) => (
                    <div
                      key={svc._id}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex items-center gap-3">
                        <Wrench className="h-5 w-5 text-brand-600" />
                        <div>
                          <p className="text-sm font-bold text-slate-900">{svc.serviceName}</p>
                          <p className="text-xs text-slate-500">
                            ${svc.price} · {svc.duration} mins
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleService(svc._id)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          svc.availability
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {svc.availability ? 'Available' : 'Paused'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
