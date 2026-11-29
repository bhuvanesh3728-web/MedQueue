import { and, asc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { timeSlots, type TimeSlotRecord } from '../db/schema.ts';
import { ensureCatalogSeeded } from './doctorService.ts';
import { generateDailySlotTemplates } from '../utils/bookingLogic.ts';

export async function getDoctorSlotsForDate(
  doctorId: number,
  slotDate: string
): Promise<TimeSlotRecord[]> {
  try {
    await ensureCatalogSeeded();

    let rows = await db
      .select()
      .from(timeSlots)
      .where(
        and(eq(timeSlots.doctorId, doctorId), eq(timeSlots.slotDate, slotDate))
      )
      .orderBy(asc(timeSlots.startTime));

    if (rows.length === 0) {
      const templates = generateDailySlotTemplates(doctorId);
      const toInsert = templates.map((tpl) => ({
        doctorId,
        slotDate,
        startTime: tpl.startTime,
        endTime: tpl.endTime,
        isBooked: false,
      }));
      await db.insert(timeSlots).values(toInsert).onConflictDoNothing();
      rows = await db
        .select()
        .from(timeSlots)
        .where(
          and(eq(timeSlots.doctorId, doctorId), eq(timeSlots.slotDate, slotDate))
        )
        .orderBy(asc(timeSlots.startTime));
    }

    return rows;
  } catch (error) {
    console.error('Database query failed in getDoctorSlotsForDate:', error);
    throw new Error('Unable to load available time slots. Please try again later.', {
      cause: error,
    });
  }
}
