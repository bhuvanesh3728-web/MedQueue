import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  ShieldCheck,
  Smartphone,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  createAppointmentBooking,
  fetchDoctorSlots,
  type BookedAppointment,
  type PatientProfile,
} from '../lib/api';
import {
  derivePaymentStatus,
  extractCardLast4,
  formatInrCurrency,
  formatPaymentSummary,
  formatReferenceCode,
  formatTime12h,
  generateUpcomingDates,
  getTodayIsoDate,
  hasValidationErrors,
  validatePatientIntake,
  validatePaymentDetails,
  type DoctorSummary,
  type PatientIntakeErrors,
  type PaymentErrors,
  type PaymentMethod,
  type TimeSlotItem,
} from '../utils/bookingLogic';

interface BookingDrawerProps {
  doctor: DoctorSummary | null;
  patientProfile: PatientProfile | null;
  previewBookedSlotIds: Set<number>;
  onClose: () => void;
  onBookingConfirmed: (
    appointment: BookedAppointment,
    isPreview: boolean,
    submittedProfile: Omit<PatientProfile, 'id' | 'userId' | 'updatedAt'>
  ) => void;
  onViewAppointments: () => void;
}

type BookingStep = 'slot' | 'patient' | 'payment' | 'confirmed';

export function BookingDrawer({
  doctor,
  patientProfile,
  previewBookedSlotIds,
  onClose,
  onBookingConfirmed,
  onViewAppointments,
}: BookingDrawerProps) {
  const { user, signInWithGoogle, getIdToken } = useAuth();
  const upcomingDates = useMemo(
    () => generateUpcomingDates(getTodayIsoDate(), 7),
    []
  );

  const [step, setStep] = useState<BookingStep>('slot');
  const [selectedDate, setSelectedDate] = useState(upcomingDates[0].isoDate);
  const [slots, setSlots] = useState<TimeSlotItem[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlotItem | null>(null);
  const [visitType, setVisitType] = useState<'in_person' | 'telehealth'>('in_person');

  // Patient form state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [formErrors, setFormErrors] = useState<PatientIntakeErrors>({});

  // Payment step state (sensitive card inputs stay strictly in client memory for validation only)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('card');
  const [cardholderName, setCardholderName] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [upiId, setUpiId] = useState('');
  const [insuranceMemberId, setInsuranceMemberId] = useState('');
  const [paymentErrors, setPaymentErrors] = useState<PaymentErrors>({});

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] =
    useState<BookedAppointment | null>(null);

  // Reset drawer state when doctor changes
  useEffect(() => {
    if (!doctor) {
      return;
    }
    setStep('slot');
    setSelectedDate(upcomingDates[0].isoDate);
    setSelectedSlot(null);
    setVisitType('in_person');
    setFormErrors({});
    setPaymentMethod('card');
    setCardNumber('');
    setCardExpiry('');
    setCardCvc('');
    setUpiId('');
    setInsuranceMemberId('');
    setPaymentErrors({});
    setSubmitError(null);
    setConfirmedBooking(null);
  }, [doctor, upcomingDates]);

  // Prefill patient details from saved profile or Google account when opening
  useEffect(() => {
    if (!doctor) {
      return;
    }
    if (patientProfile) {
      setFullName(patientProfile.fullName);
      setEmail(patientProfile.email);
      setPhone(patientProfile.phone);
      setDateOfBirth(patientProfile.dateOfBirth);
      setGender(patientProfile.gender);
      setBloodGroup(patientProfile.bloodGroup || '');
      setInsuranceProvider(patientProfile.insuranceProvider || '');
      setMedicalNotes(patientProfile.medicalNotes || '');
    } else if (user) {
      setFullName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [doctor, patientProfile, user]);

  // Fetch live PostgreSQL slots for doctor + date
  useEffect(() => {
    if (!doctor) {
      return;
    }
    let cancelled = false;
    setSlotsLoading(true);
    setSlotsError(null);

    fetchDoctorSlots(doctor.id, selectedDate)
      .then((fetched) => {
        if (!cancelled) {
          setSlots(fetched);
          setSelectedSlot((current) => {
            if (!current) return null;
            const match = fetched.find((s) => s.id === current.id);
            if (!match || match.isBooked || previewBookedSlotIds.has(match.id)) {
              return null;
            }
            return match;
          });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setSlotsError(
            err instanceof Error
              ? err.message
              : 'Could not load available time slots.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSlotsLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [doctor, selectedDate, previewBookedSlotIds]);

  if (!doctor) {
    return null;
  }

  const effectiveSlots = slots.map((slot) => ({
    ...slot,
    isBooked: slot.isBooked || previewBookedSlotIds.has(slot.id),
  }));

  const availableCount = effectiveSlots.filter((s) => !s.isBooked).length;

  const validateForm = () => {
    const errors = validatePatientIntake({
      fullName,
      email,
      phone,
      dateOfBirth,
      gender,
      bloodGroup,
      insuranceProvider,
      medicalNotes,
      visitType,
      reasonForVisit,
    });
    setFormErrors(errors);
    return !hasValidationErrors(errors);
  };

  const validatePayment = () => {
    const errors = validatePaymentDetails({
      method: paymentMethod,
      cardholderName: cardholderName || fullName,
      cardNumber,
      expiry: cardExpiry,
      cvc: cardCvc,
      upiId,
      insuranceMemberId,
    });
    setPaymentErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!selectedSlot) {
      setStep('slot');
      return;
    }
    if (!validateForm()) {
      return;
    }
    if (!cardholderName.trim() && fullName.trim()) {
      setCardholderName(fullName.trim());
    }
    setPaymentErrors({});
    setStep('payment');
  };

  const handleConfirmAuthenticated = async () => {
    setSubmitError(null);
    if (!selectedSlot) {
      setStep('slot');
      return;
    }
    if (!validateForm()) {
      setStep('patient');
      return;
    }
    if (!validatePayment()) {
      return;
    }

    const last4 =
      paymentMethod === 'card' ? extractCardLast4(cardNumber) : null;

    setSubmitting(true);
    try {
      let token = await getIdToken();
      if (!token) {
        const signedInUser = await signInWithGoogle();
        if (!signedInUser) {
          setSubmitting(false);
          return;
        }
        token = await signedInUser.getIdToken();
      }

      const appointment = await createAppointmentBooking(token, {
        doctorId: doctor.id,
        slotId: selectedSlot.id,
        visitType,
        reasonForVisit: reasonForVisit.trim(),
        paymentMethod,
        paymentLast4: last4,
        patient: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          dateOfBirth: dateOfBirth.trim(),
          gender: gender.trim(),
          bloodGroup: bloodGroup.trim() || undefined,
          insuranceProvider: insuranceProvider.trim() || undefined,
          medicalNotes: medicalNotes.trim() || undefined,
        },
      });

      setCardNumber('');
      setCardCvc('');
      setUpiId('');
      setConfirmedBooking(appointment);
      setStep('confirmed');
      onBookingConfirmed(appointment, false, {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        dateOfBirth: dateOfBirth.trim(),
        gender: gender.trim(),
        bloodGroup: bloodGroup.trim() || null,
        insuranceProvider: insuranceProvider.trim() || null,
        medicalNotes: medicalNotes.trim() || null,
      });
    } catch (error: unknown) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Booking could not be completed. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmPreview = () => {
    setSubmitError(null);
    if (!selectedSlot) {
      setStep('slot');
      return;
    }
    if (!validateForm()) {
      setStep('patient');
      return;
    }
    if (!validatePayment()) {
      return;
    }

    const last4 =
      paymentMethod === 'card' ? extractCardLast4(cardNumber) : null;
    const suffix = Math.random().toString(36).slice(2, 6);
    const previewAppointment: BookedAppointment = {
      id: Date.now(),
      referenceCode: formatReferenceCode(selectedSlot.slotDate, suffix),
      doctorId: doctor.id,
      slotId: selectedSlot.id,
      appointmentDate: selectedSlot.slotDate,
      startTime: selectedSlot.startTime,
      endTime: selectedSlot.endTime,
      visitType,
      reasonForVisit: reasonForVisit.trim(),
      patientName: fullName.trim(),
      patientEmail: email.trim(),
      patientPhone: phone.trim(),
      patientDob: dateOfBirth.trim(),
      consultationFee: doctor.consultationFee,
      paymentMethod,
      paymentStatus: derivePaymentStatus(paymentMethod),
      paymentLast4: last4,
      status: 'confirmed',
      cancellationReason: null,
      isPreview: true,
      doctor: {
        id: doctor.id,
        fullName: doctor.fullName,
        credentials: doctor.credentials,
        specialty: doctor.specialty,
        department: doctor.department,
        location: doctor.location,
        avatarUrl: doctor.avatarUrl,
      },
    };

    setCardNumber('');
    setCardCvc('');
    setUpiId('');
    setConfirmedBooking(previewAppointment);
    setStep('confirmed');
    onBookingConfirmed(previewAppointment, true, {
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      dateOfBirth: dateOfBirth.trim(),
      gender: gender.trim(),
      bloodGroup: bloodGroup.trim() || null,
      insuranceProvider: insuranceProvider.trim() || null,
      medicalNotes: medicalNotes.trim() || null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-drawer-title"
    >
      {/* Backdrop click target */}
      <button
        type="button"
        aria-label="Close booking panel"
        onClick={onClose}
        className="flex-1 cursor-default"
      />

      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
      >
        {/* Drawer Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-6 py-5 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-teal-700 font-mono tabular-nums">
              {doctor.specialty} · {formatInrCurrency(doctor.consultationFee)} Consultation
            </p>
            <h2
              id="booking-drawer-title"
              className="text-lg font-bold text-slate-950 truncate"
            >
              {doctor.fullName}, {doctor.credentials}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200/80 flex flex-wrap items-center gap-2.5 text-xs font-medium">
          <span
            className={
              step === 'slot' ? 'text-teal-800 font-semibold' : 'text-slate-500'
            }
          >
            1. Date &amp; Time
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span
            className={
              step === 'patient'
                ? 'text-teal-800 font-semibold'
                : 'text-slate-500'
            }
          >
            2. Patient Details
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span
            className={
              step === 'payment'
                ? 'text-teal-800 font-semibold'
                : 'text-slate-500'
            }
          >
            3. Payment
          </span>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <span
            className={
              step === 'confirmed'
                ? 'text-teal-800 font-semibold'
                : 'text-slate-500'
            }
          >
            4. Confirmed
          </span>
        </div>

        {/* Animated Step Body */}
        <div className="flex-1 p-6">
          <AnimatePresence mode="wait">
            {step === 'slot' && (
              <motion.div
                key="step-slot"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-7"
              >
                {/* Visit Mode */}
                <div>
                  <p className="text-sm font-semibold text-slate-900 mb-3">
                    Consultation Format
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setVisitType('in_person')}
                      className={`p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                        visitType === 'in_person'
                          ? 'border-teal-700 bg-teal-50/60 text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <MapPin className="w-4 h-4 text-teal-700" aria-hidden="true" />
                        <span>In-Person Visit</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 truncate">
                        {doctor.location}
                      </p>
                    </button>

                    <button
                      type="button"
                      disabled={!doctor.acceptsTelehealth}
                      onClick={() => setVisitType('telehealth')}
                      className={`p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                        !doctor.acceptsTelehealth
                          ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                          : visitType === 'telehealth'
                          ? 'border-teal-700 bg-teal-50/60 text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Video className="w-4 h-4 text-teal-700" aria-hidden="true" />
                        <span>Telehealth Video</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {doctor.acceptsTelehealth
                          ? 'Encrypted HD clinical video'
                          : 'In-person exams only'}
                      </p>
                    </button>
                  </div>
                </div>

                {/* Date Picker Strip */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-slate-900">
                      Choose Appointment Date
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {selectedDate}
                    </p>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                    {upcomingDates.map((d) => {
                      const active = selectedDate === d.isoDate;
                      return (
                        <button
                          key={d.isoDate}
                          type="button"
                          onClick={() => {
                            setSelectedDate(d.isoDate);
                            setSelectedSlot(null);
                          }}
                          aria-label={`Select date ${d.fullLabel}`}
                          aria-pressed={active}
                          className={`py-2.5 px-2 rounded-xl border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                            active
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className={`block text-[11px] font-medium ${
                              active ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            {d.weekdayShort}
                          </span>
                          <span className="block mt-0.5 text-base font-bold font-mono tabular-nums">
                            {d.dayNumber}
                          </span>
                          <span
                            className={`block text-[11px] ${
                              active ? 'text-teal-100' : 'text-slate-400'
                            }`}
                          >
                            {d.monthShort}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Available Time Slots */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-semibold text-slate-900">
                      Available 30-Minute Time Slots
                    </p>
                    {!slotsLoading && !slotsError && (
                      <p className="text-xs text-slate-600 font-mono tabular-nums">
                        {availableCount} open of {effectiveSlots.length}
                      </p>
                    )}
                  </div>

                  {slotsLoading && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 animate-pulse">
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <div key={n} className="h-14 rounded-xl bg-slate-100" />
                      ))}
                    </div>
                  )}

                  {!slotsLoading && slotsError && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 text-sm text-rose-800"
                    >
                      {slotsError}
                    </div>
                  )}

                  {!slotsLoading && !slotsError && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {effectiveSlots.map((slot) => {
                        const isSelected = selectedSlot?.id === slot.id;
                        return (
                          <motion.button
                            key={slot.id}
                            type="button"
                            disabled={slot.isBooked}
                            whileTap={!slot.isBooked ? { scale: 0.97 } : undefined}
                            onClick={() => setSelectedSlot(slot)}
                            aria-label={`${formatTime12h(slot.startTime)} to ${formatTime12h(
                              slot.endTime
                            )}, ${slot.isBooked ? 'Booked' : 'Available'}`}
                            aria-pressed={isSelected}
                            className={`p-3 rounded-xl border text-left duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                              slot.isBooked
                                ? 'border-slate-100 bg-slate-50 text-slate-400 cursor-not-allowed'
                                : isSelected
                                ? 'border-teal-700 bg-teal-700 text-white shadow-sm'
                                : 'border-slate-200 bg-white text-slate-900 hover:border-teal-600'
                            }`}
                          >
                            <span className="block text-sm font-semibold font-mono tabular-nums">
                              {formatTime12h(slot.startTime)}
                            </span>
                            <span
                              className={`block mt-0.5 text-[11px] font-medium ${
                                slot.isBooked
                                  ? 'text-slate-400'
                                  : isSelected
                                  ? 'text-teal-50'
                                  : 'text-teal-700'
                              }`}
                            >
                              {slot.isBooked
                                ? 'Booked'
                                : isSelected
                                ? 'Selected'
                                : 'Available'}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Continue Action */}
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
                  <div className="text-xs text-slate-600">
                    {selectedSlot ? (
                      <span className="font-mono tabular-nums text-slate-900 font-medium">
                        Selected: {selectedSlot.slotDate} at{' '}
                        {formatTime12h(selectedSlot.startTime)}
                      </span>
                    ) : (
                      <span>Choose an available slot above to continue.</span>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!selectedSlot}
                    onClick={() => setStep('patient')}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:bg-slate-200 disabled:text-slate-500 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                  >
                    Continue to Patient Details
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'patient' && selectedSlot && (
              <motion.form
                key="step-patient"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                noValidate
                onSubmit={handleProceedToPayment}
                className="space-y-5"
              >
                {/* Selected Slot Summary Bar */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-3 text-slate-800 font-mono tabular-nums">
                    <Calendar className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    <span>{selectedSlot.slotDate}</span>
                    <span aria-hidden="true">·</span>
                    <Clock className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    <span>
                      {formatTime12h(selectedSlot.startTime)} –{' '}
                      {formatTime12h(selectedSlot.endTime)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep('slot')}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Change slot</span>
                  </button>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800"
                  >
                    {submitError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="patient-full-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Patient Full Name *
                    </label>
                    <input
                      id="patient-full-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (formErrors.fullName) {
                          setFormErrors((prev) => ({ ...prev, fullName: undefined }));
                        }
                      }}
                      placeholder="Maya Lin"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                    />
                    {formErrors.fullName && (
                      <p className="mt-1 text-xs text-rose-600">{formErrors.fullName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="patient-email"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Email Address *
                    </label>
                    <input
                      id="patient-email"
                      type="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (formErrors.email) {
                          setFormErrors((prev) => ({ ...prev, email: undefined }));
                        }
                      }}
                      placeholder="maya.lin@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                    />
                    {formErrors.email && (
                      <p className="mt-1 text-xs text-rose-600">{formErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="patient-phone"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Phone Number *
                    </label>
                    <input
                      id="patient-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (formErrors.phone) {
                          setFormErrors((prev) => ({ ...prev, phone: undefined }));
                        }
                      }}
                      placeholder="+1 (415) 555-0194"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                    />
                    {formErrors.phone && (
                      <p className="mt-1 text-xs text-rose-600">{formErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="patient-dob"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Date of Birth *
                    </label>
                    <input
                      id="patient-dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(e) => {
                        setDateOfBirth(e.target.value);
                        if (formErrors.dateOfBirth) {
                          setFormErrors((prev) => ({
                            ...prev,
                            dateOfBirth: undefined,
                          }));
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl font-mono tabular-nums focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                    />
                    {formErrors.dateOfBirth && (
                      <p className="mt-1 text-xs text-rose-600">
                        {formErrors.dateOfBirth}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="patient-gender"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Gender *
                    </label>
                    <select
                      id="patient-gender"
                      value={gender}
                      onChange={(e) => {
                        setGender(e.target.value);
                        if (formErrors.gender) {
                          setFormErrors((prev) => ({ ...prev, gender: undefined }));
                        }
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                    >
                      <option value="">Select gender</option>
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                    {formErrors.gender && (
                      <p className="mt-1 text-xs text-rose-600">{formErrors.gender}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="patient-blood-group"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Blood Group (Optional)
                    </label>
                    <select
                      id="patient-blood-group"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                    >
                      <option value="">Not specified</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="patient-insurance"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Insurance Provider (Optional)
                  </label>
                  <input
                    id="patient-insurance"
                    type="text"
                    value={insuranceProvider}
                    onChange={(e) => setInsuranceProvider(e.target.value)}
                    placeholder="BlueCross BlueShield, Aetna, or Self-Pay"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="patient-reason"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Reason for Visit *
                  </label>
                  <textarea
                    id="patient-reason"
                    rows={3}
                    value={reasonForVisit}
                    onChange={(e) => {
                      setReasonForVisit(e.target.value);
                      if (formErrors.reasonForVisit) {
                        setFormErrors((prev) => ({
                          ...prev,
                          reasonForVisit: undefined,
                        }));
                      }
                    }}
                    placeholder="Describe your symptoms, consultation goal, or follow-up questions..."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                  {formErrors.reasonForVisit && (
                    <p className="mt-1 text-xs text-rose-600">
                      {formErrors.reasonForVisit}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="patient-notes"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Allergies or Current Medications (Optional)
                  </label>
                  <input
                    id="patient-notes"
                    type="text"
                    value={medicalNotes}
                    onChange={(e) => setMedicalNotes(e.target.value)}
                    placeholder="Penicillin allergy, daily vitamin D, etc."
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep('slot')}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 rounded-xl"
                  >
                    Back
                  </button>

                  <button
                    type="submit"
                    className="px-6 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                  >
                    Continue to Payment
                  </button>
                </div>
              </motion.form>
            )}

            {step === 'payment' && selectedSlot && (
              <motion.form
                key="step-payment"
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -18 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleConfirmAuthenticated();
                }}
                className="space-y-6"
              >
                {/* Visit & Fee Summary */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-xs font-semibold text-slate-500">
                      Consultation Summary
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep('patient')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit patient details</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-slate-950">
                      {doctor.fullName} · {selectedSlot.slotDate} at{' '}
                      {formatTime12h(selectedSlot.startTime)}
                    </span>
                    <span className="font-mono tabular-nums font-bold text-slate-950">
                      {formatInrCurrency(doctor.consultationFee)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Patient: {fullName.trim()} ({email.trim()})
                  </p>
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-xl border border-rose-200 bg-rose-50 text-sm text-rose-800"
                  >
                    {submitError}
                  </div>
                )}

                {/* Payment Method Selector */}
                <div>
                  <p className="text-sm font-semibold text-slate-900 mb-3">
                    Select Payment Method
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Payment method options"
                    className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'card'}
                      onClick={() => {
                        setPaymentMethod('card');
                        setPaymentErrors({});
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                        paymentMethod === 'card'
                          ? 'border-teal-700 bg-teal-50/60 text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <CreditCard
                          className="w-4 h-4 text-teal-700 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Card</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Credit or debit card
                      </p>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'upi'}
                      onClick={() => {
                        setPaymentMethod('upi');
                        setPaymentErrors({});
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                        paymentMethod === 'upi'
                          ? 'border-teal-700 bg-teal-50/60 text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Smartphone
                          className="w-4 h-4 text-teal-700 shrink-0"
                          aria-hidden="true"
                        />
                        <span>UPI</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Instant UPI ID payment
                      </p>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'insurance'}
                      onClick={() => {
                        setPaymentMethod('insurance');
                        setPaymentErrors({});
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                        paymentMethod === 'insurance'
                          ? 'border-teal-700 bg-teal-50/60 text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <ShieldCheck
                          className="w-4 h-4 text-teal-700 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Insurance</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Apply plan co-pay
                      </p>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={paymentMethod === 'clinic'}
                      onClick={() => {
                        setPaymentMethod('clinic');
                        setPaymentErrors({});
                      }}
                      className={`p-3.5 rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                        paymentMethod === 'clinic'
                          ? 'border-teal-700 bg-teal-50/60 text-slate-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Building2
                          className="w-4 h-4 text-teal-700 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Pay at Clinic</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Settle at check-in
                      </p>
                    </button>
                  </div>
                </div>

                {/* Method-Specific Fields */}
                {paymentMethod === 'card' && (
                  <div className="space-y-4 pt-1">
                    <div>
                      <label
                        htmlFor="payment-cardholder"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Cardholder Name *
                      </label>
                      <input
                        id="payment-cardholder"
                        type="text"
                        autoComplete="cc-name"
                        value={cardholderName}
                        onChange={(e) => {
                          setCardholderName(e.target.value);
                          if (paymentErrors.cardholderName) {
                            setPaymentErrors((prev) => ({
                              ...prev,
                              cardholderName: undefined,
                            }));
                          }
                        }}
                        placeholder="Maya Lin"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                      />
                      {paymentErrors.cardholderName && (
                        <p className="mt-1 text-xs text-rose-600">
                          {paymentErrors.cardholderName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="payment-card-number"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Card Number *
                      </label>
                      <input
                        id="payment-card-number"
                        type="text"
                        inputMode="numeric"
                        autoComplete="cc-number"
                        value={cardNumber}
                        onChange={(e) => {
                          setCardNumber(e.target.value);
                          if (paymentErrors.cardNumber) {
                            setPaymentErrors((prev) => ({
                              ...prev,
                              cardNumber: undefined,
                            }));
                          }
                        }}
                        placeholder="4242 4242 4242 4242"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                      />
                      {paymentErrors.cardNumber && (
                        <p className="mt-1 text-xs text-rose-600">
                          {paymentErrors.cardNumber}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="payment-expiry"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Expiry (MM/YY) *
                        </label>
                        <input
                          id="payment-expiry"
                          type="text"
                          inputMode="numeric"
                          autoComplete="cc-exp"
                          value={cardExpiry}
                          onChange={(e) => {
                            setCardExpiry(e.target.value);
                            if (paymentErrors.expiry) {
                              setPaymentErrors((prev) => ({
                                ...prev,
                                expiry: undefined,
                              }));
                            }
                          }}
                          placeholder="08/28"
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                        />
                        {paymentErrors.expiry && (
                          <p className="mt-1 text-xs text-rose-600">
                            {paymentErrors.expiry}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="payment-cvc"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          Security Code (CVC) *
                        </label>
                        <input
                          id="payment-cvc"
                          type="password"
                          inputMode="numeric"
                          autoComplete="cc-csc"
                          maxLength={4}
                          value={cardCvc}
                          onChange={(e) => {
                            setCardCvc(e.target.value);
                            if (paymentErrors.cvc) {
                              setPaymentErrors((prev) => ({
                                ...prev,
                                cvc: undefined,
                              }));
                            }
                          }}
                          placeholder="412"
                          className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                        />
                        {paymentErrors.cvc && (
                          <p className="mt-1 text-xs text-rose-600">
                            {paymentErrors.cvc}
                          </p>
                        )}
                      </div>
                    </div>

                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      <Lock
                        className="w-3.5 h-3.5 text-teal-700 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Card numbers and security codes are validated locally and
                        never stored on our servers—only the last 4 digits appear
                        on your receipt.
                      </span>
                    </p>
                  </div>
                )}

                {paymentMethod === 'upi' && (
                  <div className="space-y-4 pt-1">
                    <div>
                      <label
                        htmlFor="payment-upi-id"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        UPI ID *
                      </label>
                      <input
                        id="payment-upi-id"
                        type="text"
                        autoComplete="off"
                        value={upiId}
                        onChange={(e) => {
                          setUpiId(e.target.value);
                          if (paymentErrors.upiId) {
                            setPaymentErrors((prev) => ({
                              ...prev,
                              upiId: undefined,
                            }));
                          }
                        }}
                        placeholder="maya.lin@okaxis"
                        className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                      />
                      {paymentErrors.upiId && (
                        <p className="mt-1 text-xs text-rose-600">
                          {paymentErrors.upiId}
                        </p>
                      )}
                    </div>

                    <p className="flex items-center gap-2 text-xs text-slate-500">
                      <Lock
                        className="w-3.5 h-3.5 text-teal-700 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Your UPI ID is validated locally—no UPI PIN or bank
                        credentials are collected or stored on our servers.
                      </span>
                    </p>
                  </div>
                )}

                {paymentMethod === 'insurance' && (
                  <div className="space-y-4 pt-1">
                    <div>
                      <label
                        htmlFor="payment-insurance-provider"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Insurance Provider
                      </label>
                      <input
                        id="payment-insurance-provider"
                        type="text"
                        value={insuranceProvider}
                        onChange={(e) => setInsuranceProvider(e.target.value)}
                        placeholder="Aetna PPO, BlueCross BlueShield, etc."
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="payment-insurance-member-id"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Member / Policy ID *
                      </label>
                      <input
                        id="payment-insurance-member-id"
                        type="text"
                        value={insuranceMemberId}
                        onChange={(e) => {
                          setInsuranceMemberId(e.target.value);
                          if (paymentErrors.insuranceMemberId) {
                            setPaymentErrors((prev) => ({
                              ...prev,
                              insuranceMemberId: undefined,
                            }));
                          }
                        }}
                        placeholder="MH-8841209"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                      />
                      {paymentErrors.insuranceMemberId && (
                        <p className="mt-1 text-xs text-rose-600">
                          {paymentErrors.insuranceMemberId}
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Eligibility and applicable co-pay are verified before your
                      consultation. No upfront charge is billed today.
                    </p>
                  </div>
                )}

                {paymentMethod === 'clinic' && (
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-600 leading-relaxed">
                    You can settle the{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatInrCurrency(doctor.consultationFee)}
                    </span>{' '}
                    consultation fee at the MedQueue reception desk when
                    you arrive or via your post-visit billing statement.
                  </div>
                )}

                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep('patient')}
                      className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 rounded-xl"
                    >
                      Back
                    </button>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                    >
                      {submitting
                        ? 'Completing Booking...'
                        : user
                        ? paymentMethod === 'card' || paymentMethod === 'upi'
                          ? `Pay ${formatInrCurrency(doctor.consultationFee)} & Confirm`
                          : 'Confirm Appointment'
                        : 'Sign in with Google & Confirm'}
                    </button>
                  </div>

                  {!user && (
                    <div className="flex items-center justify-between gap-4 pt-2 text-xs text-slate-500">
                      <span>
                        Sign in to save appointments permanently to your patient
                        account.
                      </span>
                      <button
                        type="button"
                        onClick={handleConfirmPreview}
                        className="font-semibold text-teal-700 hover:text-teal-900 underline underline-offset-4 whitespace-nowrap shrink-0"
                      >
                        Try Preview Booking
                      </button>
                    </div>
                  )}
                </div>
              </motion.form>
            )}

            {step === 'confirmed' && confirmedBooking && (
              <motion.div
                key="step-confirmed"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-6 py-2"
              >
                <div className="flex items-start gap-4">
                  <CheckCircle2
                    className="w-8 h-8 text-teal-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-xl font-bold text-slate-950">
                      Appointment Confirmed
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Your consultation with {confirmedBooking.doctor.fullName} is
                      scheduled. Keep your booking reference handy at check-in.
                    </p>
                  </div>
                </div>

                {confirmedBooking.isPreview && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                    Preview mode booking active for this browser session. Sign in
                    with Google in the Profile menu to save future bookings to
                    your persistent clinical account.
                  </p>
                )}

                <dl className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-slate-50/70 px-5">
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Booking Reference</dt>
                    <dd className="font-mono font-bold text-slate-950 tabular-nums">
                      {confirmedBooking.referenceCode}
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Specialist</dt>
                    <dd className="font-semibold text-slate-900">
                      {confirmedBooking.doctor.fullName} ·{' '}
                      {confirmedBooking.doctor.specialty}
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Date &amp; Time</dt>
                    <dd className="font-mono tabular-nums font-medium text-slate-900">
                      {confirmedBooking.appointmentDate} ·{' '}
                      {formatTime12h(confirmedBooking.startTime)}
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Visit Format</dt>
                    <dd className="font-medium text-slate-900">
                      {confirmedBooking.visitType === 'telehealth'
                        ? 'Telehealth Video'
                        : `In-Person (${confirmedBooking.doctor.location})`}
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Patient</dt>
                    <dd className="font-medium text-slate-900">
                      {confirmedBooking.patientName} ({confirmedBooking.patientPhone})
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Consultation Fee</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-950">
                      {formatInrCurrency(confirmedBooking.consultationFee)}
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between text-sm">
                    <dt className="text-slate-500">Payment</dt>
                    <dd className="font-medium text-teal-800">
                      {formatPaymentSummary(
                        confirmedBooking.paymentMethod ?? 'clinic',
                        confirmedBooking.paymentStatus ?? 'pay_at_clinic',
                        confirmedBooking.paymentLast4
                      )}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 rounded-xl"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewAppointments();
                    }}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
                  >
                    View My Appointments
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
}
