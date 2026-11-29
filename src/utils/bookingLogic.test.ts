import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateUpdatedDoctorRating,
  computeReviewSummary,
  derivePaymentStatus,
  extractCardLast4,
  filterDoctors,
  formatInrCurrency,
  formatPaymentSummary,
  formatReferenceCode,
  formatReviewerDisplayName,
  formatTime12h,
  generateDailySlotTemplates,
  generateUpcomingDates,
  getNextAvailableSlot,
  hasValidationErrors,
  validateCancellationReason,
  validatePatientIntake,
  validatePaymentDetails,
  validateReviewSubmission,
  type DoctorReviewItem,
  type DoctorSummary,
  type TimeSlotItem,
} from './bookingLogic';

test('generateUpcomingDates produces contiguous UTC dates with readable labels', () => {
  const dates = generateUpcomingDates('2026-11-29', 5);
  assert.equal(dates.length, 5);
  assert.equal(dates[0].isoDate, '2026-11-29');
  assert.equal(dates[0].weekdayShort, 'Sun');
  assert.equal(dates[1].isoDate, '2026-11-30');
  assert.equal(dates[2].isoDate, '2026-12-01');
  assert.equal(dates[2].monthShort, 'Dec');
});

test('formatTime12h converts 24-hour clinical slots accurately', () => {
  assert.equal(formatTime12h('09:00'), '9:00 AM');
  assert.equal(formatTime12h('12:00'), '12:00 PM');
  assert.equal(formatTime12h('14:30'), '2:30 PM');
  assert.equal(formatTime12h('00:15'), '12:15 AM');
});

test('generateDailySlotTemplates creates open and pre-booked slots', () => {
  const slots = generateDailySlotTemplates(0);
  assert.ok(slots.length >= 6);
  assert.equal(slots.filter((s) => !s.preBooked).length, slots.length - 1);
});

test('validatePatientIntake rejects empty and malformed inputs', () => {
  const errors = validatePatientIntake({
    fullName: '',
    email: 'invalid-email',
    phone: '123',
    dateOfBirth: '',
    gender: '',
    visitType: 'in_person',
    reasonForVisit: 'Hi',
  });

  assert.equal(hasValidationErrors(errors), true);
  assert.ok(errors.fullName);
  assert.ok(errors.email);
  assert.ok(errors.phone);
  assert.ok(errors.dateOfBirth);
  assert.ok(errors.gender);
  assert.ok(errors.reasonForVisit);
});

test('validatePatientIntake accepts complete valid patient details', () => {
  const errors = validatePatientIntake({
    fullName: 'Maya Lin',
    email: 'maya.lin@example.com',
    phone: '+1 (415) 555-0194',
    dateOfBirth: '1991-06-14',
    gender: 'Female',
    visitType: 'telehealth',
    reasonForVisit: 'Annual cardiology follow-up and blood pressure review',
  });

  assert.equal(hasValidationErrors(errors), false);
});

test('filterDoctors filters by specialty and free-text query', () => {
  const doctors: DoctorSummary[] = [
    {
      id: 1,
      slug: 'dr-elena-vance',
      fullName: 'Dr. Elena Vance',
      credentials: 'MD, FACC',
      specialty: 'Cardiology',
      department: 'Heart & Vascular Center',
      experienceYears: 14,
      consultationFee: 185,
      rating: '4.9',
      reviewCount: 214,
      location: 'Wing A, Suite 302',
      languages: 'English, Spanish',
      bio: 'Preventive cardiology specialist.',
      education: 'Johns Hopkins School of Medicine',
      avatarUrl: '/src/assets/images/doctor_elena_vance.jpg',
      acceptsTelehealth: true,
    },
    {
      id: 2,
      slug: 'dr-david-chen',
      fullName: 'Dr. David Chen',
      credentials: 'MD, PhD',
      specialty: 'Neurology',
      department: 'Neuroscience Institute',
      experienceYears: 16,
      consultationFee: 210,
      rating: '4.9',
      reviewCount: 186,
      location: 'Wing B, Suite 410',
      languages: 'English, Mandarin',
      bio: 'Headache and neurovascular diagnostics.',
      education: 'Stanford University School of Medicine',
      avatarUrl: '/src/assets/images/doctor_marcus_chen.jpg',
      acceptsTelehealth: true,
    },
  ];

  assert.equal(filterDoctors(doctors, 'Neurology', '').length, 1);
  assert.equal(filterDoctors(doctors, 'All', 'Hopkins')[0].slug, 'dr-elena-vance');
  assert.equal(filterDoctors(doctors, 'Dermatology', '').length, 0);
});

test('getNextAvailableSlot returns earliest unbooked slot chronologically', () => {
  const slots: TimeSlotItem[] = [
    { id: 1, doctorId: 1, slotDate: '2026-11-29', startTime: '09:00', endTime: '09:30', isBooked: true },
    { id: 2, doctorId: 1, slotDate: '2026-11-30', startTime: '09:00', endTime: '09:30', isBooked: false },
    { id: 3, doctorId: 1, slotDate: '2026-11-29', startTime: '10:30', endTime: '11:00', isBooked: false },
  ];

  const next = getNextAvailableSlot(slots);
  assert.equal(next?.id, 3);
});

test('formatReferenceCode produces clean standardized booking reference', () => {
  assert.equal(formatReferenceCode('2026-11-29', 'ab12ef'), 'MH-2611-AB12');
});

test('computeReviewSummary aggregates ratings, recommend rate, and latest review', () => {
  const reviews: DoctorReviewItem[] = [
    {
      id: 1,
      doctorId: 1,
      patientName: 'Hannah K.',
      rating: 5,
      visitReason: 'Preventive ECG Consultation',
      comment: 'Clear explanation of test results and follow-up plan.',
      visitedOn: '2026-10-12',
    },
    {
      id: 2,
      doctorId: 1,
      patientName: 'Daniel R.',
      rating: 4,
      visitReason: 'Hypertension Follow-Up',
      comment: 'Thorough review of blood pressure logs with practical adjustments.',
      visitedOn: '2026-11-18',
    },
  ];

  const summary = computeReviewSummary(reviews, '4.9', 248);
  assert.equal(summary.averageRating, '4.5');
  assert.equal(summary.totalReviews, 248);
  assert.equal(summary.recommendRate, 100);
  assert.equal(summary.latestHighlight?.patientName, 'Daniel R.');

  const emptySummary = computeReviewSummary([], '4.8', 120);
  assert.equal(emptySummary.averageRating, '4.8');
  assert.equal(emptySummary.totalReviews, 120);
  assert.equal(emptySummary.latestHighlight, null);
});

test('validatePaymentDetails validates card, insurance, and clinic payment methods', () => {
  const badCard = validatePaymentDetails({
    method: 'card',
    cardholderName: 'M',
    cardNumber: '4242',
    expiry: '13/20',
    cvc: '1',
  });
  assert.ok(badCard.cardholderName);
  assert.ok(badCard.cardNumber);
  assert.ok(badCard.expiry);
  assert.ok(badCard.cvc);

  const goodCard = validatePaymentDetails({
    method: 'card',
    cardholderName: 'Maya Lin',
    cardNumber: '4242 4242 4242 4242',
    expiry: '08/28',
    cvc: '412',
  });
  assert.equal(Object.keys(goodCard).length, 0);
  assert.equal(extractCardLast4('4242 4242 4242 4242'), '4242');
  assert.equal(derivePaymentStatus('card'), 'paid');
  assert.equal(
    formatPaymentSummary('card', 'paid', '4242'),
    'Card ending in 4242 · Paid'
  );

  const badUpi = validatePaymentDetails({
    method: 'upi',
    upiId: 'invalid-upi',
  });
  assert.ok(badUpi.upiId);

  const goodUpi = validatePaymentDetails({
    method: 'upi',
    upiId: 'maya.lin@okaxis',
  });
  assert.equal(Object.keys(goodUpi).length, 0);
  assert.equal(derivePaymentStatus('upi'), 'paid');
  assert.equal(formatPaymentSummary('upi', 'paid'), 'UPI · Paid');

  const badInsurance = validatePaymentDetails({
    method: 'insurance',
    insuranceMemberId: '12',
  });
  assert.ok(badInsurance.insuranceMemberId);

  const clinic = validatePaymentDetails({ method: 'clinic' });
  assert.equal(Object.keys(clinic).length, 0);
  assert.equal(derivePaymentStatus('clinic'), 'pay_at_clinic');
});

test('validateCancellationReason enforces a clear cancellation reason', () => {
  assert.ok(validateCancellationReason(''));
  assert.ok(validateCancellationReason('no'));
  assert.equal(validateCancellationReason('Schedule conflict'), null);
});

test('formatInrCurrency formats Indian Rupee amounts accurately', () => {
  assert.equal(formatInrCurrency(1500), '₹1,500');
  assert.equal(formatInrCurrency(850), '₹850');
  assert.equal(formatInrCurrency(100000), '₹1,00,000');
});

test('validateReviewSubmission enforces star range and meaningful feedback', () => {
  const invalid = validateReviewSubmission({ rating: 0, comment: 'Good' });
  assert.ok(invalid.rating);
  assert.ok(invalid.comment);

  const valid = validateReviewSubmission({
    rating: 5,
    comment: 'Explained the diagnosis thoroughly and answered every question patiently.',
  });
  assert.equal(Object.keys(valid).length, 0);
});

test('calculateUpdatedDoctorRating updates weighted rating and review count', () => {
  const next = calculateUpdatedDoctorRating('4.8', 9, 5);
  assert.equal(next.reviewCount, 10);
  assert.equal(next.rating, '4.8');

  const first = calculateUpdatedDoctorRating('0.0', 0, 4);
  assert.equal(first.reviewCount, 1);
  assert.equal(first.rating, '4.0');

  assert.equal(formatReviewerDisplayName('Maya Lin'), 'Maya L.');
  assert.equal(formatReviewerDisplayName('Aarav'), 'Aarav');
});

