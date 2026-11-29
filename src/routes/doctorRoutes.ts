import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import { BookingServiceError } from '../services/appointmentService.ts';
import {
  getDoctorById,
  getDoctorReviews,
  listDoctors,
  submitDoctorReview,
} from '../services/doctorService.ts';
import { getDoctorSlotsForDate } from '../services/slotService.ts';
import { getTodayIsoDate } from '../utils/bookingLogic.ts';

export const doctorRouter = Router();

const createReviewSchema = z.object({
  appointmentId: z.coerce.number().int().positive(),
  rating: z.coerce
    .number()
    .int('Star rating must be a whole number.')
    .min(1, 'Rating must be between 1 and 5 stars.')
    .max(5, 'Rating must be between 1 and 5 stars.'),
  comment: z
    .string()
    .trim()
    .min(10, 'Please write at least 10 characters about your consultation.')
    .max(600, 'Review feedback must be 600 characters or fewer.'),
});

const idParamSchema = z.coerce.number().int().positive();
const dateQuerySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be formatted as YYYY-MM-DD');

doctorRouter.get('/', async (req, res) => {
  try {
    const specialty =
      typeof req.query.specialty === 'string' ? req.query.specialty : undefined;
    const search =
      typeof req.query.search === 'string' ? req.query.search : undefined;
    const items = await listDoctors({ specialty, search });
    return res.json({ doctors: items });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to fetch doctors.';
    return res.status(500).json({ error: message });
  }
});

doctorRouter.get('/:id', async (req, res) => {
  const parsedId = idParamSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: 'Invalid doctor identifier.' });
  }

  try {
    const doctor = await getDoctorById(parsedId.data);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }
    return res.json({ doctor });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load doctor profile.';
    return res.status(500).json({ error: message });
  }
});

doctorRouter.get('/:id/reviews', async (req, res) => {
  const parsedId = idParamSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: 'Invalid doctor identifier.' });
  }

  try {
    const result = await getDoctorReviews(parsedId.data);
    if (!result) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }
    return res.json({
      doctorId: parsedId.data,
      summary: result.summary,
      reviews: result.reviews,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load patient reviews.';
    return res.status(500).json({ error: message });
  }
});

doctorRouter.post('/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const parsedId = idParamSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: 'Invalid doctor identifier.' });
  }

  const parsedBody = createReviewSchema.safeParse(req.body);
  if (!parsedBody.success) {
    const firstIssue =
      parsedBody.error.issues[0]?.message || 'Invalid review submission.';
    return res.status(400).json({ error: firstIssue });
  }

  try {
    const result = await submitDoctorReview({
      userId: req.dbUser.id,
      doctorId: parsedId.data,
      appointmentId: parsedBody.data.appointmentId,
      rating: parsedBody.data.rating,
      comment: parsedBody.data.comment,
    });
    return res.status(201).json(result);
  } catch (error) {
    if (error instanceof BookingServiceError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    const message =
      error instanceof Error ? error.message : 'Unable to submit review.';
    return res.status(500).json({ error: message });
  }
});

doctorRouter.get('/:id/slots', async (req, res) => {
  const parsedId = idParamSchema.safeParse(req.params.id);
  if (!parsedId.success) {
    return res.status(400).json({ error: 'Invalid doctor identifier.' });
  }

  const rawDate =
    typeof req.query.date === 'string' && req.query.date.trim()
      ? req.query.date.trim()
      : getTodayIsoDate();
  const parsedDate = dateQuerySchema.safeParse(rawDate);
  if (!parsedDate.success) {
    return res.status(400).json({ error: 'Invalid date parameter. Use YYYY-MM-DD.' });
  }

  try {
    const doctor = await getDoctorById(parsedId.data);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const slots = await getDoctorSlotsForDate(parsedId.data, parsedDate.data);
    return res.json({
      doctorId: parsedId.data,
      date: parsedDate.data,
      slots,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load time slots.';
    return res.status(500).json({ error: message });
  }
});
