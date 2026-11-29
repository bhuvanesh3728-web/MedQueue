import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const doctors = pgTable('doctors', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  fullName: text('full_name').notNull(),
  credentials: text('credentials').notNull(),
  specialty: text('specialty').notNull(),
  department: text('department').notNull(),
  experienceYears: integer('experience_years').notNull(),
  consultationFee: integer('consultation_fee').notNull(),
  rating: text('rating').notNull(),
  reviewCount: integer('review_count').notNull(),
  location: text('location').notNull(),
  languages: text('languages').notNull(),
  bio: text('bio').notNull(),
  education: text('education').notNull(),
  avatarUrl: text('avatar_url').notNull(),
  acceptsTelehealth: boolean('accepts_telehealth').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const timeSlots = pgTable(
  'time_slots',
  {
    id: serial('id').primaryKey(),
    doctorId: integer('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    slotDate: text('slot_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time').notNull(), // e.g. 09:00
    endTime: text('end_time').notNull(), // e.g. 09:30
    isBooked: boolean('is_booked').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('time_slots_doctor_date_start_idx').on(
      table.doctorId,
      table.slotDate,
      table.startTime
    ),
    index('time_slots_doctor_date_idx').on(table.doctorId, table.slotDate),
  ]
);

export const doctorReviews = pgTable(
  'doctor_reviews',
  {
    id: serial('id').primaryKey(),
    doctorId: integer('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    appointmentId: integer('appointment_id').references(() => appointments.id, {
      onDelete: 'set null',
    }),
    patientName: text('patient_name').notNull(),
    rating: integer('rating').notNull(),
    visitReason: text('visit_reason').notNull(),
    comment: text('comment').notNull(),
    visitedOn: text('visited_on').notNull(), // YYYY-MM-DD
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('doctor_reviews_doctor_patient_date_idx').on(
      table.doctorId,
      table.patientName,
      table.visitedOn
    ),
    uniqueIndex('doctor_reviews_appointment_idx').on(table.appointmentId),
    index('doctor_reviews_doctor_idx').on(table.doctorId),
  ]
);

export const patients = pgTable('patients', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull(),
  dateOfBirth: text('date_of_birth').notNull(),
  gender: text('gender').notNull(),
  bloodGroup: text('blood_group'),
  insuranceProvider: text('insurance_provider'),
  medicalNotes: text('medical_notes'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appointments = pgTable(
  'appointments',
  {
    id: serial('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    patientId: integer('patient_id')
      .references(() => patients.id, { onDelete: 'cascade' })
      .notNull(),
    doctorId: integer('doctor_id')
      .references(() => doctors.id, { onDelete: 'cascade' })
      .notNull(),
    slotId: integer('slot_id').references(() => timeSlots.id, {
      onDelete: 'set null',
    }),
    appointmentDate: text('appointment_date').notNull(), // YYYY-MM-DD
    startTime: text('start_time').notNull(),
    endTime: text('end_time').notNull(),
    visitType: text('visit_type').notNull(), // 'in_person' | 'telehealth'
    reasonForVisit: text('reason_for_visit').notNull(),
    patientName: text('patient_name').notNull(),
    patientEmail: text('patient_email').notNull(),
    patientPhone: text('patient_phone').notNull(),
    patientDob: text('patient_dob').notNull(),
    consultationFee: integer('consultation_fee').notNull(),
    paymentMethod: text('payment_method').default('clinic').notNull(), // 'card' | 'insurance' | 'clinic'
    paymentStatus: text('payment_status').default('pay_at_clinic').notNull(), // 'paid' | 'insurance_verified' | 'pay_at_clinic'
    paymentLast4: text('payment_last4'),
    status: text('status').default('confirmed').notNull(), // 'confirmed' | 'cancelled' | 'completed'
    cancellationReason: text('cancellation_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('appointments_user_idx').on(table.userId),
    index('appointments_doctor_date_idx').on(table.doctorId, table.appointmentDate),
  ]
);

export const usersRelations = relations(users, ({ one, many }) => ({
  patient: one(patients, {
    fields: [users.id],
    references: [patients.userId],
  }),
  appointments: many(appointments),
}));

export const doctorsRelations = relations(doctors, ({ many }) => ({
  timeSlots: many(timeSlots),
  appointments: many(appointments),
  reviews: many(doctorReviews),
}));

export const doctorReviewsRelations = relations(doctorReviews, ({ one }) => ({
  doctor: one(doctors, {
    fields: [doctorReviews.doctorId],
    references: [doctors.id],
  }),
}));

export const timeSlotsRelations = relations(timeSlots, ({ one }) => ({
  doctor: one(doctors, {
    fields: [timeSlots.doctorId],
    references: [doctors.id],
  }),
}));

export const patientsRelations = relations(patients, ({ one, many }) => ({
  user: one(users, {
    fields: [patients.userId],
    references: [users.id],
  }),
  appointments: many(appointments),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  user: one(users, {
    fields: [appointments.userId],
    references: [users.id],
  }),
  patient: one(patients, {
    fields: [appointments.patientId],
    references: [patients.id],
  }),
  doctor: one(doctors, {
    fields: [appointments.doctorId],
    references: [doctors.id],
  }),
  slot: one(timeSlots, {
    fields: [appointments.slotId],
    references: [timeSlots.id],
  }),
}));

export type UserRecord = typeof users.$inferSelect;
export type DoctorRecord = typeof doctors.$inferSelect;
export type TimeSlotRecord = typeof timeSlots.$inferSelect;
export type DoctorReviewRecord = typeof doctorReviews.$inferSelect;
export type PatientRecord = typeof patients.$inferSelect;
export type AppointmentRecord = typeof appointments.$inferSelect;
