import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  BookingServiceError,
  cancelAppointment,
  completeAppointment,
  createAppointment,
  listUserAppointments,
  rescheduleAppointment,
} from '../services/appointmentService.ts';

export const appointmentRouter = Router();

const createAppointmentSchema = z.object({
  doctorId: z.coerce.number().int().positive(),
  slotId: z.coerce.number().int().positive(),
  visitType: z.enum(['in_person', 'telehealth']),
  reasonForVisit: z
    .string()
    .trim()
    .min(5, 'Please provide a brief reason for your visit.')
    .max(500),
  paymentMethod: z.enum(['card', 'upi', 'insurance', 'clinic']).default('clinic'),
  paymentLast4: z
    .string()
    .regex(/^\d{4}$/, 'Card reference must be 4 digits.')
    .nullable()
    .optional(),
  patient: z.object({
    fullName: z.string().trim().min(2, 'Patient full name is required.').max(120),
    email: z.string().trim().email('Valid email address is required.').max(160),
    phone: z.string().trim().min(10, 'Valid phone number is required.').max(30),
    dateOfBirth: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must use YYYY-MM-DD format.'),
    gender: z.string().trim().min(1, 'Gender is required.').max(40),
    bloodGroup: z.string().trim().max(12).optional(),
    insuranceProvider: z.string().trim().max(120).optional(),
    medicalNotes: z.string().trim().max(600).optional(),
  }),
});

const cancelAppointmentSchema = z.object({
  cancellationReason: z
    .string()
    .trim()
    .min(3, 'Please provide a reason for cancelling this appointment.')
    .max(400, 'Cancellation reason must be 400 characters or fewer.'),
});

const rescheduleSchema = z.object({
  newSlotId: z.coerce.number().int().positive(),
});

const idParamSchema = z.coerce.number().int().positive();

appointmentRouter.get('/', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    const items = await listUserAppointments(req.dbUser.id);
    return res.json({ appointments: items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to fetch appointments.';
    return res.status(500).json({ error: message });
  }
});

appointmentRouter.post('/', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const parsed = createAppointmentSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid booking details.';
    return res.status(400).json({ error: firstIssue });
  }

  try {
    const appointment = await createAppointment({
      userId: req.dbUser.id,
      ...parsed.data,
    });
    return res.status(201).json({ appointment });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    const message =
      error instanceof Error ? error.message : 'Unable to book appointment.';
    return res.status(500).json({ error: message });
  }
});

appointmentRouter.patch('/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const parsedId = idParamSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: 'Invalid appointment identifier.' });
  }

  const parsedBody = cancelAppointmentSchema.safeParse(req.body);
  if (!parsedBody.success) {
    const firstIssue =
      parsedBody.error.issues[0]?.message ||
      'Please provide a reason for cancelling this appointment.';
    return res.status(400).json({ error: firstIssue });
  }

  try {
    const result = await cancelAppointment(
      req.dbUser.id,
      parsedId.data,
      parsedBody.data.cancellationReason
    );
    return res.json(result);
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    const message =
      error instanceof Error ? error.message : 'Unable to cancel appointment.';
    return res.status(500).json({ error: message });
  }
});

appointmentRouter.patch(
  '/:id/complete',
  requireAuth,
  async (req: AuthRequest, res) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const parsedId = idParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: 'Invalid appointment identifier.' });
    }

    try {
      const result = await completeAppointment(req.dbUser.id, parsedId.data);
      return res.json(result);
    } catch (error) {
      if (error instanceof BookingServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to mark appointment as completed.';
      return res.status(500).json({ error: message });
    }
  }
);

appointmentRouter.patch(
  '/:id/reschedule',
  requireAuth,
  async (req: AuthRequest, res) => {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }

    const parsedId = idParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({ error: 'Invalid appointment identifier.' });
    }

    const parsedBody = rescheduleSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ error: 'A valid target time slot is required.' });
    }

    try {
      const appointment = await rescheduleAppointment(
        req.dbUser.id,
        parsedId.data,
        parsedBody.data.newSlotId
      );
      return res.json({ appointment });
    } catch (error) {
      if (error instanceof BookingServiceError) {
        return res.status(error.statusCode).json({ error: error.message });
      }
      const message =
        error instanceof Error ? error.message : 'Unable to reschedule appointment.';
      return res.status(500).json({ error: message });
    }
  }
);
