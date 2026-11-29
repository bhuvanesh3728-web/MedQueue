import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  MapPin,
  MessageSquarePlus,
  Search,
  Star,
  Video,
  X,
} from 'lucide-react';
import { fetchDoctorReviews, type BookedAppointment } from '../lib/api';
import {
  filterDoctors,
  formatTime12h,
  STAR_RATING_LABELS,
  validateReviewSubmission,
  type DoctorReviewItem,
  type DoctorSummary,
  type ReviewSubmissionErrors,
} from '../utils/bookingLogic';

interface DoctorDirectoryProps {
  doctors: DoctorSummary[];
  loading: boolean;
  error: string | null;
  completedAppointments: BookedAppointment[];
  localReviewsByDoctor: Record<number, DoctorReviewItem[]>;
  reviewTarget: { doctorId: number; appointmentId: number } | null;
  onClearReviewTarget: () => void;
  onSubmitReview: (payload: {
    doctorId: number;
    appointmentId: number;
    rating: number;
    comment: string;
  }) => Promise<DoctorReviewItem>;
  onRetry: () => void;
  onSelectDoctor: (doctor: DoctorSummary) => void;
}

function DoctorPortrait({ doctor }: { doctor: DoctorSummary }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    const initials = doctor.fullName
      .replace(/^Dr\.\s*/i, '')
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2);
    return (
      <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-700 font-display text-2xl font-bold">
        {initials}
      </div>
    );
  }

  return (
    <img
      src={doctor.avatarUrl}
      alt={`Portrait of ${doctor.fullName}, ${doctor.specialty}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.03]"
    />
  );
}

function StaticStarBar({ rating }: { rating: number }) {
  const rounded = Math.round(rating);
  return (
    <span
      className="inline-flex items-center gap-0.5 shrink-0"
      aria-hidden="true"
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`w-3.5 h-3.5 ${
            star <= rounded
              ? 'text-amber-500 fill-amber-500'
              : 'text-slate-200 fill-slate-200'
          }`}
        />
      ))}
    </span>
  );
}

export function DoctorDirectory({
  doctors,
  loading,
  error,
  completedAppointments,
  localReviewsByDoctor,
  reviewTarget,
  onClearReviewTarget,
  onSubmitReview,
  onRetry,
  onSelectDoctor,
}: DoctorDirectoryProps) {
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedReviewsDoctorId, setExpandedReviewsDoctorId] = useState<
    number | null
  >(null);
  const [reviewsCache, setReviewsCache] = useState<
    Record<number, DoctorReviewItem[]>
  >({});
  const [reviewsLoadingId, setReviewsLoadingId] = useState<number | null>(null);
  const [reviewsErrorById, setReviewsErrorById] = useState<
    Record<number, string>
  >({});

  // Interactive star-rating & review composer state
  const [reviewComposerDoctorId, setReviewComposerDoctorId] = useState<
    number | null
  >(null);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<
    number | null
  >(null);
  const [starRating, setStarRating] = useState<number>(0);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewFormErrors, setReviewFormErrors] =
    useState<ReviewSubmissionErrors>({});
  const [reviewSubmitError, setReviewSubmitError] = useState<string | null>(
    null
  );
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccessMessageByDoctor, setReviewSuccessMessageByDoctor] =
    useState<Record<number, string>>({});

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialty)));
    return ['All', ...unique];
  }, [doctors]);

  const visibleDoctors = filterDoctors(doctors, selectedSpecialty, searchQuery);

  const loadDoctorReviews = async (doctorId: number, forceRefresh = false) => {
    if (!forceRefresh && reviewsCache[doctorId]) {
      return;
    }

    setReviewsLoadingId(doctorId);
    setReviewsErrorById((prev) => {
      const next = { ...prev };
      delete next[doctorId];
      return next;
    });

    try {
      const data = await fetchDoctorReviews(doctorId);
      setReviewsCache((prev) => ({ ...prev, [doctorId]: data.reviews }));
    } catch (err: unknown) {
      setReviewsErrorById((prev) => ({
        ...prev,
        [doctorId]:
          err instanceof Error
            ? err.message
            : 'Unable to load patient reviews.',
      }));
    } finally {
      setReviewsLoadingId((current) =>
        current === doctorId ? null : current
      );
    }
  };

  // Auto-open review composer when user clicks "Leave Review" from My Appointments
  useEffect(() => {
    if (!reviewTarget) {
      return;
    }
    setSelectedSpecialty('All');
    setSearchQuery('');
    setExpandedReviewsDoctorId(reviewTarget.doctorId);
    setReviewComposerDoctorId(reviewTarget.doctorId);
    setSelectedAppointmentId(reviewTarget.appointmentId);
    setStarRating(0);
    setHoverRating(0);
    setReviewComment('');
    setReviewFormErrors({});
    setReviewSubmitError(null);
    void loadDoctorReviews(reviewTarget.doctorId);

    const scrollTimer = window.setTimeout(() => {
      const card = document.getElementById(
        `doctor-card-${reviewTarget.doctorId}`
      );
      card?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);

    onClearReviewTarget();
    return () => window.clearTimeout(scrollTimer);
  }, [reviewTarget, onClearReviewTarget]);

  const handleToggleReviews = async (doctorId: number) => {
    if (expandedReviewsDoctorId === doctorId) {
      setExpandedReviewsDoctorId(null);
      if (reviewComposerDoctorId === doctorId) {
        setReviewComposerDoctorId(null);
      }
      return;
    }

    setExpandedReviewsDoctorId(doctorId);
    await loadDoctorReviews(doctorId);
  };

  const handleOpenReviewComposer = (
    doctorId: number,
    eligibleAppointments: BookedAppointment[]
  ) => {
    const firstEligible = eligibleAppointments[0];
    if (!firstEligible) return;
    setExpandedReviewsDoctorId(doctorId);
    setReviewComposerDoctorId(doctorId);
    setSelectedAppointmentId(firstEligible.id);
    setStarRating(0);
    setHoverRating(0);
    setReviewComment('');
    setReviewFormErrors({});
    setReviewSubmitError(null);
    void loadDoctorReviews(doctorId);
  };

  const handleReviewSubmit = async (
    e: React.FormEvent,
    doctorId: number,
    eligibleAppointments: BookedAppointment[]
  ) => {
    e.preventDefault();
    setReviewSubmitError(null);

    const targetApptId =
      selectedAppointmentId ?? eligibleAppointments[0]?.id ?? null;
    if (!targetApptId) {
      setReviewSubmitError(
        'Select a completed appointment before submitting feedback.'
      );
      return;
    }

    const errors = validateReviewSubmission({
      rating: starRating,
      comment: reviewComment,
    });
    setReviewFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }

    setReviewSubmitting(true);
    try {
      const createdReview = await onSubmitReview({
        doctorId,
        appointmentId: targetApptId,
        rating: starRating,
        comment: reviewComment.trim(),
      });

      setReviewsCache((prev) => {
        const existing = prev[doctorId] ?? [];
        const withoutDuplicate = existing.filter(
          (r) => r.id !== createdReview.id
        );
        return { ...prev, [doctorId]: [createdReview, ...withoutDuplicate] };
      });
      setReviewComposerDoctorId(null);
      setStarRating(0);
      setHoverRating(0);
      setReviewComment('');
      setReviewFormErrors({});
      setReviewSuccessMessageByDoctor((prev) => ({
        ...prev,
        [doctorId]: 'Thank you—your verified star rating and review are now live.',
      }));
    } catch (err: unknown) {
      setReviewSubmitError(
        err instanceof Error
          ? err.message
          : 'Unable to submit your review. Please try again.'
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <section
      id="specialists-directory"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 text-balance">
            Find your specialist
          </h2>
          <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
            Search in real time by doctor name or clinical specialization to
            inspect live open time slots, star ratings, and verified patient
            reviews.
          </p>
        </div>

        {/* Real-Time Text Input Search Bar */}
        <div className="w-full lg:w-96">
          <label
            htmlFor="doctor-search"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Search by doctor name or specialization
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="doctor-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="e.g., Dr. Elena Vance, Cardiology, Psychiatry..."
              className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 transition-colors"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {!loading && !error && (
            <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              {searchQuery.trim()
                ? `${visibleDoctors.length} ${
                    visibleDoctors.length === 1 ? 'match' : 'matches'
                  } for "${searchQuery.trim()}"`
                : `Showing ${visibleDoctors.length} of ${doctors.length} specialists`}
            </p>
          )}
        </div>
      </div>

      {/* Interactive Specialty Filter Bar with Motion layoutId Sliding Indicator */}
      <div
        role="tablist"
        aria-label="Filter specialists by department"
        className="mt-8 isolate flex items-center gap-1.5 overflow-x-auto pb-3 border-b border-slate-200"
      >
        {specialties.map((specialty) => {
          const isActive = selectedSpecialty === specialty;
          return (
            <button
              key={specialty}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedSpecialty(specialty)}
              className={`relative px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                isActive
                  ? 'text-white'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/50'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="specialty-active-indicator"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 bg-slate-900 rounded-lg z-0"
                />
              )}
              <span className="relative z-10">{specialty}</span>
            </button>
          );
        })}
      </div>

      {/* Loading Skeletons */}
      {loading && (
        <div
          aria-label="Loading specialists"
          className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="bg-white border border-slate-200 rounded-2xl p-6 animate-pulse"
            >
              <div className="flex items-start gap-4">
                <div className="w-20 h-20 rounded-xl bg-slate-200 shrink-0" />
                <div className="flex-1 space-y-2.5 pt-1">
                  <div className="h-4 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-2/3" />
                </div>
              </div>
              <div className="mt-6 h-12 bg-slate-100 rounded-lg" />
              <div className="mt-6 h-10 bg-slate-200 rounded-xl" />
            </div>
          ))}
        </div>
      )}

      {/* Error State */}
      {!loading && error && (
        <div
          role="alert"
          className="mt-8 bg-white border border-rose-200 rounded-2xl p-8 text-center"
        >
          <p className="text-base font-semibold text-slate-900">
            Could not load clinic directory
          </p>
          <p className="mt-1.5 text-sm text-slate-600">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Empty Search Result */}
      {!loading && !error && visibleDoctors.length === 0 && (
        <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            No specialists match your current filter
          </p>
          <p className="mt-1.5 text-sm text-slate-600">
            Clear your search terms or switch back to all departments to see
            available clinicians.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSpecialty('All');
              setSearchQuery('');
            }}
            className="mt-5 px-4 py-2 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors"
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Specialist Grid */}
      {!loading && !error && visibleDoctors.length > 0 && (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
          {visibleDoctors.map((doctor) => {
            const summary = doctor.reviewSummary;
            const ratingText = summary?.averageRating ?? doctor.rating;
            const numericRating = Number.parseFloat(ratingText) || 5;
            const totalReviews = summary?.totalReviews ?? doctor.reviewCount;
            const recommendRate = summary?.recommendRate ?? 98;
            const highlight = summary?.latestHighlight ?? null;
            const isExpanded = expandedReviewsDoctorId === doctor.id;
            const isComposingReview = reviewComposerDoctorId === doctor.id;
            const sessionLocalReviews = localReviewsByDoctor[doctor.id] ?? [];
            const fetchedReviews = reviewsCache[doctor.id] ?? [];
            const loadedReviews = [
              ...sessionLocalReviews,
              ...fetchedReviews.filter(
                (r) => !sessionLocalReviews.some((local) => local.id === r.id)
              ),
            ];
            const isLoadingReviews = reviewsLoadingId === doctor.id;
            const reviewLoadError = reviewsErrorById[doctor.id];
            const eligibleCompleted = completedAppointments.filter(
              (appt) => appt.doctorId === doctor.id && !appt.hasReview
            );
            const reviewSuccessMsg = reviewSuccessMessageByDoctor[doctor.id];
            const activeDisplayStars = hoverRating || starRating;

            return (
              <motion.article
                id={`doctor-card-${doctor.id}`}
                key={doctor.id}
                layout
                whileHover={{ y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="group bg-white border border-slate-200/90 hover:border-slate-300 rounded-2xl p-6 flex flex-col justify-between transition-colors"
              >
                <div>
                  {/* Header Row: Portrait + Clean Unboxed Metadata */}
                  <div className="flex items-start gap-4">
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
                      <DoctorPortrait doctor={doctor} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-teal-700">
                        {doctor.specialty}
                      </p>
                      <h3 className="mt-0.5 text-lg font-bold text-slate-950 tracking-tight truncate">
                        {doctor.fullName}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {doctor.credentials} · {doctor.experienceYears} yrs exp
                      </p>
                      <p
                        className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-700 font-mono tabular-nums whitespace-nowrap"
                        aria-label={`Rated ${ratingText} out of 5 based on ${totalReviews} reviews`}
                      >
                        <StaticStarBar rating={numericRating} />
                        <span className="font-semibold text-slate-950">
                          {ratingText}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span>{totalReviews} reviews</span>
                      </p>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="mt-4 text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {doctor.bio}
                  </p>

                  {/* Backend-Fetched Patient Review Summary Highlight */}
                  {highlight && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800">
                          Latest Review ·{' '}
                          <span className="text-teal-700 font-medium">
                            {recommendRate}% recommend
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-slate-500 whitespace-nowrap shrink-0">
                          {highlight.rating}.0 / 5 · {highlight.visitedOn}
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed line-clamp-2">
                        &ldquo;{highlight.comment}&rdquo;
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {highlight.patientName} · {highlight.visitReason}
                      </p>
                    </div>
                  )}

                  {/* Clinical Details List (Unboxed, Hairline Divided) */}
                  <dl className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500">
                        <MapPin
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Location</span>
                      </dt>
                      <dd className="font-medium text-slate-800 text-right truncate">
                        {doctor.location}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500">
                        <Video
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Consultation</span>
                      </dt>
                      <dd className="font-medium text-slate-800 text-right">
                        {doctor.acceptsTelehealth
                          ? 'In-Person / Telehealth'
                          : 'In-Person Only'}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <dt className="flex items-center gap-1.5 text-slate-500">
                        <Clock
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Next Open Slot</span>
                      </dt>
                      <dd className="font-mono tabular-nums font-medium text-teal-800 text-right">
                        {doctor.nextAvailableSlot
                          ? `${doctor.nextAvailableSlot.slotDate} · ${formatTime12h(
                              doctor.nextAvailableSlot.startTime
                            )}`
                          : 'Check calendar'}
                      </dd>
                    </div>
                  </dl>

                  {/* Review Confirmation Banner */}
                  {reviewSuccessMsg && (
                    <div
                      role="status"
                      className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-2"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{reviewSuccessMsg}</span>
                    </div>
                  )}

                  {/* Eligible Completed Visit Prompt */}
                  {eligibleCompleted.length > 0 && !isComposingReview && (
                    <div className="mt-4 pt-3.5 border-t border-teal-100 flex items-center justify-between gap-2">
                      <p className="text-xs text-teal-900 font-medium">
                        Completed visit ready for feedback
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenReviewComposer(doctor.id, eligibleCompleted)
                        }
                        aria-label={`Write a review for ${doctor.fullName}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <MessageSquarePlus
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                        <span>Write a Review</span>
                      </button>
                    </div>
                  )}

                  {/* Expandable Reviews List + Post-Visit Star-Rating Form */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="mt-4 pt-4 border-t border-slate-200 space-y-4"
                      >
                        {/* Star-Rating & Review Form for Completed Appointments */}
                        {isComposingReview && eligibleCompleted.length > 0 && (
                          <form
                            noValidate
                            onSubmit={(e) =>
                              void handleReviewSubmit(
                                e,
                                doctor.id,
                                eligibleCompleted
                              )
                            }
                            aria-label={`Submit star rating and review for ${doctor.fullName}`}
                            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-slate-950">
                                  Rate Your Completed Visit
                                </p>
                                <p className="mt-0.5 text-[11px] text-slate-500">
                                  Verified feedback for {doctor.fullName}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setReviewComposerDoctorId(null)}
                                aria-label="Close review form"
                                className="text-xs font-medium text-slate-500 hover:text-slate-900"
                              >
                                Cancel
                              </button>
                            </div>

                            {eligibleCompleted.length > 1 ? (
                              <div>
                                <label
                                  htmlFor={`review-appt-${doctor.id}`}
                                  className="block text-[11px] font-semibold text-slate-700 mb-1"
                                >
                                  Completed Appointment
                                </label>
                                <select
                                  id={`review-appt-${doctor.id}`}
                                  value={
                                    selectedAppointmentId ??
                                    eligibleCompleted[0].id
                                  }
                                  onChange={(e) =>
                                    setSelectedAppointmentId(
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono tabular-nums"
                                >
                                  {eligibleCompleted.map((appt) => (
                                    <option key={appt.id} value={appt.id}>
                                      {appt.appointmentDate} ·{' '}
                                      {appt.referenceCode} ({appt.reasonForVisit})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                                Completed visit:{' '}
                                {eligibleCompleted[0].appointmentDate} ·{' '}
                                {eligibleCompleted[0].referenceCode}
                              </p>
                            )}

                            {reviewSubmitError && (
                              <p
                                role="alert"
                                className="text-xs text-rose-800 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg"
                              >
                                {reviewSubmitError}
                              </p>
                            )}

                            {/* Interactive 1–5 Star Rating Picker */}
                            <div>
                              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Star Rating *
                              </span>
                              <div className="flex items-center gap-3">
                                <div
                                  role="radiogroup"
                                  aria-label={`Star rating for ${doctor.fullName}`}
                                  className="inline-flex items-center gap-1"
                                  onMouseLeave={() => setHoverRating(0)}
                                >
                                  {[1, 2, 3, 4, 5].map((value) => {
                                    const filled = value <= activeDisplayStars;
                                    const checked = starRating === value;
                                    return (
                                      <button
                                        key={value}
                                        type="button"
                                        role="radio"
                                        aria-checked={checked}
                                        aria-label={`${value} ${
                                          value === 1 ? 'star' : 'stars'
                                        } - ${STAR_RATING_LABELS[value]}`}
                                        onMouseEnter={() =>
                                          setHoverRating(value)
                                        }
                                        onClick={() => {
                                          setStarRating(value);
                                          if (reviewFormErrors.rating) {
                                            setReviewFormErrors((prev) => ({
                                              ...prev,
                                              rating: undefined,
                                            }));
                                          }
                                        }}
                                        className="p-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 transition-transform hover:scale-110"
                                      >
                                        <Star
                                          className={`w-5 h-5 transition-colors ${
                                            filled
                                              ? 'text-amber-500 fill-amber-500'
                                              : 'text-slate-300 fill-transparent'
                                          }`}
                                          aria-hidden="true"
                                        />
                                      </button>
                                    );
                                  })}
                                </div>
                                {activeDisplayStars > 0 && (
                                  <span className="text-xs font-semibold text-slate-800 font-mono tabular-nums">
                                    {activeDisplayStars}/5 ·{' '}
                                    {STAR_RATING_LABELS[activeDisplayStars]}
                                  </span>
                                )}
                              </div>
                              {reviewFormErrors.rating && (
                                <p className="mt-1 text-xs text-rose-600">
                                  {reviewFormErrors.rating}
                                </p>
                              )}
                            </div>

                            {/* Review Comment Textarea */}
                            <div>
                              <div className="flex items-center justify-between mb-1">
                                <label
                                  htmlFor={`review-comment-${doctor.id}`}
                                  className="text-xs font-semibold text-slate-700"
                                >
                                  Your Experience *
                                </label>
                                <span className="text-[11px] font-mono tabular-nums text-slate-400">
                                  {reviewComment.trim().length}/600
                                </span>
                              </div>
                              <textarea
                                id={`review-comment-${doctor.id}`}
                                rows={3}
                                maxLength={600}
                                value={reviewComment}
                                onChange={(e) => {
                                  setReviewComment(e.target.value);
                                  if (reviewFormErrors.comment) {
                                    setReviewFormErrors((prev) => ({
                                      ...prev,
                                      comment: undefined,
                                    }));
                                  }
                                }}
                                placeholder="Share how clearly the specialist explained your diagnosis, wait time, and care plan..."
                                className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                              />
                              {reviewFormErrors.comment && (
                                <p className="mt-1 text-xs text-rose-600">
                                  {reviewFormErrors.comment}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="submit"
                                disabled={reviewSubmitting}
                                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                              >
                                {reviewSubmitting
                                  ? 'Submitting Review...'
                                  : 'Submit Review'}
                              </button>
                            </div>
                          </form>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">
                            Verified Patient Reviews
                          </p>
                          {eligibleCompleted.length === 0 && (
                            <span className="text-[11px] text-slate-500">
                              Unlocked after completed visit
                            </span>
                          )}
                        </div>

                        {isLoadingReviews && (
                          <p className="text-xs text-slate-500">
                            Loading reviews...
                          </p>
                        )}

                        {reviewLoadError && (
                          <p role="alert" className="text-xs text-rose-700">
                            {reviewLoadError}
                          </p>
                        )}

                        {!isLoadingReviews &&
                          !reviewLoadError &&
                          loadedReviews.length > 0 && (
                            <ul className="divide-y divide-slate-100">
                              {loadedReviews.map((review) => (
                                <li
                                  key={review.id}
                                  className="py-2.5 first:pt-0 last:pb-0"
                                >
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-slate-800">
                                      {review.patientName}
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-500">
                                      <StaticStarBar rating={review.rating} />
                                      <span>{review.visitedOn}</span>
                                    </span>
                                  </div>
                                  <p className="mt-0.5 text-[11px] text-teal-700">
                                    {review.visitReason}
                                  </p>
                                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                                    {review.comment}
                                  </p>
                                </li>
                              ))}
                            </ul>
                          )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Footer Action Row (No Consultation Fee) */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-label={`${isExpanded ? 'Hide' : 'Read'} reviews for ${doctor.fullName}`}
                    onClick={() => void handleToggleReviews(doctor.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-teal-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-md py-1"
                  >
                    <span>{isExpanded ? 'Hide reviews' : 'Read reviews'}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectDoctor(doctor)}
                    aria-label={`Select time slot with ${doctor.fullName}`}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                  >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                    <span>Select Time Slot</span>
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </section>
  );
}
