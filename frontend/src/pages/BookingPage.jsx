import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, Clock, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function BookingPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const initialServiceId = searchParams.get('serviceId') || '';
  const passedState = location.state || {};

  const today = new Date().toISOString().slice(0, 10);

  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceId);
  const [appointmentDate, setAppointmentDate] = useState(today);
  const [appointmentTime, setAppointmentTime] = useState('');
  const [customerDescription, setCustomerDescription] = useState(
    passedState.customerDescription || ''
  );
  const [slots, setSlots] = useState([]);
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiClient
      .get('/services?available=true')
      .then((res) => {
        const list = res.data.services || [];
        setServices(list);
        if (!selectedServiceId && list.length > 0) {
          setSelectedServiceId(list[0]._id);
        }
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoadingServices(false));
  }, [selectedServiceId, toast]);

  useEffect(() => {
    if (!selectedServiceId || !appointmentDate) return;
    setLoadingSlots(true);
    setAppointmentTime('');
    apiClient
      .get(`/services/${selectedServiceId}/slots?date=${appointmentDate}`)
      .then((res) => setSlots(res.data.slots || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoadingSlots(false));
  }, [selectedServiceId, appointmentDate, toast]);

  const selectedService = services.find((s) => s._id === selectedServiceId);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!selectedServiceId || !appointmentDate || !appointmentTime) {
      toast.error('Please select a service, date, and available time slot.');
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post('/bookings', {
        serviceId: selectedServiceId,
        appointmentDate,
        appointmentTime,
        customerDescription,
        aiRecommendation: passedState.aiRecommendation || null,
      });
      toast.success('Appointment booked successfully!');
      navigate('/my-bookings');
    } catch (err) {
      toast.error(err.message);
      // Refresh slots in case a conflict just happened
      apiClient
        .get(`/services/${selectedServiceId}/slots?date=${appointmentDate}`)
        .then((res) => setSlots(res.data.slots || []))
        .catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="Book an Appointment"
      subtitle="Select a service, date, and real-time available time slot."
    >
      {loadingServices ? (
        <LoadingSpinner label="Loading booking calendar..." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={handleConfirmBooking} className="card space-y-6 p-6 lg:col-span-2">
            {passedState.aiRecommendation && (
              <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
                <div>
                  <p className="font-semibold">
                    AI Recommendation Applied ({passedState.aiRecommendation.category})
                  </p>
                  <p className="mt-0.5 text-xs text-brand-700">
                    {passedState.aiRecommendation.reason}
                  </p>
                </div>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                1. Choose Service
              </label>
              <select
                value={selectedServiceId}
                onChange={(e) => setSelectedServiceId(e.target.value)}
                className="input-field"
                required
              >
                <option value="">-- Select a service --</option>
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.serviceName} ({svc.category}) — ${svc.price} / {svc.duration} mins
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                2. Select Appointment Date
              </label>
              <div className="relative max-w-xs">
                <Calendar className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="date"
                  min={today}
                  value={appointmentDate}
                  onChange={(e) => setAppointmentDate(e.target.value)}
                  className="input-field pl-10"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                3. Select Available Time Slot
              </label>
              {loadingSlots ? (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
                  Checking provider availability...
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                  {slots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setAppointmentTime(slot.time)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                        !slot.available
                          ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                          : appointmentTime === slot.time
                          ? 'border-brand-600 bg-brand-600 text-white shadow-sm'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-brand-400 hover:bg-brand-50/40'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {slot.time}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                4. Describe Your Requirements
              </label>
              <textarea
                rows={3}
                value={customerDescription}
                onChange={(e) => setCustomerDescription(e.target.value)}
                placeholder="Share symptoms, access instructions, or preferred details for the service provider..."
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !appointmentTime || !selectedServiceId}
              className="btn-primary w-full py-3 text-base"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Confirming Appointment...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Booking
                </>
              )}
            </button>
          </form>

          {/* Summary Card */}
          <div className="card h-fit p-6">
            <h3 className="text-base font-bold text-slate-900">Booking Summary</h3>
            {selectedService ? (
              <div className="mt-4 space-y-3 text-sm">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="font-bold text-slate-900">{selectedService.serviceName}</p>
                  <p className="text-xs text-slate-500">{selectedService.category}</p>
                  <p className="mt-2 text-xs text-slate-600">{selectedService.description}</p>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Provider</span>
                  <span className="font-semibold text-slate-900">
                    {selectedService.providerId?.name || 'Assigned Pro'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Date</span>
                  <span className="font-semibold text-slate-900">{appointmentDate}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Time</span>
                  <span className="font-semibold text-slate-900">
                    {appointmentTime || 'Not selected'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-500">Duration</span>
                  <span className="font-semibold text-slate-900">
                    {selectedService.duration} mins
                  </span>
                </div>
                <div className="flex justify-between pt-1 text-base font-bold text-slate-900">
                  <span>Estimated Price</span>
                  <span className="text-brand-600">${selectedService.price}</span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Select a service to view summary.</p>
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
