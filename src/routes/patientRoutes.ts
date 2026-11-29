import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  getPatientByUserId,
  upsertPatientProfile,
} from '../services/patientService.ts';

export const patientRouter = Router();

const patientProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(120),
  email: z.string().trim().email('Valid email address is required.').max(160),
  phone: z.string().trim().min(10, 'Valid phone number is required.').max(30),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must use YYYY-MM-DD format.'),
  gender: z.string().trim().min(1, 'Gender is required.').max(40),
  bloodGroup: z.string().trim().max(12).optional().nullable(),
  insuranceProvider: z.string().trim().max(120).optional().nullable(),
  medicalNotes: z.string().trim().max(600).optional().nullable(),
});

patientRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const patient = await getPatientByUserId(req.dbUser.id);
    return res.json({ patient });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load patient profile.';
    return res.status(500).json({ error: message });
  }
});

patientRouter.put('/me', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const parsed = patientProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid patient details.';
    return res.status(400).json({ error: firstIssue });
  }

  try {
    const patient = await upsertPatientProfile(req.dbUser.id, parsed.data);
    return res.json({ patient });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to update patient profile.';
    return res.status(500).json({ error: message });
  }
});
