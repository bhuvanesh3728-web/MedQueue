import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { patients, type PatientRecord } from '../db/schema.ts';

export interface UpsertPatientPayload {
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  bloodGroup?: string | null;
  insuranceProvider?: string | null;
  medicalNotes?: string | null;
}

export async function getPatientByUserId(
  userId: number
): Promise<PatientRecord | null> {
  try {
    const rows = await db
      .select()
      .from(patients)
      .where(eq(patients.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getPatientByUserId:', error);
    throw new Error('Unable to load patient details. Please try again later.', {
      cause: error,
    });
  }
}

export async function upsertPatientProfile(
  userId: number,
  payload: UpsertPatientPayload
): Promise<PatientRecord> {
  try {
    const result = await db
      .insert(patients)
      .values({
        userId,
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        dateOfBirth: payload.dateOfBirth.trim(),
        gender: payload.gender.trim(),
        bloodGroup: payload.bloodGroup?.trim() || null,
        insuranceProvider: payload.insuranceProvider?.trim() || null,
        medicalNotes: payload.medicalNotes?.trim() || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: patients.userId,
        set: {
          fullName: payload.fullName.trim(),
          email: payload.email.trim(),
          phone: payload.phone.trim(),
          dateOfBirth: payload.dateOfBirth.trim(),
          gender: payload.gender.trim(),
          bloodGroup: payload.bloodGroup?.trim() || null,
          insuranceProvider: payload.insuranceProvider?.trim() || null,
          medicalNotes: payload.medicalNotes?.trim() || null,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in upsertPatientProfile:', error);
    throw new Error('Unable to save patient details. Please try again later.', {
      cause: error,
    });
  }
}
