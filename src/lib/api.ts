import type {
  DoctorReviewItem,
  DoctorReviewSummary,
  DoctorSummary,
  PaymentMethod,
  PaymentStatus,
  TimeSlotItem,
} from '../utils/bookingLogic';

export interface PatientProfile {
  id: number;
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup: string | null;
  insuranceProvider: string | null;
  medicalNotes: string | null;
  updatedAt?: string;
}

export interface BookedAppointment {
  id: number;
  referenceCode: string;
  doctorId: number;
  slotId: number | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  visitType: 'in_person' | 'telehealth';
  reasonForVisit: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  patientDob: string;
  consultationFee: number;
  paymentMethod?: PaymentMethod | string;
  paymentStatus?: PaymentStatus | string;
  paymentLast4?: string | null;
  status: 'confirmed' | 'cancelled' | 'completed';
  cancellationReason?: string | null;
  hasReview?: boolean;
  reviewRating?: number | null;
  isPreview?: boolean;
  doctor: {
    id: number;
    fullName: string;
    credentials: string;
    specialty: string;
    department: string;
    location: string;
    avatarUrl: string;
  };
}

export interface CreateBookingRequest {
  doctorId: number;
  slotId: number;
  visitType: 'in_person' | 'telehealth';
  reasonForVisit: string;
  paymentMethod: PaymentMethod;
  paymentLast4?: string | null;
  patient: {
    fullName: string;
    email: string;
    phone: string;
    dateOfBirth: string;
    gender: string;
    bloodGroup?: string;
    insuranceProvider?: string;
    medicalNotes?: string;
  };
}

async function handleJsonResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchDoctors(params?: {
  specialty?: string;
  search?: string;
}): Promise<DoctorSummary[]> {
  const query = new URLSearchParams();
  if (params?.specialty && params.specialty !== 'All') {
    query.set('specialty', params.specialty);
  }
  if (params?.search?.trim()) {
    query.set('search', params.search.trim());
  }
  const suffix = query.toString() ? `?${query.toString()}` : '';
  const res = await fetch(`/api/doctors${suffix}`);
  const data = await handleJsonResponse<{ doctors: DoctorSummary[] }>(res);
  return data.doctors;
}

export async function fetchDoctorSlots(
  doctorId: number,
  dateIso: string
): Promise<TimeSlotItem[]> {
  const res = await fetch(
    `/api/doctors/${doctorId}/slots?date=${encodeURIComponent(dateIso)}`
  );
  const data = await handleJsonResponse<{ slots: TimeSlotItem[] }>(res);
  return data.slots;
}

export async function fetchDoctorReviews(doctorId: number): Promise<{
  summary: DoctorReviewSummary;
  reviews: DoctorReviewItem[];
}> {
  const res = await fetch(`/api/doctors/${doctorId}/reviews`);
  return handleJsonResponse<{
    summary: DoctorReviewSummary;
    reviews: DoctorReviewItem[];
  }>(res);
}

export async function submitDoctorReviewBooking(
  token: string,
  doctorId: number,
  payload: {
    appointmentId: number;
    rating: number;
    comment: string;
  }
): Promise<{
  review: DoctorReviewItem;
  summary: DoctorReviewSummary;
  doctorRating: string;
  doctorReviewCount: number;
}> {
  const res = await fetch(`/api/doctors/${doctorId}/reviews`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return handleJsonResponse<{
    review: DoctorReviewItem;
    summary: DoctorReviewSummary;
    doctorRating: string;
    doctorReviewCount: number;
  }>(res);
}

export async function fetchPatientProfile(
  token: string
): Promise<PatientProfile | null> {
  const res = await fetch('/api/patients/me', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await handleJsonResponse<{ patient: PatientProfile | null }>(res);
  return data.patient;
}

export async function savePatientProfile(
  token: string,
  payload: Omit<PatientProfile, 'id' | 'userId' | 'updatedAt'>
): Promise<PatientProfile> {
  const res = await fetch('/api/patients/me', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await handleJsonResponse<{ patient: PatientProfile }>(res);
  return data.patient;
}

export async function fetchAppointments(
  token: string
): Promise<BookedAppointment[]> {
  const res = await fetch('/api/appointments', {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await handleJsonResponse<{ appointments: BookedAppointment[] }>(
    res
  );
  return data.appointments;
}

export async function createAppointmentBooking(
  token: string,
  payload: CreateBookingRequest
): Promise<BookedAppointment> {
  const res = await fetch('/api/appointments', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await handleJsonResponse<{ appointment: BookedAppointment }>(res);
  return data.appointment;
}

export async function cancelAppointmentBooking(
  token: string,
  appointmentId: number,
  cancellationReason: string
): Promise<{ id: number; status: string; cancellationReason: string }> {
  const res = await fetch(`/api/appointments/${appointmentId}/cancel`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ cancellationReason }),
  });
  return handleJsonResponse<{
    id: number;
    status: string;
    cancellationReason: string;
  }>(res);
}

export async function completeAppointmentBooking(
  token: string,
  appointmentId: number
): Promise<{ id: number; status: 'completed' }> {
  const res = await fetch(`/api/appointments/${appointmentId}/complete`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  return handleJsonResponse<{ id: number; status: 'completed' }>(res);
}

export async function rescheduleAppointmentBooking(
  token: string,
  appointmentId: number,
  newSlotId: number
): Promise<BookedAppointment> {
  const res = await fetch(`/api/appointments/${appointmentId}/reschedule`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ newSlotId }),
  });
  const data = await handleJsonResponse<{ appointment: BookedAppointment }>(res);
  return data.appointment;
}
