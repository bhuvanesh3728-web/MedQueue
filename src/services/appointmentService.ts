import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  doctorReviews,
  doctors,
  patients,
  timeSlots,
} from '../db/schema.ts';
import {
  derivePaymentStatus,
  formatReferenceCode,
  type PaymentMethod,
} from '../utils/bookingLogic.ts';

export class BookingServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface CreateAppointmentInput {
  userId: number;
  doctorId: number;
  slotId: number;
  visitType: 'in_person' | 'telehealth';
  reasonForVisit: string;
  paymentMethod?: PaymentMethod;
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

export interface AppointmentWithDoctor {
  id: number;
  referenceCode: string;
  doctorId: number;
  slotId: number | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  visitType: string;
  reasonForVisit: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  patientDob: string;
  consultationFee: number;
  paymentMethod: string;
  paymentStatus: string;
  paymentLast4: string | null;
  status: string;
  cancellationReason: string | null;
  hasReview?: boolean;
  reviewRating?: number | null;
  createdAt: Date;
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

export async function listUserAppointments(
  userId: number
): Promise<AppointmentWithDoctor[]> {
  try {
    const rows = await db
      .select({
        id: appointments.id,
        referenceCode: appointments.referenceCode,
        doctorId: appointments.doctorId,
        slotId: appointments.slotId,
        appointmentDate: appointments.appointmentDate,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        visitType: appointments.visitType,
        reasonForVisit: appointments.reasonForVisit,
        patientName: appointments.patientName,
        patientEmail: appointments.patientEmail,
        patientPhone: appointments.patientPhone,
        patientDob: appointments.patientDob,
        consultationFee: appointments.consultationFee,
        paymentMethod: appointments.paymentMethod,
        paymentStatus: appointments.paymentStatus,
        paymentLast4: appointments.paymentLast4,
        status: appointments.status,
        cancellationReason: appointments.cancellationReason,
        reviewId: doctorReviews.id,
        reviewRating: doctorReviews.rating,
        createdAt: appointments.createdAt,
        doctor: {
          id: doctors.id,
          fullName: doctors.fullName,
          credentials: doctors.credentials,
          specialty: doctors.specialty,
          department: doctors.department,
          location: doctors.location,
          avatarUrl: doctors.avatarUrl,
        },
      })
      .from(appointments)
      .innerJoin(doctors, eq(appointments.doctorId, doctors.id))
      .leftJoin(doctorReviews, eq(doctorReviews.appointmentId, appointments.id))
      .where(eq(appointments.userId, userId))
      .orderBy(desc(appointments.createdAt));

    return rows.map(({ reviewId, ...rest }) => ({
      ...rest,
      hasReview: reviewId !== null,
      reviewRating: rest.reviewRating ?? null,
    }));
  } catch (error) {
    console.error('Database query failed in listUserAppointments:', error);
    throw new Error('Unable to fetch your appointments. Please try again later.', {
      cause: error,
    });
  }
}

export async function createAppointment(
  input: CreateAppointmentInput
): Promise<AppointmentWithDoctor> {
  try {
    return await db.transaction(async (tx) => {
      const doctorRows = await tx
        .select()
        .from(doctors)
        .where(eq(doctors.id, input.doctorId))
        .limit(1);
      const doctor = doctorRows[0];
      if (!doctor) {
        throw new BookingServiceError('Selected specialist was not found.', 404);
      }

      if (input.visitType === 'telehealth' && !doctor.acceptsTelehealth) {
        throw new BookingServiceError(
          `${doctor.fullName} conducts in-person consultations only.`,
          400
        );
      }

      // Atomically claim the slot only if it belongs to this doctor and is currently unbooked
      const claimedSlots = await tx
        .update(timeSlots)
        .set({ isBooked: true })
        .where(
          and(
            eq(timeSlots.id, input.slotId),
            eq(timeSlots.doctorId, input.doctorId),
            eq(timeSlots.isBooked, false)
          )
        )
        .returning();

      const slot = claimedSlots[0];
      if (!slot) {
        throw new BookingServiceError(
          'This time slot is no longer available. Please choose another time.',
          409
        );
      }

      const upsertedPatients = await tx
        .insert(patients)
        .values({
          userId: input.userId,
          fullName: input.patient.fullName.trim(),
          email: input.patient.email.trim(),
          phone: input.patient.phone.trim(),
          dateOfBirth: input.patient.dateOfBirth.trim(),
          gender: input.patient.gender.trim(),
          bloodGroup: input.patient.bloodGroup?.trim() || null,
          insuranceProvider: input.patient.insuranceProvider?.trim() || null,
          medicalNotes: input.patient.medicalNotes?.trim() || null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: patients.userId,
          set: {
            fullName: input.patient.fullName.trim(),
            email: input.patient.email.trim(),
            phone: input.patient.phone.trim(),
            dateOfBirth: input.patient.dateOfBirth.trim(),
            gender: input.patient.gender.trim(),
            bloodGroup: input.patient.bloodGroup?.trim() || null,
            insuranceProvider: input.patient.insuranceProvider?.trim() || null,
            medicalNotes: input.patient.medicalNotes?.trim() || null,
            updatedAt: new Date(),
          },
        })
        .returning();

      const patientRecord = upsertedPatients[0];
      const randomHex = crypto.randomBytes(2).toString('hex');
      const referenceCode = formatReferenceCode(slot.slotDate, randomHex);

      const paymentMethod: PaymentMethod = input.paymentMethod ?? 'clinic';
      const paymentStatus = derivePaymentStatus(paymentMethod);
      const paymentLast4 =
        paymentMethod === 'card' && input.paymentLast4 && /^\d{4}$/.test(input.paymentLast4)
          ? input.paymentLast4
          : null;

      const createdRows = await tx
        .insert(appointments)
        .values({
          referenceCode,
          userId: input.userId,
          patientId: patientRecord.id,
          doctorId: doctor.id,
          slotId: slot.id,
          appointmentDate: slot.slotDate,
          startTime: slot.startTime,
          endTime: slot.endTime,
          visitType: input.visitType,
          reasonForVisit: input.reasonForVisit.trim(),
          patientName: patientRecord.fullName,
          patientEmail: patientRecord.email,
          patientPhone: patientRecord.phone,
          patientDob: patientRecord.dateOfBirth,
          consultationFee: doctor.consultationFee,
          paymentMethod,
          paymentStatus,
          paymentLast4,
          status: 'confirmed',
          cancellationReason: null,
        })
        .returning();

      const created = createdRows[0];

      return {
        id: created.id,
        referenceCode: created.referenceCode,
        doctorId: created.doctorId,
        slotId: created.slotId,
        appointmentDate: created.appointmentDate,
        startTime: created.startTime,
        endTime: created.endTime,
        visitType: created.visitType,
        reasonForVisit: created.reasonForVisit,
        patientName: created.patientName,
        patientEmail: created.patientEmail,
        patientPhone: created.patientPhone,
        patientDob: created.patientDob,
        consultationFee: created.consultationFee,
        paymentMethod: created.paymentMethod,
        paymentStatus: created.paymentStatus,
        paymentLast4: created.paymentLast4,
        status: created.status,
        cancellationReason: created.cancellationReason,
        createdAt: created.createdAt,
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
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      throw error;
    }
    console.error('Database query failed in createAppointment:', error);
    throw new Error('Unable to complete appointment booking. Please try again later.', {
      cause: error,
    });
  }
}

export async function cancelAppointment(
  userId: number,
  appointmentId: number,
  cancellationReason: string
): Promise<{ id: number; status: string; cancellationReason: string }> {
  try {
    const cleanReason = cancellationReason.trim();
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.id, appointmentId),
            eq(appointments.userId, userId)
          )
        )
        .limit(1);

      const existing = rows[0];
      if (!existing) {
        throw new BookingServiceError('Appointment not found.', 404);
      }

      if (existing.status === 'cancelled') {
        return {
          id: existing.id,
          status: 'cancelled',
          cancellationReason: existing.cancellationReason || cleanReason,
        };
      }

      await tx
        .update(appointments)
        .set({
          status: 'cancelled',
          cancellationReason: cleanReason,
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, existing.id));

      if (existing.slotId) {
        await tx
          .update(timeSlots)
          .set({ isBooked: false })
          .where(eq(timeSlots.id, existing.slotId));
      }

      return {
        id: existing.id,
        status: 'cancelled',
        cancellationReason: cleanReason,
      };
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      throw error;
    }
    console.error('Database query failed in cancelAppointment:', error);
    throw new Error('Unable to cancel appointment. Please try again later.', {
      cause: error,
    });
  }
}

export async function completeAppointment(
  userId: number,
  appointmentId: number
): Promise<{ id: number; status: 'completed' }> {
  try {
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.id, appointmentId),
            eq(appointments.userId, userId)
          )
        )
        .limit(1);

      const existing = rows[0];
      if (!existing) {
        throw new BookingServiceError('Appointment not found.', 404);
      }

      if (existing.status === 'cancelled') {
        throw new BookingServiceError(
          'Cancelled appointments cannot be marked as completed.',
          400
        );
      }

      if (existing.status === 'completed') {
        return { id: existing.id, status: 'completed' as const };
      }

      await tx
        .update(appointments)
        .set({
          status: 'completed',
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, existing.id));

      return { id: existing.id, status: 'completed' as const };
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      throw error;
    }
    console.error('Database query failed in completeAppointment:', error);
    throw new Error('Unable to mark appointment as completed. Please try again later.', {
      cause: error,
    });
  }
}

export async function rescheduleAppointment(
  userId: number,
  appointmentId: number,
  newSlotId: number
): Promise<AppointmentWithDoctor> {
  try {
    return await db.transaction(async (tx) => {
      const rows = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.id, appointmentId),
            eq(appointments.userId, userId)
          )
        )
        .limit(1);

      const existing = rows[0];
      if (!existing) {
        throw new BookingServiceError('Appointment not found.', 404);
      }
      if (existing.status === 'cancelled') {
        throw new BookingServiceError(
          'Cancelled appointments cannot be rescheduled.',
          400
        );
      }

      const claimed = await tx
        .update(timeSlots)
        .set({ isBooked: true })
        .where(
          and(
            eq(timeSlots.id, newSlotId),
            eq(timeSlots.doctorId, existing.doctorId),
            eq(timeSlots.isBooked, false)
          )
        )
        .returning();

      const nextSlot = claimed[0];
      if (!nextSlot) {
        throw new BookingServiceError(
          'Selected time slot is unavailable. Please choose another time.',
          409
        );
      }

      if (existing.slotId && existing.slotId !== nextSlot.id) {
        await tx
          .update(timeSlots)
          .set({ isBooked: false })
          .where(eq(timeSlots.id, existing.slotId));
      }

      const updatedRows = await tx
        .update(appointments)
        .set({
          slotId: nextSlot.id,
          appointmentDate: nextSlot.slotDate,
          startTime: nextSlot.startTime,
          endTime: nextSlot.endTime,
          updatedAt: new Date(),
        })
        .where(eq(appointments.id, existing.id))
        .returning();

      const updated = updatedRows[0];
      const doctorRows = await tx
        .select()
        .from(doctors)
        .where(eq(doctors.id, updated.doctorId))
        .limit(1);
      const doctor = doctorRows[0];

      return {
        id: updated.id,
        referenceCode: updated.referenceCode,
        doctorId: updated.doctorId,
        slotId: updated.slotId,
        appointmentDate: updated.appointmentDate,
        startTime: updated.startTime,
        endTime: updated.endTime,
        visitType: updated.visitType,
        reasonForVisit: updated.reasonForVisit,
        patientName: updated.patientName,
        patientEmail: updated.patientEmail,
        patientPhone: updated.patientPhone,
        patientDob: updated.patientDob,
        consultationFee: updated.consultationFee,
        paymentMethod: updated.paymentMethod,
        paymentStatus: updated.paymentStatus,
        paymentLast4: updated.paymentLast4,
        status: updated.status,
        cancellationReason: updated.cancellationReason,
        createdAt: updated.createdAt,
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
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      throw error;
    }
    console.error('Database query failed in rescheduleAppointment:', error);
    throw new Error('Unable to reschedule appointment. Please try again later.', {
      cause: error,
    });
  }
}
