import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, CalendarCheck2 } from 'lucide-react';

interface HeroSectionProps {
  totalSpecialists: number;
  totalSpecialties: number;
  totalOpenSlots: number;
  onExploreSpecialists: () => void;
  onQuickBook: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_clinic_atrium_1795964680634.jpg';

export function HeroSection({
  totalSpecialists,
  totalSpecialties,
  totalOpenSlots,
  onExploreSpecialists,
  onQuickBook,
}: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [heroImageError, setHeroImageError] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });
  const imageY = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);

  return (
    <section
      ref={sectionRef}
      className="border-b border-slate-200/80 bg-white overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Narrative Column */}
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-sm font-medium text-teal-700 tracking-normal mb-4">
                MedQueue · Same-Week Clinical Scheduling
              </p>

              <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-bold tracking-tight text-slate-950 text-balance max-w-xl">
                Book board-certified specialists without the waiting room delay.
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 max-w-xl">
                Browse clinicians across {totalSpecialties || 11} specialty
                departments, inspect real-time 30-minute availability windows,
                and confirm in-person or telehealth consultations in under two
                minutes.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <motion.button
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  onClick={onQuickBook}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
                  <span>Book an Appointment</span>
                </motion.button>

                <button
                  type="button"
                  onClick={onExploreSpecialists}
                  className="inline-flex items-center gap-2 px-4 py-3.5 text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-xl"
                >
                  <span>Browse Specialists</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-200/80 text-xs sm:text-sm text-slate-500 flex flex-wrap items-center gap-x-6 gap-y-2">
              <span>No referral required</span>
              <span>Instant slot locking</span>
              <span>Free rescheduling up to 2h prior</span>
            </div>
          </div>

          {/* Right Architectural Visual Carrier */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden bg-slate-100 min-h-[280px] sm:min-h-[360px] lg:min-h-[430px] border border-slate-200/70">
            {heroImageError ? (
              <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-teal-50/60 p-8 text-center">
                <p className="font-display text-xl font-semibold text-slate-900">
                  MedQueue Medical Atrium
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  North Pavilion · Daylight Clinical Campus
                </p>
              </div>
            ) : (
              <motion.img
                style={{ y: imageY }}
                src={HERO_IMAGE}
                alt="Sunlit travertine reception atrium inside MedQueue Medical Center"
                referrerPolicy="no-referrer"
                onError={() => setHeroImageError(true)}
                className="w-full h-[108%] -mt-[4%] object-cover object-center"
              />
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent p-6 sm:p-7">
              <p className="text-sm font-medium text-white">
                North & West Pavilions · Open Daily 08:30 – 17:00
              </p>
              <p className="mt-1 text-xs text-slate-200">
                In-person diagnostic suites and HIPAA-ready telehealth consultations
              </p>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Clinic Overview Strip Below Hero Split */}
        <div className="mt-10 pt-8 border-t border-slate-200/80 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          <div>
            <p className="text-xs font-medium text-slate-500">Active Specialists</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 font-mono tabular-nums">
              {totalSpecialists || 11}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Board-certified department leads
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Open Slots (7 Days)</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-teal-700 font-mono tabular-nums">
              {totalOpenSlots}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Real-time 30-minute windows
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Clinical Specialties</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 font-mono tabular-nums">
              {totalSpecialties || 11}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Cardiology to Psychiatry
            </p>
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500">Average Intake Time</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 font-mono tabular-nums">
              90s
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Direct booking confirmation
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
