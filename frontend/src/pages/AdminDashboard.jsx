import { useEffect, useState, useCallback } from 'react';
import {
  CalendarCheck,
  Edit3,
  Layers,
  Plus,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import DashboardLayout from '../components/layout/DashboardLayout';
import StatusBadge from '../components/common/StatusBadge';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function AdminDashboard() {
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [services, setServices] = useState([]);
  const [categories, setCategories] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Service Form State
  const [editingServiceId, setEditingServiceId] = useState(null);
  const [serviceForm, setServiceForm] = useState({
    serviceName: '',
    category: '',
    description: '',
    price: 50,
    duration: 60,
    providerId: '',
    availability: true,
  });

  // Category Form State
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  const toast = useToast();

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, svcRes, catRes, bookRes] = await Promise.all([
        apiClient.get('/admin/stats'),
        apiClient.get('/admin/users'),
        apiClient.get('/services'),
        apiClient.get('/admin/categories'),
        apiClient.get('/admin/bookings'),
      ]);
      setStats(statsRes.data.stats);
      setUsers(usersRes.data.users || []);
      setServices(svcRes.data.services || []);
      setCategories(catRes.data.categories || []);
      setBookings(bookRes.data.bookings || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const providers = users.filter((u) => u.role === 'provider');

  const handleSaveService = async (e) => {
    e.preventDefault();
    try {
      if (editingServiceId) {
        await apiClient.put(`/services/${editingServiceId}`, serviceForm);
        toast.success('Service updated successfully');
      } else {
        await apiClient.post('/services', serviceForm);
        toast.success('Service created successfully');
      }
      setEditingServiceId(null);
      setServiceForm({
        serviceName: '',
        category: categories[0]?.name || '',
        description: '',
        price: 50,
        duration: 60,
        providerId: providers[0]?._id || '',
        availability: true,
      });
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleEditService = (svc) => {
    setEditingServiceId(svc._id);
    setServiceForm({
      serviceName: svc.serviceName,
      category: svc.category,
      description: svc.description,
      price: svc.price,
      duration: svc.duration,
      providerId: svc.providerId?._id || svc.providerId || '',
      availability: svc.availability,
    });
    setTab('services');
  };

  const handleDeleteService = async (id) => {
    try {
      await apiClient.delete(`/services/${id}`);
      toast.success('Service deleted');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleToggleUser = async (id) => {
    try {
      const res = await apiClient.patch(`/admin/users/${id}/status`);
      toast.success(res.data.message);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await apiClient.post('/admin/categories', {
        name: newCategoryName.trim(),
        description: newCategoryDesc.trim(),
      });
      setNewCategoryName('');
      setNewCategoryDesc('');
      toast.success('Category added');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      await apiClient.delete(`/admin/categories/${id}`);
      toast.success('Category deleted');
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleBookingStatusOverride = async (id, status) => {
    try {
      await apiClient.patch(`/bookings/${id}/status`, { status });
      toast.success(`Booking status updated to ${status}`);
      loadAll();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <DashboardLayout
      title="Admin Control Center"
      subtitle="Monitor platform KPIs, manage services, categories, users, and bookings."
    >
      {loading ? (
        <LoadingSpinner label="Loading admin console..." />
      ) : (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Customers</span>
                <Users className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats?.totalCustomers || 0}
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Providers</span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats?.totalProviders || 0}
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Services</span>
                <Wrench className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats?.totalServices || 0}
              </p>
            </div>
            <div className="card p-5">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Total Bookings</span>
                <CalendarCheck className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {stats?.totalBookings || 0}
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            {[
              { id: 'overview', label: 'Bookings Monitor' },
              { id: 'services', label: 'Manage Services' },
              { id: 'categories', label: 'Service Categories' },
              { id: 'users', label: 'Customers & Providers' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === t.id
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Bookings Tab */}
          {tab === 'overview' && (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Service</th>
                      <th className="px-5 py-3">Customer</th>
                      <th className="px-5 py-3">Provider</th>
                      <th className="px-5 py-3">Schedule</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Update</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((b) => (
                      <tr key={b._id}>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {b.serviceId?.serviceName}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{b.customerId?.name}</td>
                        <td className="px-5 py-3.5 text-slate-600">{b.providerId?.name}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {b.appointmentDate} · {b.appointmentTime}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={b.status} />
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            value={b.status}
                            onChange={(e) =>
                              handleBookingStatusOverride(b._id, e.target.value)
                            }
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          >
                            {[
                              'Pending',
                              'Accepted',
                              'Rejected',
                              'Confirmed',
                              'In Progress',
                              'Completed',
                              'Cancelled',
                            ].map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Services CRUD Tab */}
          {tab === 'services' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <form onSubmit={handleSaveService} className="card h-fit space-y-4 p-5">
                <h3 className="text-base font-bold text-slate-900">
                  {editingServiceId ? 'Edit Service' : 'Add New Service'}
                </h3>
                <input
                  required
                  placeholder="Service Name"
                  value={serviceForm.serviceName}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, serviceName: e.target.value }))
                  }
                  className="input-field"
                />
                <select
                  required
                  value={serviceForm.category}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, category: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="">-- Select Category --</option>
                  {categories.map((c) => (
                    <option key={c._id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={serviceForm.providerId}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, providerId: e.target.value }))
                  }
                  className="input-field"
                >
                  <option value="">-- Assign Provider --</option>
                  {providers.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.specialty || 'Provider'})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="Price ($)"
                    value={serviceForm.price}
                    onChange={(e) =>
                      setServiceForm((p) => ({ ...p, price: Number(e.target.value) }))
                    }
                    className="input-field"
                  />
                  <input
                    type="number"
                    min={15}
                    required
                    placeholder="Duration (min)"
                    value={serviceForm.duration}
                    onChange={(e) =>
                      setServiceForm((p) => ({ ...p, duration: Number(e.target.value) }))
                    }
                    className="input-field"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  placeholder="Service description"
                  value={serviceForm.description}
                  onChange={(e) =>
                    setServiceForm((p) => ({ ...p, description: e.target.value }))
                  }
                  className="input-field"
                />
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary flex-1">
                    <Plus className="h-4 w-4" />
                    {editingServiceId ? 'Update' : 'Create Service'}
                  </button>
                  {editingServiceId && (
                    <button
                      type="button"
                      onClick={() => setEditingServiceId(null)}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="card overflow-hidden lg:col-span-2">
                <div className="divide-y divide-slate-100">
                  {services.map((svc) => (
                    <div
                      key={svc._id}
                      className="flex flex-wrap items-center justify-between gap-3 p-4"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{svc.serviceName}</p>
                        <p className="text-xs text-slate-500">
                          {svc.category} · ${svc.price} · {svc.duration} mins · Provider:{' '}
                          {svc.providerId?.name || 'N/A'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEditService(svc)}
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteService(svc._id)}
                          className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Categories Tab */}
          {tab === 'categories' && (
            <div className="grid gap-6 lg:grid-cols-3">
              <form onSubmit={handleCreateCategory} className="card h-fit space-y-4 p-5">
                <h3 className="text-base font-bold text-slate-900">Add Category</h3>
                <input
                  required
                  placeholder="Category Name"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="input-field"
                />
                <textarea
                  rows={2}
                  placeholder="Description (optional)"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="input-field"
                />
                <button type="submit" className="btn-primary w-full">
                  <Plus className="h-4 w-4" />
                  Create Category
                </button>
              </form>

              <div className="card divide-y divide-slate-100 lg:col-span-2">
                {categories.map((cat) => (
                  <div key={cat._id} className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <Layers className="h-5 w-5 text-brand-600" />
                      <div>
                        <p className="font-bold text-slate-900">{cat.name}</p>
                        <p className="text-xs text-slate-500">{cat.description || cat.slug}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat._id)}
                      className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Users Tab */}
          {tab === 'users' && (
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Name</th>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{u.name}</td>
                        <td className="px-5 py-3.5 text-slate-600">{u.email}</td>
                        <td className="px-5 py-3.5 uppercase text-xs font-bold text-brand-700">
                          {u.role}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              u.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          {u.role !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleUser(u._id)}
                              className="btn-secondary px-3 py-1.5 text-xs"
                            >
                              {u.isActive ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
