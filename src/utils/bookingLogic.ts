export interface DoctorReviewItem {
  id: number;
  doctorId: number;
  appointmentId?: number | null;
  patientName: string;
  rating: number;
  visitReason: string;
  comment: string;
  visitedOn: string;
}

export interface DoctorReviewSummary {
  averageRating: string;
  totalReviews: number;
  recommendRate: number;
  latestHighlight: DoctorReviewItem | null;
}

export interface DoctorSummary {
  id: number;
  slug: string;
  fullName: string;
  credentials: string;
  specialty: string;
  department: string;
  experienceYears: number;
  consultationFee: number;
  rating: string;
  reviewCount: number;
  location: string;
  languages: string;
  bio: string;
  education: string;
  avatarUrl: string;
  acceptsTelehealth: boolean;
  availableSlotsCount?: number;
  nextAvailableSlot?: {
    slotDate: string;
    startTime: string;
  } | null;
  reviewSummary?: DoctorReviewSummary;
}

export interface TimeSlotItem {
  id: number;
  doctorId: number;
  slotDate: string;
  startTime: string;
  endTime: string;
  isBooked: boolean;
}

export interface PatientIntakeInput {
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup?: string;
  insuranceProvider?: string;
  medicalNotes?: string;
  visitType: 'in_person' | 'telehealth';
  reasonForVisit: string;
}

export interface PatientIntakeErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  reasonForVisit?: string;
}

export interface BookableDateOption {
  isoDate: string;
  weekdayShort: string;
  dayNumber: string;
  monthShort: string;
  fullLabel: string;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateUpcomingDates(
  startIsoDate: string,
  count: number = 7
): BookableDateOption[] {
  const [year, month, day] = startIsoDate.split('-').map(Number);
  const base = new Date(Date.UTC(year, month - 1, day));
  const results: BookableDateOption[] = [];

  for (let offset = 0; offset < count; offset++) {
    const current = new Date(base.getTime() + offset * 86_400_000);
    const isoDate = formatIsoDateUtc(current);
    const weekdayShort = WEEKDAYS[current.getUTCDay()];
    const monthShort = MONTHS[current.getUTCMonth()];
    const dayNumber = String(current.getUTCDate());
    results.push({
      isoDate,
      weekdayShort,
      dayNumber,
      monthShort,
      fullLabel: `${weekdayShort}, ${monthShort} ${dayNumber}`,
    });
  }

  return results;
}

export function formatTime12h(time24: string): string {
  const [hourStr, minuteStr] = time24.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return time24;
  }
  const period = hour >= 12 ? 'PM' : 'AM';
  const normalizedHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${normalizedHour}:${String(minute).padStart(2, '0')} ${period}`;
}

export function generateDailySlotTemplates(
  doctorIndex: number
): Array<{ startTime: string; endTime: string; preBooked: boolean }> {
  const schedules: Array<Array<{ start: string; end: string }>> = [
    [
      { start: '09:00', end: '09:30' },
      { start: '09:30', end: '10:00' },
      { start: '10:30', end: '11:00' },
      { start: '11:30', end: '12:00' },
      { start: '14:00', end: '14:30' },
      { start: '15:00', end: '15:30' },
      { start: '16:00', end: '16:30' },
    ],
    [
      { start: '09:30', end: '10:00' },
      { start: '10:00', end: '10:30' },
      { start: '11:00', end: '11:30' },
      { start: '13:30', end: '14:00' },
      { start: '14:30', end: '15:00' },
      { start: '15:30', end: '16:00' },
    ],
    [
      { start: '09:00', end: '09:30' },
      { start: '10:00', end: '10:30' },
      { start: '11:00', end: '11:30' },
      { start: '13:00', end: '13:30' },
      { start: '14:00', end: '14:30' },
      { start: '15:00', end: '15:30' },
      { start: '16:30', end: '17:00' },
    ],
    [
      { start: '08:30', end: '09:00' },
      { start: '09:30', end: '10:00' },
      { start: '10:30', end: '11:00' },
      { start: '13:30', end: '14:00' },
      { start: '14:30', end: '15:00' },
      { start: '16:00', end: '16:30' },
    ],
    [
      { start: '09:00', end: '09:30' },
      { start: '10:00', end: '10:30' },
      { start: '10:30', end: '11:00' },
      { start: '11:30', end: '12:00' },
      { start: '14:00', end: '14:30' },
      { start: '15:30', end: '16:00' },
    ],
  ];

  const chosen = schedules[Math.abs(doctorIndex) % schedules.length];
  return chosen.map((slot, idx) => ({
    startTime: slot.start,
    endTime: slot.end,
    // Keep one realistic mid-morning slot pre-occupied on day 0 while ensuring plenty remain open
    preBooked: idx === 1,
  }));
}

export function formatReferenceCode(dateIso: string, suffix: string): string {
  const compact = dateIso.replace(/-/g, '').slice(2, 6);
  const cleanSuffix = suffix.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
  return `MH-${compact}-${cleanSuffix.padEnd(4, 'X')}`;
}

export function validatePatientIntake(
  input: PatientIntakeInput
): PatientIntakeErrors {
  const errors: PatientIntakeErrors = {};

  const fullName = input.fullName.trim();
  if (!fullName) {
    errors.fullName = 'Patient full name is required.';
  } else if (fullName.length < 2) {
    errors.fullName = 'Please enter at least 2 characters for the patient name.';
  }

  const email = input.email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email) {
    errors.email = 'Email address is required for confirmation.';
  } else if (!emailPattern.test(email)) {
    errors.email = 'Enter a valid email address (for example, name@domain.com).';
  }

  const phoneDigits = input.phone.replace(/\D/g, '');
  if (!input.phone.trim()) {
    errors.phone = 'Contact phone number is required.';
  } else if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    errors.phone = 'Enter a valid phone number with 10 to 15 digits.';
  }

  const dob = input.dateOfBirth.trim();
  if (!dob) {
    errors.dateOfBirth = 'Date of birth is required.';
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    errors.dateOfBirth = 'Use YYYY-MM-DD format for date of birth.';
  }

  if (!input.gender.trim()) {
    errors.gender = 'Please select gender.';
  }

  const reason = input.reasonForVisit.trim();
  if (!reason) {
    errors.reasonForVisit = 'Briefly describe the reason for this visit.';
  } else if (reason.length < 5) {
    errors.reasonForVisit = 'Please include at least 5 characters about your symptoms or visit goal.';
  }

  return errors;
}

export function hasValidationErrors(errors: PatientIntakeErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function filterDoctors(
  doctors: DoctorSummary[],
  specialty: string,
  searchQuery: string
): DoctorSummary[] {
  const normalizedSpecialty = specialty.trim().toLowerCase();
  const normalizedQuery = searchQuery.trim().toLowerCase();

  return doctors.filter((doctor) => {
    const matchesSpecialty =
      !normalizedSpecialty ||
      normalizedSpecialty === 'all' ||
      doctor.specialty.toLowerCase() === normalizedSpecialty;

    if (!matchesSpecialty) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const haystack = [
      doctor.fullName,
      doctor.specialty,
      doctor.department,
      doctor.location,
      doctor.education,
      doctor.languages,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function getNextAvailableSlot(
  slots: TimeSlotItem[]
): TimeSlotItem | null {
  const available = slots
    .filter((slot) => !slot.isBooked)
    .sort((a, b) => {
      if (a.slotDate !== b.slotDate) {
        return a.slotDate.localeCompare(b.slotDate);
      }
      return a.startTime.localeCompare(b.startTime);
    });

  return available[0] ?? null;
}

export function computeReviewSummary(
  reviews: DoctorReviewItem[],
  fallbackRating: string = '0.0',
  fallbackCount: number = 0
): DoctorReviewSummary {
  if (reviews.length === 0) {
    const parsedFallback = Number.parseFloat(fallbackRating);
    return {
      averageRating: Number.isNaN(parsedFallback)
        ? '0.0'
        : parsedFallback.toFixed(1),
      totalReviews: Math.max(0, fallbackCount),
      recommendRate: parsedFallback >= 4.5 ? 98 : parsedFallback >= 4 ? 92 : 0,
      latestHighlight: null,
    };
  }

  const sorted = [...reviews].sort((a, b) =>
    b.visitedOn.localeCompare(a.visitedOn)
  );
  const sum = sorted.reduce((acc, item) => acc + item.rating, 0);
  const avg = sum / sorted.length;
  const recommended = sorted.filter((item) => item.rating >= 4).length;
  const recommendRate = Math.round((recommended / sorted.length) * 100);

  return {
    averageRating: avg.toFixed(1),
    totalReviews: Math.max(sorted.length, fallbackCount),
    recommendRate,
    latestHighlight: sorted[0] ?? null,
  };
}

export type PaymentMethod = 'card' | 'upi' | 'insurance' | 'clinic';
export type PaymentStatus = 'paid' | 'insurance_verified' | 'pay_at_clinic';

export interface PaymentInput {
  method: PaymentMethod;
  cardholderName?: string;
  cardNumber?: string;
  expiry?: string;
  cvc?: string;
  upiId?: string;
  insuranceMemberId?: string;
}

export interface PaymentErrors {
  cardholderName?: string;
  cardNumber?: string;
  expiry?: string;
  cvc?: string;
  upiId?: string;
  insuranceMemberId?: string;
}

export function derivePaymentStatus(method: PaymentMethod): PaymentStatus {
  if (method === 'card' || method === 'upi') return 'paid';
  if (method === 'insurance') return 'insurance_verified';
  return 'pay_at_clinic';
}

export function extractCardLast4(cardNumber: string): string | null {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 4) return null;
  return digits.slice(-4);
}

export function validatePaymentDetails(input: PaymentInput): PaymentErrors {
  const errors: PaymentErrors = {};

  if (input.method === 'card') {
    const holder = (input.cardholderName ?? '').trim();
    if (holder.length < 2) {
      errors.cardholderName = 'Enter the cardholder name as shown on the card.';
    }

    const digits = (input.cardNumber ?? '').replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) {
      errors.cardNumber = 'Enter a valid 13 to 19 digit card number.';
    }

    const expiry = (input.expiry ?? '').trim();
    const expiryMatch = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
    if (!expiryMatch) {
      errors.expiry = 'Use MM/YY format (for example, 08/28).';
    }

    const cvcDigits = (input.cvc ?? '').replace(/\D/g, '');
    if (cvcDigits.length < 3 || cvcDigits.length > 4) {
      errors.cvc = 'Enter a 3 or 4 digit security code.';
    }
  } else if (input.method === 'upi') {
    const upi = (input.upiId ?? '').trim();
    const upiPattern = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
    if (!upi || !upiPattern.test(upi)) {
      errors.upiId =
        'Enter a valid UPI ID (for example, name@upi or name@okaxis).';
    }
  } else if (input.method === 'insurance') {
    const memberId = (input.insuranceMemberId ?? '').trim();
    if (memberId.length < 4) {
      errors.insuranceMemberId =
        'Enter your insurance member ID (at least 4 characters).';
    }
  }

  return errors;
}

export function formatPaymentSummary(
  method: string,
  status: string,
  last4?: string | null
): string {
  if (method === 'card') {
    const suffix = last4 ? ` ending in ${last4}` : '';
    return status === 'paid' ? `Card${suffix} · Paid` : `Card${suffix}`;
  }
  if (method === 'upi') {
    return status === 'paid' ? 'UPI · Paid' : 'UPI';
  }
  if (method === 'insurance') {
    return 'Insurance Co-Pay · Verified';
  }
  return 'Pay at Clinic · Due at Check-In';
}

export const CANCELLATION_REASONS = [
  'Schedule conflict',
  'Symptoms resolved',
  'Choosing a different specialist',
  'Insurance or cost concern',
  'Other',
] as const;

export function validateCancellationReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (!trimmed) {
    return 'Please select or enter a reason for cancelling this appointment.';
  }
  if (trimmed.length < 3) {
    return 'Please provide at least 3 characters explaining the cancellation reason.';
  }
  if (trimmed.length > 400) {
    return 'Cancellation reason must be 400 characters or fewer.';
  }
  return null;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatInrCurrency(amount: number): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return inrFormatter.format(safeAmount);
}

export interface ReviewSubmissionInput {
  rating: number;
  comment: string;
}

export interface ReviewSubmissionErrors {
  rating?: string;
  comment?: string;
}

export const STAR_RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export function validateReviewSubmission(
  input: ReviewSubmissionInput
): ReviewSubmissionErrors {
  const errors: ReviewSubmissionErrors = {};
  if (
    !Number.isInteger(input.rating) ||
    input.rating < 1 ||
    input.rating > 5
  ) {
    errors.rating = 'Please select a star rating from 1 to 5.';
  }

  const trimmed = input.comment.trim();
  if (!trimmed) {
    errors.comment = 'Please share a brief review of your consultation.';
  } else if (trimmed.length < 10) {
    errors.comment = 'Please write at least 10 characters about your experience.';
  } else if (trimmed.length > 600) {
    errors.comment = 'Review feedback must be 600 characters or fewer.';
  }

  return errors;
}

export function calculateUpdatedDoctorRating(
  currentRating: string,
  currentCount: number,
  newRating: number
): { rating: string; reviewCount: number } {
  const parsedCurrent = Number.parseFloat(currentRating);
  const safeCurrent = Number.isFinite(parsedCurrent) ? parsedCurrent : 0;
  const safeCount = Math.max(0, Math.floor(currentCount));
  const clampedNew = Math.min(5, Math.max(1, Math.round(newRating)));
  const nextCount = safeCount + 1;
  const nextAverage = (safeCurrent * safeCount + clampedNew) / nextCount;

  return {
    rating: nextAverage.toFixed(1),
    reviewCount: nextCount,
  };
}

export function formatReviewerDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'Verified Patient';
  }
  if (parts.length === 1) {
    return parts[0];
  }
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}


