import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  appointments,
  doctorReviews,
  doctors,
  timeSlots,
  type DoctorRecord,
} from '../db/schema.ts';
import {
  calculateUpdatedDoctorRating,
  computeReviewSummary,
  formatReviewerDisplayName,
  generateDailySlotTemplates,
  generateUpcomingDates,
  getTodayIsoDate,
  type DoctorReviewItem,
  type DoctorReviewSummary,
  type DoctorSummary,
} from '../utils/bookingLogic.ts';
import { BookingServiceError } from './appointmentService.ts';

const SEED_DOCTORS = [
  {
    slug: 'dr-elena-vance',
    fullName: 'Dr. Elena Vance',
    credentials: 'MD, FACC',
    specialty: 'Cardiology',
    department: 'Heart & Vascular Center',
    experienceYears: 14,
    consultationFee: 1500,
    rating: '4.9',
    reviewCount: 248,
    location: 'North Pavilion, Suite 302',
    languages: 'English, Spanish',
    bio: 'Board-certified cardiologist specializing in preventive cardiology, hypertension management, and non-invasive echocardiography diagnostics.',
    education: 'Johns Hopkins School of Medicine',
    avatarUrl: '/src/assets/images/doctor_elena_vance_1795964680909.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-david-chen',
    fullName: 'Dr. David Chen',
    credentials: 'MD, PhD',
    specialty: 'Neurology',
    department: 'Neuroscience Institute',
    experienceYears: 16,
    consultationFee: 1800,
    rating: '4.9',
    reviewCount: 192,
    location: 'West Atrium, Suite 410',
    languages: 'English, Mandarin',
    bio: 'Clinical neurologist and researcher focused on migraine therapeutics, sleep neurology, and comprehensive neurovascular evaluations.',
    education: 'Stanford University School of Medicine',
    avatarUrl: '/src/assets/images/doctor_marcus_chen_1795964682326.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-amara-okafor',
    fullName: 'Dr. Amara Okafor',
    credentials: 'MD, FAAD',
    specialty: 'Dermatology',
    department: 'Skin & Clinical Dermatology',
    experienceYears: 11,
    consultationFee: 1200,
    rating: '4.8',
    reviewCount: 315,
    location: 'East Wing, Suite 215',
    languages: 'English, French',
    bio: 'Medical and procedural dermatologist dedicated to eczema, autoimmune skin disorders, digital dermoscopy, and skin cancer screening.',
    education: 'Harvard Medical School',
    avatarUrl: '/src/assets/images/doctor_amara_okafor_1795964683502.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-julian-patel',
    fullName: 'Dr. Julian Patel',
    credentials: 'MD, FAAOS',
    specialty: 'Orthopedics',
    department: 'Sports Medicine & Joint Care',
    experienceYears: 13,
    consultationFee: 1600,
    rating: '4.9',
    reviewCount: 174,
    location: 'South Clinical Tower, Suite 108',
    languages: 'English, Hindi',
    bio: 'Fellowship-trained orthopedic specialist treating sports injuries, joint preservation, and minimally invasive arthroscopic rehabilitation.',
    education: 'UCSF School of Medicine',
    avatarUrl: '/src/assets/images/doctor_julian_patel_1795964681582.jpg',
    acceptsTelehealth: false,
  },
  {
    slug: 'dr-astrid-bergstrom',
    fullName: 'Dr. Astrid Bergström',
    credentials: 'MD, FAAP',
    specialty: 'Pediatrics',
    department: 'Family & Pediatric Care',
    experienceYears: 12,
    consultationFee: 1100,
    rating: '5.0',
    reviewCount: 289,
    location: 'Garden Pavilion, Suite 120',
    languages: 'English, Swedish',
    bio: 'Pediatrician providing developmental wellness exams, childhood immunizations, allergy consultations, and family-centered acute care.',
    education: 'Columbia University Vagelos College',
    avatarUrl: '/src/assets/images/doctor_claire_lindqvist_1795964684736.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-priya-nair',
    fullName: 'Dr. Priya Nair',
    credentials: 'MD, FACP',
    specialty: 'Internal Medicine',
    department: 'Primary & Preventive Medicine',
    experienceYears: 15,
    consultationFee: 1250,
    rating: '4.9',
    reviewCount: 264,
    location: 'North Pavilion, Suite 204',
    languages: 'English, Malayalam, Hindi',
    bio: 'Internal medicine physician focused on comprehensive adult diagnostics, metabolic screening, preventive longevity plans, and complex chronic care coordination.',
    education: 'Yale School of Medicine',
    avatarUrl: '/src/assets/images/doctor_priya_nair_1795973890633.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-lucas-bennett',
    fullName: 'Dr. Lucas Bennett',
    credentials: 'MD, FACE',
    specialty: 'Endocrinology',
    department: 'Metabolic & Endocrine Care',
    experienceYears: 12,
    consultationFee: 1550,
    rating: '4.8',
    reviewCount: 158,
    location: 'West Atrium, Suite 318',
    languages: 'English, German',
    bio: 'Endocrinologist treating thyroid disorders, continuous glucose diabetes management, adrenal conditions, and preventive bone health.',
    education: 'University of Pennsylvania Perelman School',
    avatarUrl: '/src/assets/images/doctor_lucas_bennett_1795973891103.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-meiling-zhou',
    fullName: 'Dr. Mei-Ling Zhou',
    credentials: 'MD, FACS',
    specialty: 'Ophthalmology',
    department: 'Vision & Retinal Institute',
    experienceYears: 10,
    consultationFee: 1400,
    rating: '4.9',
    reviewCount: 207,
    location: 'East Wing, Suite 402',
    languages: 'English, Mandarin',
    bio: 'Board-certified ophthalmologist specializing in high-resolution retinal diagnostics, glaucoma monitoring, dry-eye therapeutics, and cataract consultations.',
    education: 'Duke University School of Medicine',
    avatarUrl: '/src/assets/images/doctor_meiling_zhou_1795973891637.jpg',
    acceptsTelehealth: false,
  },
  {
    slug: 'dr-samuel-osei',
    fullName: 'Dr. Samuel Osei',
    credentials: 'MD, FCCP',
    specialty: 'Pulmonology',
    department: 'Respiratory & Sleep Medicine',
    experienceYears: 14,
    consultationFee: 1650,
    rating: '4.9',
    reviewCount: 169,
    location: 'South Clinical Tower, Suite 312',
    languages: 'English, French',
    bio: 'Pulmonary and sleep specialist providing spirometry evaluation, refractory asthma care, post-viral lung recovery, and sleep apnea diagnostics.',
    education: 'Washington University School of Medicine',
    avatarUrl: '/src/assets/images/doctor_samuel_osei_1795973892643.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-sofia-alvarez',
    fullName: 'Dr. Sofia Alvarez',
    credentials: 'MD, AGAF',
    specialty: 'Gastroenterology',
    department: 'Digestive Health Center',
    experienceYears: 13,
    consultationFee: 1700,
    rating: '4.9',
    reviewCount: 221,
    location: 'North Pavilion, Suite 415',
    languages: 'English, Spanish',
    bio: 'Gastroenterologist managing inflammatory bowel conditions, celiac and microbiome diagnostics, acid reflux care, and preventive colon screening.',
    education: 'Northwestern Feinberg School of Medicine',
    avatarUrl: '/src/assets/images/doctor_sofia_alvarez_1795973893841.jpg',
    acceptsTelehealth: true,
  },
  {
    slug: 'dr-henrik-lindholm',
    fullName: 'Dr. Henrik Lindholm',
    credentials: 'MD, FAPA',
    specialty: 'Psychiatry',
    department: 'Behavioral & Cognitive Health',
    experienceYears: 17,
    consultationFee: 1900,
    rating: '5.0',
    reviewCount: 194,
    location: 'Garden Pavilion, Suite 225',
    languages: 'English, Danish, Norwegian',
    bio: 'Clinical psychiatrist specializing in evidence-based mood and anxiety care, burnout recovery, sleep-cognitive alignment, and careful medication consultation.',
    education: 'Cornell Weill Medical College',
    avatarUrl: '/src/assets/images/doctor_henrik_lindholm_1795973894923.jpg',
    acceptsTelehealth: true,
  },
];

const SEED_REVIEWS_BY_SLUG: Record<
  string,
  Array<{
    patientName: string;
    rating: number;
    visitReason: string;
    comment: string;
    visitedOn: string;
  }>
> = {
  'dr-elena-vance': [
    {
      patientName: 'Claire M.',
      rating: 5,
      visitReason: 'Preventive Cardiology & ECG',
      comment:
        'Walked me through my echocardiogram frame by frame and built a realistic blood-pressure plan without rushing.',
      visitedOn: '2026-11-18',
    },
    {
      patientName: 'Robert H.',
      rating: 5,
      visitReason: 'Hypertension Follow-Up',
      comment:
        'Prompt appointment start, attentive listening, and clear adjustments to my medication schedule.',
      visitedOn: '2026-10-29',
    },
    {
      patientName: 'Sonia G.',
      rating: 5,
      visitReason: 'Telehealth Lipid Review',
      comment:
        'Thorough interpretation of my lab panel and practical dietary targets I could immediately apply.',
      visitedOn: '2026-10-08',
    },
  ],
  'dr-david-chen': [
    {
      patientName: 'Nathan T.',
      rating: 5,
      visitReason: 'Chronic Migraine Evaluation',
      comment:
        'First neurologist who mapped my sleep triggers alongside preventive therapy—my monthly migraine days dropped sharply.',
      visitedOn: '2026-11-21',
    },
    {
      patientName: 'Priya S.',
      rating: 5,
      visitReason: 'Neurovascular Consultation',
      comment:
        'Calm, methodical exam and crystal-clear explanation of my MRI findings the same afternoon.',
      visitedOn: '2026-11-02',
    },
    {
      patientName: 'Marcus W.',
      rating: 4,
      visitReason: 'Sleep Neurology Follow-Up',
      comment:
        'Detailed review of my sleep study data and concrete adjustments that improved recovery within weeks.',
      visitedOn: '2026-10-14',
    },
  ],
  'dr-amara-okafor': [
    {
      patientName: 'Evelyn L.',
      rating: 5,
      visitReason: 'Full-Body Dermoscopy',
      comment:
        'Reassuring, meticulous skin screening using digital imaging with zero wait past my scheduled slot.',
      visitedOn: '2026-11-20',
    },
    {
      patientName: 'Jordan B.',
      rating: 5,
      visitReason: 'Eczema Treatment Plan',
      comment:
        'Replaced three ineffective creams with one targeted regimen that cleared a year-long flare.',
      visitedOn: '2026-11-04',
    },
    {
      patientName: 'Nadia P.',
      rating: 4,
      visitReason: 'Telehealth Skin Follow-Up',
      comment:
        'Clear guidance on barrier repair and quick turnaround on pharmacy prescriptions.',
      visitedOn: '2026-10-19',
    },
  ],
  'dr-julian-patel': [
    {
      patientName: 'Derek K.',
      rating: 5,
      visitReason: 'Knee Meniscus Assessment',
      comment:
        'Prioritized conservative physical therapy over unnecessary surgery and outlined clear strength milestones.',
      visitedOn: '2026-11-17',
    },
    {
      patientName: 'Tessa V.',
      rating: 5,
      visitReason: 'Shoulder Rotator Cuff Care',
      comment:
        'Precise diagnostic exam and coordinated directly with my rehab therapist on return-to-sport timelines.',
      visitedOn: '2026-10-31',
    },
    {
      patientName: 'Owen C.',
      rating: 5,
      visitReason: 'Post-Op Joint Follow-Up',
      comment:
        'Consistent follow-through from initial imaging through full mobility recovery.',
      visitedOn: '2026-10-11',
    },
  ],
  'dr-astrid-bergstrom': [
    {
      patientName: 'Lauren D.',
      rating: 5,
      visitReason: 'Pediatric Wellness Exam',
      comment:
        'Warm and patient with our toddler—turned a stressful checkup into a relaxed conversation with every question answered.',
      visitedOn: '2026-11-22',
    },
    {
      patientName: 'Samuel A.',
      rating: 5,
      visitReason: 'Childhood Allergy Consultation',
      comment:
        'Provided a written school action plan and practical seasonal allergy guidance before we even left the suite.',
      visitedOn: '2026-11-06',
    },
    {
      patientName: 'Mei-Ling Z.',
      rating: 5,
      visitReason: 'Telehealth Acute Care',
      comment:
        'Same-day video guidance gave us immediate peace of mind and clear home-care checkpoints.',
      visitedOn: '2026-10-25',
    },
  ],
  'dr-priya-nair': [
    {
      patientName: 'Aarav P.',
      rating: 5,
      visitReason: 'Annual Executive Physical',
      comment:
        'Connected every lab biomarker into a clear 12-month preventive roadmap instead of rushing through a checklist.',
      visitedOn: '2026-11-23',
    },
    {
      patientName: 'Beatrice W.',
      rating: 5,
      visitReason: 'Chronic Care Review',
      comment:
        'Unusually attentive—coordinated directly with my cardiologist and answered follow-up portal notes the same day.',
      visitedOn: '2026-11-05',
    },
    {
      patientName: 'Trevor L.',
      rating: 5,
      visitReason: 'Telehealth Metabolic Consult',
      comment:
        'Clear, data-driven conversation about insulin sensitivity and sustainable nutrition adjustments.',
      visitedOn: '2026-10-18',
    },
  ],
  'dr-lucas-bennett': [
    {
      patientName: 'Rachel M.',
      rating: 5,
      visitReason: 'Thyroid Panel & Ultrasound',
      comment:
        'Finally got an accurate thyroid dosage after two years of fatigue—explained every lab ratio clearly.',
      visitedOn: '2026-11-19',
    },
    {
      patientName: 'Carlos D.',
      rating: 5,
      visitReason: 'CGM Diabetes Optimization',
      comment:
        'Reviewed two weeks of sensor curves together and cut my post-meal spikes significantly within ten days.',
      visitedOn: '2026-11-01',
    },
    {
      patientName: 'Heather K.',
      rating: 4,
      visitReason: 'Endocrine Follow-Up',
      comment:
        'Methodical, calm clinician who listens carefully before recommending any medication change.',
      visitedOn: '2026-10-12',
    },
  ],
  'dr-meiling-zhou': [
    {
      patientName: 'Victor S.',
      rating: 5,
      visitReason: 'Retinal OCT Imaging',
      comment:
        'Showed me the high-resolution retinal scans on screen and reassured me with crystal-clear baseline comparisons.',
      visitedOn: '2026-11-22',
    },
    {
      patientName: 'Diane F.',
      rating: 5,
      visitReason: 'Glaucoma Pressure Check',
      comment:
        'Zero wait time, gentle exam, and thorough explanation of eye-drop scheduling.',
      visitedOn: '2026-11-08',
    },
    {
      patientName: 'Kevin R.',
      rating: 5,
      visitReason: 'Dry Eye Therapeutics',
      comment:
        'Pinpointed the exact tear-film issue after years of eye strain during long screen days.',
      visitedOn: '2026-10-20',
    },
  ],
  'dr-samuel-osei': [
    {
      patientName: 'Monica G.',
      rating: 5,
      visitReason: 'Asthma & Spirometry',
      comment:
        'Updated my controller inhaler plan using same-day spirometry results—breathing during morning runs is night and day.',
      visitedOn: '2026-11-21',
    },
    {
      patientName: 'Arthur B.',
      rating: 5,
      visitReason: 'Sleep Apnea Evaluation',
      comment:
        'Practical, judgment-free sleep study review that helped me tolerate therapy comfortably from week one.',
      visitedOn: '2026-11-03',
    },
    {
      patientName: 'Farah N.',
      rating: 5,
      visitReason: 'Post-Viral Lung Recovery',
      comment:
        'Measured, reassuring follow-up with clear breathing exercises and objective recovery milestones.',
      visitedOn: '2026-10-16',
    },
  ],
  'dr-sofia-alvarez': [
    {
      patientName: 'Gabriel T.',
      rating: 5,
      visitReason: 'Digestive Health Consultation',
      comment:
        'Identified the root cause of persistent reflux quickly and paired targeted therapy with realistic meal timing.',
      visitedOn: '2026-11-20',
    },
    {
      patientName: 'Naomi C.',
      rating: 5,
      visitReason: 'IBD Management Review',
      comment:
        'Deep clinical expertise paired with genuine empathy—always leaves time for every question.',
      visitedOn: '2026-11-07',
    },
    {
      patientName: 'Peter H.',
      rating: 5,
      visitReason: 'Preventive Screening Consult',
      comment:
        'Clear preparation instructions and smooth coordination with the endoscopy nursing team.',
      visitedOn: '2026-10-22',
    },
  ],
  'dr-henrik-lindholm': [
    {
      patientName: 'Elena R.',
      rating: 5,
      visitReason: 'Anxiety & Burnout Consultation',
      comment:
        'Thoughtful, unhurried clinical dialogue that combined behavioral structure with conservative medication guidance.',
      visitedOn: '2026-11-24',
    },
    {
      patientName: 'David M.',
      rating: 5,
      visitReason: 'Telehealth Follow-Up',
      comment:
        'Respectful, evidence-based approach with clear check-ins and measurable progress over three months.',
      visitedOn: '2026-11-09',
    },
    {
      patientName: 'Linnea S.',
      rating: 5,
      visitReason: 'Sleep & Cognitive Health',
      comment:
        'Helped rebuild steady sleep architecture and focus without over-prescribing.',
      visitedOn: '2026-10-27',
    },
  ],
};

let seedPromise: Promise<void> | null = null;

async function runLazySeed(): Promise<void> {
  for (const doc of SEED_DOCTORS) {
    await db
      .insert(doctors)
      .values(doc)
      .onConflictDoNothing({ target: doctors.slug });
  }

  const allDoctors = await db
    .select()
    .from(doctors)
    .orderBy(asc(doctors.id));

  const today = getTodayIsoDate();
  const upcomingDates = generateUpcomingDates(today, 7);

  const slotRows: Array<{
    doctorId: number;
    slotDate: string;
    startTime: string;
    endTime: string;
    isBooked: boolean;
  }> = [];

  const reviewRows: Array<{
    doctorId: number;
    patientName: string;
    rating: number;
    visitReason: string;
    comment: string;
    visitedOn: string;
  }> = [];

  allDoctors.forEach((doc, doctorIdx) => {
    const templates = generateDailySlotTemplates(doctorIdx);
    upcomingDates.forEach((dateObj, dayIdx) => {
      templates.forEach((tpl) => {
        slotRows.push({
          doctorId: doc.id,
          slotDate: dateObj.isoDate,
          startTime: tpl.startTime,
          endTime: tpl.endTime,
          isBooked: dayIdx === 0 && tpl.preBooked,
        });
      });
    });

    const seededReviews = SEED_REVIEWS_BY_SLUG[doc.slug] ?? [];
    seededReviews.forEach((rev) => {
      reviewRows.push({
        doctorId: doc.id,
        patientName: rev.patientName,
        rating: rev.rating,
        visitReason: rev.visitReason,
        comment: rev.comment,
        visitedOn: rev.visitedOn,
      });
    });
  });

  if (slotRows.length > 0) {
    await db.insert(timeSlots).values(slotRows).onConflictDoNothing();
  }

  if (reviewRows.length > 0) {
    await db.insert(doctorReviews).values(reviewRows).onConflictDoNothing();
  }
}

export async function ensureCatalogSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runLazySeed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  await seedPromise;
}

export async function listDoctors(filters?: {
  specialty?: string;
  search?: string;
}): Promise<DoctorSummary[]> {
  try {
    await ensureCatalogSeeded();

    const [allDoctors, allReviews] = await Promise.all([
      db.select().from(doctors).orderBy(asc(doctors.id)),
      db
        .select()
        .from(doctorReviews)
        .orderBy(desc(doctorReviews.visitedOn), desc(doctorReviews.createdAt)),
    ]);

    const today = getTodayIsoDate();
    const upcomingSlots = await db
      .select()
      .from(timeSlots)
      .where(and(gte(timeSlots.slotDate, today), eq(timeSlots.isBooked, false)))
      .orderBy(asc(timeSlots.slotDate), asc(timeSlots.startTime));

    const slotsByDoctor = new Map<
      number,
      { count: number; next: { slotDate: string; startTime: string } | null }
    >();

    for (const slot of upcomingSlots) {
      const existing = slotsByDoctor.get(slot.doctorId);
      if (!existing) {
        slotsByDoctor.set(slot.doctorId, {
          count: 1,
          next: { slotDate: slot.slotDate, startTime: slot.startTime },
        });
      } else {
        existing.count += 1;
      }
    }

    const reviewsByDoctor = new Map<number, DoctorReviewItem[]>();
    for (const rev of allReviews) {
      const list = reviewsByDoctor.get(rev.doctorId) ?? [];
      list.push({
        id: rev.id,
        doctorId: rev.doctorId,
        appointmentId: rev.appointmentId,
        patientName: rev.patientName,
        rating: rev.rating,
        visitReason: rev.visitReason,
        comment: rev.comment,
        visitedOn: rev.visitedOn,
      });
      reviewsByDoctor.set(rev.doctorId, list);
    }

    const enriched: DoctorSummary[] = allDoctors.map((doc) => {
      const availability = slotsByDoctor.get(doc.id);
      const docReviews = reviewsByDoctor.get(doc.id) ?? [];
      const computedSummary = computeReviewSummary(
        docReviews,
        doc.rating,
        doc.reviewCount
      );
      return {
        ...doc,
        availableSlotsCount: availability?.count ?? 0,
        nextAvailableSlot: availability?.next ?? null,
        reviewSummary: {
          ...computedSummary,
          averageRating: doc.rating,
        },
      };
    });

    const normalizedSpecialty = filters?.specialty?.trim().toLowerCase();
    const normalizedSearch = filters?.search?.trim().toLowerCase();

    return enriched.filter((doc) => {
      if (
        normalizedSpecialty &&
        normalizedSpecialty !== 'all' &&
        doc.specialty.toLowerCase() !== normalizedSpecialty
      ) {
        return false;
      }
      if (normalizedSearch) {
        const text = [
          doc.fullName,
          doc.specialty,
          doc.department,
          doc.education,
          doc.location,
        ]
          .join(' ')
          .toLowerCase();
        return text.includes(normalizedSearch);
      }
      return true;
    });
  } catch (error) {
    console.error('Database query failed in listDoctors:', error);
    throw new Error('Unable to load specialists right now. Please try again shortly.', {
      cause: error,
    });
  }
}

export async function getDoctorById(doctorId: number): Promise<DoctorRecord | null> {
  try {
    await ensureCatalogSeeded();
    const rows = await db
      .select()
      .from(doctors)
      .where(eq(doctors.id, doctorId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database query failed in getDoctorById:', error);
    throw new Error('Unable to load doctor profile. Please try again later.', {
      cause: error,
    });
  }
}

export async function getDoctorReviews(doctorId: number): Promise<{
  summary: DoctorReviewSummary;
  reviews: DoctorReviewItem[];
} | null> {
  try {
    await ensureCatalogSeeded();
    const doctor = await getDoctorById(doctorId);
    if (!doctor) {
      return null;
    }

    const rows = await db
      .select()
      .from(doctorReviews)
      .where(eq(doctorReviews.doctorId, doctorId))
      .orderBy(desc(doctorReviews.visitedOn), desc(doctorReviews.createdAt));

    const reviews: DoctorReviewItem[] = rows.map((rev) => ({
      id: rev.id,
      doctorId: rev.doctorId,
      appointmentId: rev.appointmentId,
      patientName: rev.patientName,
      rating: rev.rating,
      visitReason: rev.visitReason,
      comment: rev.comment,
      visitedOn: rev.visitedOn,
    }));

    const computed = computeReviewSummary(
      reviews,
      doctor.rating,
      doctor.reviewCount
    );

    return {
      summary: {
        ...computed,
        averageRating: doctor.rating,
      },
      reviews,
    };
  } catch (error) {
    console.error('Database query failed in getDoctorReviews:', error);
    throw new Error('Unable to load patient reviews. Please try again later.', {
      cause: error,
    });
  }
}

export async function submitDoctorReview(input: {
  userId: number;
  doctorId: number;
  appointmentId: number;
  rating: number;
  comment: string;
}): Promise<{
  review: DoctorReviewItem;
  summary: DoctorReviewSummary;
  doctorRating: string;
  doctorReviewCount: number;
}> {
  try {
    await ensureCatalogSeeded();

    return await db.transaction(async (tx) => {
      const doctorRows = await tx
        .select()
        .from(doctors)
        .where(eq(doctors.id, input.doctorId))
        .limit(1);
      const doctor = doctorRows[0];
      if (!doctor) {
        throw new BookingServiceError('Doctor not found.', 404);
      }

      const appointmentRows = await tx
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.id, input.appointmentId),
            eq(appointments.userId, input.userId),
            eq(appointments.doctorId, input.doctorId)
          )
        )
        .limit(1);

      const appointment = appointmentRows[0];
      if (!appointment) {
        throw new BookingServiceError(
          'No matching appointment found for this specialist under your account.',
          404
        );
      }

      if (appointment.status !== 'completed') {
        throw new BookingServiceError(
          'You can only leave a review after your appointment is marked as completed.',
          400
        );
      }

      const existingReviews = await tx
        .select({ id: doctorReviews.id })
        .from(doctorReviews)
        .where(eq(doctorReviews.appointmentId, appointment.id))
        .limit(1);

      if (existingReviews.length > 0) {
        throw new BookingServiceError(
          'You have already submitted a review for this completed appointment.',
          409
        );
      }

      const reviewerName = formatReviewerDisplayName(appointment.patientName);
      const visitReason = appointment.reasonForVisit.trim().slice(0, 120) || 'Specialist Consultation';
      const cleanComment = input.comment.trim();

      const insertedRows = await tx
        .insert(doctorReviews)
        .values({
          doctorId: doctor.id,
          userId: input.userId,
          appointmentId: appointment.id,
          patientName: reviewerName,
          rating: input.rating,
          visitReason,
          comment: cleanComment,
          visitedOn: appointment.appointmentDate,
        })
        .returning();

      const inserted = insertedRows[0];
      const nextRatingStats = calculateUpdatedDoctorRating(
        doctor.rating,
        doctor.reviewCount,
        input.rating
      );

      await tx
        .update(doctors)
        .set({
          rating: nextRatingStats.rating,
          reviewCount: nextRatingStats.reviewCount,
        })
        .where(eq(doctors.id, doctor.id));

      const allDoctorReviewRows = await tx
        .select()
        .from(doctorReviews)
        .where(eq(doctorReviews.doctorId, doctor.id))
        .orderBy(desc(doctorReviews.visitedOn), desc(doctorReviews.createdAt));

      const reviewItems: DoctorReviewItem[] = allDoctorReviewRows.map((rev) => ({
        id: rev.id,
        doctorId: rev.doctorId,
        appointmentId: rev.appointmentId,
        patientName: rev.patientName,
        rating: rev.rating,
        visitReason: rev.visitReason,
        comment: rev.comment,
        visitedOn: rev.visitedOn,
      }));

      const computedSummary = computeReviewSummary(
        reviewItems,
        nextRatingStats.rating,
        nextRatingStats.reviewCount
      );

      return {
        review: {
          id: inserted.id,
          doctorId: inserted.doctorId,
          appointmentId: inserted.appointmentId,
          patientName: inserted.patientName,
          rating: inserted.rating,
          visitReason: inserted.visitReason,
          comment: inserted.comment,
          visitedOn: inserted.visitedOn,
        },
        summary: {
          ...computedSummary,
          averageRating: nextRatingStats.rating,
          totalReviews: nextRatingStats.reviewCount,
        },
        doctorRating: nextRatingStats.rating,
        doctorReviewCount: nextRatingStats.reviewCount,
      };
    });
  } catch (error) {
    if (error instanceof BookingServiceError) {
      throw error;
    }
    console.error('Database query failed in submitDoctorReview:', error);
    throw new Error('Unable to submit your review. Please try again later.', {
      cause: error,
    });
  }
}
