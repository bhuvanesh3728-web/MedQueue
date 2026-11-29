import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  cancelAppointmentBooking,
  completeAppointmentBooking,
  fetchAppointments,
  fetchDoctors,
  fetchPatientProfile,
  rescheduleAppointmentBooking,
  savePatientProfile,
  submitDoctorReviewBooking,
  type BookedAppointment,
  type PatientProfile,
} from './lib/api';
import {
  calculateUpdatedDoctorRating,
  formatReviewerDisplayName,
  type DoctorReviewItem,
  type DoctorSummary,
  type TimeSlotItem,
} from './utils/bookingLogic';
import { TopNav, type ActiveSection } from './components/TopNav';
import { HeroSection } from './components/HeroSection';
import { DoctorDirectory } from './components/DoctorDirectory';
import { BookingDrawer } from './components/BookingDrawer';
import { AppointmentsPanel } from './components/AppointmentsPanel';
import { PatientProfilePanel } from './components/PatientProfilePanel';
import { FaqSection } from './components/FaqSection';

function MeridianAppContent() {
  const { user, authError, clearAuthError, getIdToken } = useAuth();
  const [activeSection, setActiveSection] = useState<ActiveSection>('specialists');

  // Doctor catalog state (PostgreSQL backed)
  const [doctors, setDoctors] = useState<DoctorSummary[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);

  // Selected doctor for BookingDrawer
  const [bookingDoctor, setBookingDoctor] = useState<DoctorSummary | null>(null);

  // Authenticated appointments + patient profile (PostgreSQL backed)
  const [dbAppointments, setDbAppointments] = useState<BookedAppointment[]>([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);
  const [patientProfile, setPatientProfile] = useState<PatientProfile | null>(null);

  // Local session preview state when unauthenticated
  const [previewAppointments, setPreviewAppointments] = useState<BookedAppointment[]>([]);
  const [previewProfile, setPreviewProfile] = useState<PatientProfile | null>(null);
  const [localReviewsByDoctor, setLocalReviewsByDoctor] = useState<
    Record<number, DoctorReviewItem[]>
  >({});
  const [reviewTarget, setReviewTarget] = useState<{
    doctorId: number;
    appointmentId: number;
  } | null>(null);

  const loadDoctors = useCallback(async () => {
    setDoctorsLoading(true);
    setDoctorsError(null);
    try {
      const data = await fetchDoctors();
      setDoctors(data);
    } catch (error: unknown) {
      setDoctorsError(
        error instanceof Error
          ? error.message
          : 'Unable to load specialist directory.'
      );
    } finally {
      setDoctorsLoading(false);
    }
  }, []);

  const loadUserClinicalData = useCallback(async () => {
    if (!user) {
      setDbAppointments([]);
      setPatientProfile(null);
      setAppointmentsError(null);
      return;
    }

    setAppointmentsLoading(true);
    setAppointmentsError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const [appts, profile] = await Promise.all([
        fetchAppointments(token),
        fetchPatientProfile(token),
      ]);
      setDbAppointments(appts);
      setPatientProfile(profile);
    } catch (error: unknown) {
      setAppointmentsError(
        error instanceof Error
          ? error.message
          : 'Unable to load your scheduled appointments.'
      );
    } finally {
      setAppointmentsLoading(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  useEffect(() => {
    void loadUserClinicalData();
  }, [loadUserClinicalData]);

  const previewBookedSlotIds = useMemo(() => {
    const ids = new Set<number>();
    for (const appt of previewAppointments) {
      if (appt.status !== 'cancelled' && appt.slotId) {
        ids.add(appt.slotId);
      }
    }
    return ids;
  }, [previewAppointments]);

  const combinedAppointments = useMemo(() => {
    if (user) {
      return dbAppointments;
    }
    return previewAppointments;
  }, [user, dbAppointments, previewAppointments]);

  const activePatientProfile = user ? patientProfile : previewProfile;

  const totalOpenSlots = useMemo(() => {
    const base = doctors.reduce(
      (sum, doc) => sum + (doc.availableSlotsCount ?? 0),
      0
    );
    return Math.max(0, base - previewBookedSlotIds.size);
  }, [doctors, previewBookedSlotIds]);

  const totalSpecialties = useMemo(
    () => new Set(doctors.map((d) => d.specialty)).size,
    [doctors]
  );

  const activeConfirmedCount = useMemo(
    () => combinedAppointments.filter((a) => a.status === 'confirmed').length,
    [combinedAppointments]
  );

  const completedAppointments = useMemo(
    () => combinedAppointments.filter((a) => a.status === 'completed'),
    [combinedAppointments]
  );

  const handleOpenProfile = () => {
    setActiveSection('profile');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickBook = () => {
    setActiveSection('specialists');
    if (doctors.length > 0) {
      setBookingDoctor(doctors[0]);
    }
  };

  const handleExploreSpecialists = () => {
    setActiveSection('specialists');
    const el = document.getElementById('specialists-directory');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBookingConfirmed = (
    appointment: BookedAppointment,
    isPreview: boolean,
    submittedProfile: Omit<PatientProfile, 'id' | 'userId' | 'updatedAt'>
  ) => {
    if (isPreview) {
      setPreviewAppointments((prev) => [appointment, ...prev]);
      setPreviewProfile((prev) => ({
        id: prev?.id ?? 1,
        userId: prev?.userId ?? 1,
        ...submittedProfile,
      }));
    } else {
      setDbAppointments((prev) => [appointment, ...prev]);
      void loadDoctors();
      void loadUserClinicalData();
    }
  };

  const handleCancelAppointment = async (
    appointment: BookedAppointment,
    cancellationReason: string
  ) => {
    if (appointment.isPreview || !user) {
      setPreviewAppointments((prev) =>
        prev.map((item) =>
          item.id === appointment.id
            ? { ...item, status: 'cancelled', cancellationReason }
            : item
        )
      );
      return;
    }

    const token = await getIdToken();
    if (!token) {
      throw new Error('Please sign in to cancel your appointment.');
    }
    const result = await cancelAppointmentBooking(
      token,
      appointment.id,
      cancellationReason
    );
    setDbAppointments((prev) =>
      prev.map((item) =>
        item.id === appointment.id
          ? {
              ...item,
              status: 'cancelled',
              cancellationReason: result.cancellationReason,
            }
          : item
      )
    );
    void loadDoctors();
  };

  const handleCompleteAppointment = async (appointment: BookedAppointment) => {
    if (appointment.isPreview || !user) {
      setPreviewAppointments((prev) =>
        prev.map((item) =>
          item.id === appointment.id ? { ...item, status: 'completed' } : item
        )
      );
      return;
    }

    const token = await getIdToken();
    if (!token) {
      throw new Error('Please sign in to mark your appointment as completed.');
    }
    await completeAppointmentBooking(token, appointment.id);
    setDbAppointments((prev) =>
      prev.map((item) =>
        item.id === appointment.id ? { ...item, status: 'completed' } : item
      )
    );
  };

  const handleLeaveReview = (appointment: BookedAppointment) => {
    setReviewTarget({
      doctorId: appointment.doctorId,
      appointmentId: appointment.id,
    });
    setActiveSection('specialists');
  };

  const handleSubmitDoctorReview = async (payload: {
    doctorId: number;
    appointmentId: number;
    rating: number;
    comment: string;
  }): Promise<DoctorReviewItem> => {
    const targetAppointment = combinedAppointments.find(
      (appt) =>
        appt.id === payload.appointmentId && appt.doctorId === payload.doctorId
    );
    if (!targetAppointment || targetAppointment.status !== 'completed') {
      throw new Error(
        'You can only leave a review after an appointment is marked as completed.'
      );
    }

    if (targetAppointment.isPreview || !user) {
      const createdReview: DoctorReviewItem = {
        id: Date.now(),
        doctorId: payload.doctorId,
        appointmentId: payload.appointmentId,
        patientName: formatReviewerDisplayName(targetAppointment.patientName),
        rating: payload.rating,
        visitReason:
          targetAppointment.reasonForVisit.trim().slice(0, 120) ||
          'Specialist Consultation',
        comment: payload.comment.trim(),
        visitedOn: targetAppointment.appointmentDate,
      };

      setLocalReviewsByDoctor((prev) => ({
        ...prev,
        [payload.doctorId]: [createdReview, ...(prev[payload.doctorId] ?? [])],
      }));

      setDoctors((prev) =>
        prev.map((doc) => {
          if (doc.id !== payload.doctorId) return doc;
          const nextStats = calculateUpdatedDoctorRating(
            doc.reviewSummary?.averageRating ?? doc.rating,
            doc.reviewSummary?.totalReviews ?? doc.reviewCount,
            payload.rating
          );
          return {
            ...doc,
            rating: nextStats.rating,
            reviewCount: nextStats.reviewCount,
            reviewSummary: {
              averageRating: nextStats.rating,
              totalReviews: nextStats.reviewCount,
              recommendRate: doc.reviewSummary?.recommendRate ?? 98,
              latestHighlight: createdReview,
            },
          };
        })
      );

      setPreviewAppointments((prev) =>
        prev.map((item) =>
          item.id === payload.appointmentId
            ? { ...item, hasReview: true, reviewRating: payload.rating }
            : item
        )
      );

      return createdReview;
    }

    const token = await getIdToken();
    if (!token) {
      throw new Error('Please sign in to submit your review.');
    }

    const result = await submitDoctorReviewBooking(token, payload.doctorId, {
      appointmentId: payload.appointmentId,
      rating: payload.rating,
      comment: payload.comment,
    });

    setDoctors((prev) =>
      prev.map((doc) =>
        doc.id === payload.doctorId
          ? {
              ...doc,
              rating: result.doctorRating,
              reviewCount: result.doctorReviewCount,
              reviewSummary: result.summary,
            }
          : doc
      )
    );

    setDbAppointments((prev) =>
      prev.map((item) =>
        item.id === payload.appointmentId
          ? { ...item, hasReview: true, reviewRating: payload.rating }
          : item
      )
    );

    return result.review;
  };

  const handleRescheduleAppointment = async (
    appointment: BookedAppointment,
    newSlot: TimeSlotItem
  ) => {
    if (appointment.isPreview || !user) {
      setPreviewAppointments((prev) =>
        prev.map((item) =>
          item.id === appointment.id
            ? {
                ...item,
                slotId: newSlot.id,
                appointmentDate: newSlot.slotDate,
                startTime: newSlot.startTime,
                endTime: newSlot.endTime,
              }
            : item
        )
      );
      return;
    }

    const token = await getIdToken();
    if (!token) {
      throw new Error('Please sign in to reschedule your appointment.');
    }
    const updated = await rescheduleAppointmentBooking(
      token,
      appointment.id,
      newSlot.id
    );
    setDbAppointments((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    void loadDoctors();
  };

  const handleSavePatientProfile = async (
    payload: Omit<PatientProfile, 'id' | 'userId' | 'updatedAt'>
  ) => {
    if (!user) {
      setPreviewProfile({
        id: 1,
        userId: 1,
        ...payload,
      });
      return;
    }

    const token = await getIdToken();
    if (!token) {
      throw new Error('Please sign in to save your patient profile.');
    }
    const saved = await savePatientProfile(token, payload);
    setPatientProfile(saved);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onOpenProfile={handleOpenProfile}
        onQuickBook={handleQuickBook}
        appointmentCount={activeConfirmedCount}
      />

      {authError && (
        <div
          role="alert"
          className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="font-semibold underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeSection === 'specialists' && (
          <>
            <HeroSection
              totalSpecialists={doctors.length}
              totalSpecialties={totalSpecialties}
              totalOpenSlots={totalOpenSlots}
              onExploreSpecialists={handleExploreSpecialists}
              onQuickBook={handleQuickBook}
            />
            <DoctorDirectory
              doctors={doctors}
              loading={doctorsLoading}
              error={doctorsError}
              completedAppointments={completedAppointments}
              localReviewsByDoctor={localReviewsByDoctor}
              reviewTarget={reviewTarget}
              onClearReviewTarget={() => setReviewTarget(null)}
              onSubmitReview={handleSubmitDoctorReview}
              onRetry={() => void loadDoctors()}
              onSelectDoctor={(doc) => setBookingDoctor(doc)}
            />
          </>
        )}

        {activeSection === 'appointments' && (
          <AppointmentsPanel
            appointments={combinedAppointments}
            loading={appointmentsLoading}
            error={appointmentsError}
            previewBookedSlotIds={previewBookedSlotIds}
            onCancelAppointment={handleCancelAppointment}
            onCompleteAppointment={handleCompleteAppointment}
            onLeaveReview={handleLeaveReview}
            onRescheduleAppointment={handleRescheduleAppointment}
            onBrowseSpecialists={() => setActiveSection('specialists')}
          />
        )}

        {activeSection === 'support' && (
          <FaqSection
            onQuickBook={handleQuickBook}
            onOpenProfile={handleOpenProfile}
            onViewAppointments={() => setActiveSection('appointments')}
          />
        )}

        {activeSection === 'profile' && (
          <PatientProfilePanel
            patientProfile={activePatientProfile}
            loading={appointmentsLoading}
            onSavePatientProfile={handleSavePatientProfile}
            onViewAppointments={() => setActiveSection('appointments')}
            onBrowseSpecialists={() => setActiveSection('specialists')}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-display font-bold text-slate-900 text-sm">
              MedQueue
            </p>
            <p className="mt-1">
              North &amp; West Pavilions · Clinical Scheduling Portal
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveSection('specialists')}
              className="hover:text-slate-900 transition-colors"
            >
              Specialists
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('appointments')}
              className="hover:text-slate-900 transition-colors"
            >
              My Appointments
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('support')}
              className="hover:text-slate-900 transition-colors"
            >
              Patient Support
            </button>
            <button
              type="button"
              onClick={handleOpenProfile}
              className="hover:text-slate-900 transition-colors"
            >
              Patient Profile
            </button>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {bookingDoctor && (
          <BookingDrawer
            doctor={bookingDoctor}
            patientProfile={activePatientProfile}
            previewBookedSlotIds={previewBookedSlotIds}
            onClose={() => setBookingDoctor(null)}
            onBookingConfirmed={handleBookingConfirmed}
            onViewAppointments={() => setActiveSection('appointments')}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <MeridianAppContent />
      </AuthProvider>
    </MotionConfig>
  );
}
