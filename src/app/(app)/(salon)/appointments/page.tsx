"use client";

import React, { useState, useEffect } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import {
  subscribeAppointments,
  subscribeStylists,
  subscribeSalonServices,
} from "@/services/firestore";
import { Appointment, Stylist, SalonService } from "@/types";
import { PageHeader } from "@/components/common/PageHeader";
import { FeatureGate } from "@/components/common/FeatureGate";
import { AppointmentCard } from "@/components/salon/AppointmentCard";
import { Button } from "@/components/ui/button";
import { Plus, Search, Calendar } from "lucide-react";
import { NewAppointmentModal } from "@/components/salon/NewAppointmentModal";

export default function AppointmentsPage() {
  const { user, storeOwnerUid } = useAuth();
  const activeUid = storeOwnerUid || user?.uid;

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [stylists, setStylists] = useState<Stylist[]>([]);
  const [services, setServices] = useState<SalonService[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    if (!activeUid) return;
    const unsubAppt = subscribeAppointments(activeUid, (list) => {
      setAppointments(list as Appointment[]);
      setLoading(false);
    });
    const unsubStylists = subscribeStylists(activeUid, (list) => {
      setStylists(list as Stylist[]);
    });
    const unsubServices = subscribeSalonServices(activeUid, (list) => {
      setServices(list);
    });
    
    return () => {
      unsubAppt();
      unsubStylists();
      unsubServices();
    };
  }, [activeUid]);

  const filtered = appointments.filter((a) => {
    const matchSearch =
      a.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.stylistName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchDate = !selectedDate || (a.scheduledAt || "").startsWith(selectedDate);
    return matchSearch && matchDate;
  });

  return (
    <DashboardLayout>
      <FeatureGate
        requiredTier="pro"
        requiredIndustry={["salon"]}
        featureName="Sistem Booking & Reservasi"
        description="Jadwalkan booking pelanggan tanpa takut bentrok jadwal antar kapster."
      >
        <div className="space-y-4 sm:space-y-6 max-w-7xl mx-auto pb-12">
          <PageHeader
            title="Reservasi & Kalender"
            description="Manajemen antrean booking dan Walk-in pelanggan salon."
            actions={
              <Button onClick={() => setIsModalOpen(true)} className="bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-500/20">
                <Plus className="mr-2 h-4 w-4" /> Reservasi Baru
              </Button>
            }
          />

          <div className="flex flex-col sm:flex-row bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari pelanggan atau kapster..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9.5 pr-4 h-9 rounded-xl border border-slate-200 bg-slate-50/80 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700"
              />
              {selectedDate && (
                <Button variant="ghost" size="sm" onClick={() => setSelectedDate("")} className="h-9 text-xs">
                  Reset
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((a) => (
              <AppointmentCard key={a.id} appointment={a} />
            ))}
            {!loading && filtered.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500">
                Belum ada reservasi aktif.
              </div>
            )}
          </div>
        </div>

        <NewAppointmentModal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          stylists={stylists} 
          services={services} 
        />
      </FeatureGate>
    </DashboardLayout>
  );
}
