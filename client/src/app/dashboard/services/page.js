"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuthStore } from "../../../store/authStore";
import api, { getApiErrorMessage } from "../../../lib/api";
import Button from "../../../components/ui/Button";
import Input from "../../../components/ui/Input";
import Select from "../../../components/ui/Select";
import Badge from "../../../components/ui/Badge";
import Modal from "../../../components/ui/Modal";
import Toast from "../../../components/ui/Toast";
import EmptyState from "../../../components/ui/EmptyState";
import BrandLogo from "../../../components/BrandLogo";

export default function ProviderServicesPage() {
  const router = useRouter();
  const { user, loading, fetchMe } = useAuthStore();

  const [services, setServices] = useState([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState({ message: "", type: "info" });

  const [form, setForm] = useState({
    title: "",
    category: "General Services",
    description: "",
    tags: "",
    serviceMode: "both",
    city: "",
    priceMin: "",
    priceMax: "",
    currency: "BDT",
    priceUnit: "session",
  });

  const loadServices = useCallback(async () => {
    try {
      setPageLoading(true);
      const res = await api.get("/services");
      setServices(res.data?.data?.services || []);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
      return;
    }
    if (!loading && user?.role === "customer") {
      router.replace("/chat");
      return;
    }
    if (user && user.role !== "customer") {
      loadServices();
    }
  }, [user, loading, router, loadServices]);

  const handleCreateService = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post("/services", form);
      setToast({ message: "Service added to AI marketplace!", type: "success" });
      setModalOpen(false);
      setForm({
        title: "",
        category: "General Services",
        description: "",
        tags: "",
        serviceMode: "both",
        city: "",
        priceMin: "",
        priceMax: "",
        currency: "BDT",
        priceUnit: "session",
      });
      await loadServices();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (svc) => {
    try {
      await api.patch(`/services/${svc._id}`, { active: !svc.active });
      await loadServices();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this service from your catalog?")) return;
    try {
      await api.delete(`/services/${id}`);
      setToast({ message: "Service removed.", type: "info" });
      await loadServices();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err), type: "error" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAFD] dark:bg-[#0D1117] text-slate-800 dark:text-slate-100">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "info" })}
      />

      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-[#161B22]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <BrandLogo size={36} />
              <span className="font-extrabold text-base text-slate-900 dark:text-white">
                ReviewPilot
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-1 text-xs font-semibold">
              <Link href="/dashboard" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Overview
              </Link>
              <Link href="/dashboard/inbox" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Live Inbox
              </Link>
              <Link href="/dashboard/services" className="px-3 py-1.5 rounded-xl bg-[#0FB5A6]/10 text-[#0FB5A6] dark:bg-[#0FB5A6]/20">
                Services
              </Link>
              <Link href="/dashboard/settings" className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Settings
              </Link>
            </nav>
          </div>

          <Button size="sm" onClick={() => setModalOpen(true)}>
            + Add Service
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Service Catalog
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add your services here so the AI Concierge can match customers to your business for live chat.
          </p>
        </div>

        {pageLoading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading services...</div>
        ) : services.length === 0 ? (
          <EmptyState
            icon="🛠️"
            title="No services listed yet"
            description="Create your first service offering so users searching with AI can discover and connect with your team."
            actionLabel="Add Your First Service"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {services.map((svc) => (
              <div
                key={svc._id}
                className="bg-white dark:bg-[#161B22] rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {svc.title}
                    </h3>
                    <span className="text-[11px] font-semibold text-[#0FB5A6]">
                      {svc.category}
                    </span>
                  </div>
                  <Badge variant={svc.active ? "success" : "neutral"}>
                    {svc.active ? "Active" : "Paused"}
                  </Badge>
                </div>

                {svc.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {svc.description}
                  </p>
                )}

                <div className="text-[11px] text-slate-400">
                  {svc.city || "Remote / Any City"} • {svc.serviceMode}
                  {svc.priceMin != null ? ` • ${svc.currency} ${svc.priceMin}${svc.priceMax ? `–${svc.priceMax}` : ""}` : ""}
                </div>

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                  <Button size="sm" variant="secondary" onClick={() => handleToggleActive(svc)}>
                    {svc.active ? "Pause" : "Activate"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(svc._id)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Service Offering"
        description="Customers searching via AI Concierge will be matched to active services."
      >
        <form onSubmit={handleCreateService} className="space-y-4">
          <Input
            label="Service Title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. AC Servicing & Gas Refill / Teeth Whitening / Web Design"
          />
          <Input
            label="Category"
            required
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            placeholder="e.g. Home Repair, Healthcare, IT & Design"
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain what this service includes..."
              className="w-full bg-slate-50 dark:bg-[#0D1117] border border-slate-200 dark:border-slate-700 rounded-2xl px-4 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#0FB5A6]"
            />
          </div>
          <Input
            label="Search Tags (comma separated)"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
            placeholder="ac, cooling, repair, emergency"
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Delivery Mode"
              value={form.serviceMode}
              onChange={(e) => setForm({ ...form, serviceMode: e.target.value })}
              options={[
                { value: "both", label: "Onsite & Remote" },
                { value: "onsite", label: "Onsite Only" },
                { value: "remote", label: "Remote Only" },
              ]}
            />
            <Input
              label="City / Area"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g. Dhaka"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Min Price"
              type="number"
              value={form.priceMin}
              onChange={(e) => setForm({ ...form, priceMin: e.target.value })}
              placeholder="500"
            />
            <Input
              label="Max Price"
              type="number"
              value={form.priceMax}
              onChange={(e) => setForm({ ...form, priceMax: e.target.value })}
              placeholder="1500"
            />
            <Input
              label="Currency"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              placeholder="BDT"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Save Service
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
