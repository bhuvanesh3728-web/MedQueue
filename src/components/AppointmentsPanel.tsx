import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  MapPin,
  RefreshCw,
  Star,
  Video,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { fetchDoctorSlots, type BookedAppointment } from '../lib/api';
import {
  CANCELLATION_REASONS,
  formatInrCurrency,
  formatPaymentSummary,
  formatTime12h,
  generateUpcomingDates,
  getTodayIsoDate,
  validateCancellationReason,
  type TimeSlotItem,
} from '../utils/bookingLogic';

interface AppointmentsPanelProps {
  appointments: BookedAppointment[];
  loading: boolean;
  error: string | null;
  previewBookedSlotIds: Set<number>;
  onCancelAppointment: (
    appointment: BookedAppointment,
    cancellationReason: string
  ) => Promise<void>;
  onCompleteAppointment: (appointment: BookedAppointment) => Promise<void>;
  onLeaveReview: (appointment: BookedAppointment) => void;
  onRescheduleAppointment: (
    appointment: BookedAppointment,
    newSlot: TimeSlotItem
  ) => Promise<void>;
  onBrowseSpecialists: () => void;
}

export function AppointmentsPanel({
  appointments,
  loading,
  error,
  previewBookedSlotIds,
  onCancelAppointment,
  onCompleteAppointment,
  onLeaveReview,
  onRescheduleAppointment,
  onBrowseSpecialists,
}: AppointmentsPanelProps) {
  const { user, signInWithGoogle } = useAuth();
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'confirmed' | 'completed' | 'cancelled'
  >('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Reschedule state
  const [rescheduleTarget, setRescheduleTarget] = useState<BookedAppointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(getTodayIsoDate());
  const [rescheduleSlots, setRescheduleSlots] = useState<TimeSlotItem[]>([]);
  const [rescheduleLoading, setRescheduleLoading] = useState(false);

  // Cancellation reason prompt state
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [selectedCancelReason, setSelectedCancelReason] = useState<string>('');
  const [customCancelNote, setCustomCancelNote] = useState<string>('');
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);

  const upcomingDates = generateUpcomingDates(getTodayIsoDate(), 7);

  useEffect(() => {
    if (!rescheduleTarget) {
      return;
    }
    let cancelled = false;
    setRescheduleLoading(true);
    fetchDoctorSlots(rescheduleTarget.doctorId, rescheduleDate)
      .then((fetched) => {
        if (!cancelled) {
          setRescheduleSlots(fetched);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRescheduleSlots([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setRescheduleLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [rescheduleTarget, rescheduleDate]);

  const filteredAppointments = appointments.filter((item) => {
    if (statusFilter === 'all') return true;
    return item.status === statusFilter;
  });

  const openCancelPrompt = (item: BookedAppointment) => {
    setActionError(null);
    setCancelReasonError(null);
    if (cancelTargetId === item.id) {
      setCancelTargetId(null);
      return;
    }
    setRescheduleTarget(null);
    setCancelTargetId(item.id);
    setSelectedCancelReason('');
    setCustomCancelNote('');
  };

  const handleConfirmCancel = async (item: BookedAppointment) => {
    setActionError(null);
    setCancelReasonError(null);

    const combinedReason =
      selectedCancelReason === 'Other'
        ? customCancelNote.trim()
        : selectedCancelReason
        ? customCancelNote.trim()
          ? `${selectedCancelReason} — ${customCancelNote.trim()}`
          : selectedCancelReason
        : customCancelNote.trim();

    const validationMsg = validateCancellationReason(combinedReason);
    if (validationMsg) {
      setCancelReasonError(validationMsg);
      return;
    }

    setBusyId(item.id);
    try {
      await onCancelAppointment(item, combinedReason);
      setCancelTargetId(null);
      setSelectedCancelReason('');
      setCustomCancelNote('');
      if (rescheduleTarget?.id === item.id) {
        setRescheduleTarget(null);
      }
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to cancel appointment.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkCompleted = async (item: BookedAppointment) => {
    setActionError(null);
    setCancelTargetId(null);
    setRescheduleTarget(null);
    setBusyId(item.id);
    try {
      await onCompleteAppointment(item);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Unable to mark appointment as completed.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePickRescheduleSlot = async (slot: TimeSlotItem) => {
    if (!rescheduleTarget) return;
    setActionError(null);
    setBusyId(rescheduleTarget.id);
    try {
      await onRescheduleAppointment(rescheduleTarget, slot);
      setRescheduleTarget(null);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to reschedule appointment.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950">
            My Appointments
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Review confirmed specialist visits, reschedule open 30-minute slots,
            or cancel upcoming bookings in real time.
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseSpecialists}
          className="self-start md:self-auto px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
        >
          Book New Appointment
        </button>
      </div>

      {!user && (
        <div className="mt-6 p-5 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-950">
              Sign in with Google to sync bookings across devices
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Preview bookings created in this session appear below. Signing in
              connects your schedule directly to your secure account.
            </p>
          </div>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      <div className="mt-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-950">
            Scheduled Visits ({filteredAppointments.length})
          </h2>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'confirmed', 'completed', 'cancelled'] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors ${
                      statusFilter === tab
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800"
            >
              {actionError}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          {loading ? (
            <div className="space-y-4 animate-pulse">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-2xl bg-white border border-slate-200"
                />
              ))}
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
              <p className="text-base font-semibold text-slate-900">
                No appointments found in this view
              </p>
              <p className="mt-1.5 text-sm text-slate-600">
                Select a board-certified specialist and pick an open 30-minute
                slot to schedule your consultation.
              </p>
              <button
                type="button"
                onClick={onBrowseSpecialists}
                className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
              >
                Explore Specialists
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredAppointments.map((item) => {
                const isCancelled = item.status === 'cancelled';
                const isCompleted = item.status === 'completed';
                const isRescheduling = rescheduleTarget?.id === item.id;
                const isCancelling = cancelTargetId === item.id;
                return (
                  <motion.article
                    key={item.id}
                    layout
                    className="bg-white border border-slate-200 rounded-2xl p-6"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-semibold text-slate-500 tabular-nums">
                            {item.referenceCode}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              isCancelled
                                ? 'text-rose-700'
                                : isCompleted
                                ? 'text-emerald-700'
                                : 'text-teal-700'
                            }`}
                          >
                            {isCancelled ? (
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isCompleted ? (
                              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <CheckCircle2
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            )}
                            <span>
                              {isCancelled
                                ? 'Cancelled'
                                : isCompleted
                                ? 'Completed'
                                : 'Confirmed'}
                            </span>
                          </span>
                          {item.isPreview && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">
                                ·
                              </span>
                              <span className="text-amber-700 font-medium">
                                Preview Session
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1.5 text-lg font-bold text-slate-950">
                          {item.doctor.fullName}, {item.doctor.credentials}
                        </h3>
                        <p className="text-sm text-slate-600">
                          {item.doctor.specialty} · {item.doctor.department}
                        </p>
                      </div>

                      <div className="sm:text-right">
                        <p className="text-sm font-bold text-slate-950 font-mono tabular-nums flex sm:justify-end items-center gap-1.5">
                          <Calendar
                            className="w-4 h-4 text-teal-700"
                            aria-hidden="true"
                          />
                          <span>{item.appointmentDate}</span>
                        </p>
                        <p className="mt-1 text-sm text-slate-700 font-mono tabular-nums flex sm:justify-end items-center gap-1.5">
                          <Clock
                            className="w-4 h-4 text-slate-400"
                            aria-hidden="true"
                          />
                          <span>
                            {formatTime12h(item.startTime)} –{' '}
                            {formatTime12h(item.endTime)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600">
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-800">
                          Patient Details
                        </p>
                        <p>
                          {item.patientName} · DOB {item.patientDob}
                        </p>
                        <p>
                          {item.patientEmail} · {item.patientPhone}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <p className="font-semibold text-slate-800">
                          Visit Details
                        </p>
                        <p className="flex items-center gap-1.5">
                          {item.visitType === 'telehealth' ? (
                            <Video className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                          )}
                          <span>
                            {item.visitType === 'telehealth'
                              ? 'Telehealth Video Consultation'
                              : item.doctor.location}
                          </span>
                        </p>
                        <p className="text-slate-600">
                          Reason: {item.reasonForVisit}
                        </p>
                      </div>
                    </div>

                    {isCancelled && item.cancellationReason && (
                      <div className="mt-4 pt-3.5 border-t border-slate-100 text-xs text-rose-800">
                        <span className="font-semibold">
                          Cancellation Reason:{' '}
                        </span>
                        <span>{item.cancellationReason}</span>
                      </div>
                    )}

                    {!isCancelled && (
                      <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs text-slate-600 font-mono tabular-nums">
                          Fee: {formatInrCurrency(item.consultationFee)} ·{' '}
                          <span className="font-sans font-medium text-teal-800">
                            {formatPaymentSummary(
                              item.paymentMethod ?? 'clinic',
                              item.paymentStatus ?? 'pay_at_clinic',
                              item.paymentLast4
                            )}
                          </span>
                        </p>

                        {isCompleted ? (
                          <div className="flex items-center gap-2.5">
                            {item.hasReview ? (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                                <Star
                                  className="w-3.5 h-3.5 text-amber-500 fill-amber-500"
                                  aria-hidden="true"
                                />
                                <span>
                                  Review Submitted
                                  {item.reviewRating
                                    ? ` (${item.reviewRating}/5)`
                                    : ''}
                                </span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onLeaveReview(item)}
                                aria-label={`Leave a review for ${item.doctor.fullName}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                              >
                                <Star className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Leave Review</span>
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => void handleMarkCompleted(item)}
                              aria-label={`Mark appointment ${item.referenceCode} as completed`}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-60 rounded-lg transition-colors"
                            >
                              <CheckCheck
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>
                                {busyId === item.id
                                  ? 'Updating...'
                                  : 'Mark Completed'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => {
                                setCancelTargetId(null);
                                if (isRescheduling) {
                                  setRescheduleTarget(null);
                                } else {
                                  setRescheduleTarget(item);
                                  setRescheduleDate(item.appointmentDate);
                                }
                              }}
                              aria-label={`Reschedule appointment ${item.referenceCode}`}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                            >
                              <RefreshCw
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>
                                {isRescheduling
                                  ? 'Close Reschedule'
                                  : 'Reschedule'}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() => openCancelPrompt(item)}
                              aria-expanded={isCancelling}
                              aria-label={`Cancel appointment ${item.referenceCode}`}
                              className="px-3.5 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors"
                            >
                              {isCancelling ? 'Close' : 'Cancel Appointment'}
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Inline Cancellation Reason Prompt */}
                    {isCancelling && !isCancelled && !isCompleted && (
                      <div
                        role="region"
                        aria-label={`Reason for cancelling appointment ${item.referenceCode}`}
                        className="mt-4 pt-4 border-t border-rose-200 space-y-3.5"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            Why are you cancelling this appointment?
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            Sharing a brief reason helps our clinical desk
                            release the slot promptly and improve scheduling.
                          </p>
                        </div>

                        {cancelReasonError && (
                          <p
                            role="alert"
                            className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg"
                          >
                            {cancelReasonError}
                          </p>
                        )}

                        <div
                          role="radiogroup"
                          aria-label="Cancellation reason options"
                          className="flex flex-wrap gap-2"
                        >
                          {CANCELLATION_REASONS.map((reason) => {
                            const active = selectedCancelReason === reason;
                            return (
                              <button
                                key={reason}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                onClick={() => {
                                  setSelectedCancelReason(reason);
                                  setCancelReasonError(null);
                                }}
                                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                  active
                                    ? 'border-rose-700 bg-rose-700 text-white'
                                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                {reason}
                              </button>
                            );
                          })}
                        </div>

                        <div>
                          <label
                            htmlFor={`cancel-note-${item.id}`}
                            className="block text-xs font-semibold text-slate-700 mb-1"
                          >
                            {selectedCancelReason === 'Other'
                              ? 'Please describe your reason *'
                              : 'Additional details (Optional)'}
                          </label>
                          <textarea
                            id={`cancel-note-${item.id}`}
                            rows={2}
                            value={customCancelNote}
                            onChange={(e) => {
                              setCustomCancelNote(e.target.value);
                              if (cancelReasonError) {
                                setCancelReasonError(null);
                              }
                            }}
                            placeholder={
                              selectedCancelReason === 'Other'
                                ? 'Let us know why you need to cancel...'
                                : 'Add any helpful context for the clinic...'
                            }
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-rose-700 focus:ring-2 focus:ring-rose-700/15"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setCancelTargetId(null);
                              setCancelReasonError(null);
                            }}
                            className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-slate-950 rounded-lg"
                          >
                            Keep Appointment
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleConfirmCancel(item)}
                            className="px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 disabled:opacity-60 rounded-lg transition-colors"
                          >
                            {busyId === item.id
                              ? 'Cancelling...'
                              : 'Confirm Cancellation'}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Reschedule Slot Picker */}
                    {isRescheduling && !isCancelled && !isCompleted && (
                      <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">
                            Select a new open slot for {item.doctor.fullName}
                          </p>
                          <select
                            aria-label="Choose new appointment date"
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                          >
                            {upcomingDates.map((d) => (
                              <option key={d.isoDate} value={d.isoDate}>
                                {d.fullLabel} ({d.isoDate})
                              </option>
                            ))}
                          </select>
                        </div>

                        {rescheduleLoading ? (
                          <p className="text-xs text-slate-500">
                            Loading open slots...
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {rescheduleSlots
                              .filter(
                                (s) =>
                                  !s.isBooked &&
                                  !previewBookedSlotIds.has(s.id) &&
                                  s.id !== item.slotId
                              )
                              .map((slot) => (
                                <button
                                  key={slot.id}
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() => void handlePickRescheduleSlot(slot)}
                                  className="px-3 py-1.5 text-xs font-mono tabular-nums font-medium border border-slate-200 hover:border-teal-700 hover:bg-teal-50 text-slate-900 rounded-lg transition-colors"
                                >
                                  {formatTime12h(slot.startTime)}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.article>
                );
              })}
            </div>
          )}
      </div>
    </section>
  );
}
