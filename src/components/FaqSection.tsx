import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronDown,
  Clock,
  CreditCard,
  Headphones,
  Mail,
  Phone,
  UserCheck,
} from 'lucide-react';

type FaqCategory = 'All' | 'Booking' | 'Visits & Telehealth' | 'Records & Billing';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'All'>;
  question: string;
  answer: string;
}

const FAQ_CATEGORIES: FaqCategory[] = [
  'All',
  'Booking',
  'Visits & Telehealth',
  'Records & Billing',
];

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'book-reschedule-cancel',
    category: 'Booking',
    question: 'How do I book, reschedule, or cancel an appointment?',
    answer:
      'Choose any specialist from the directory and click Select Time Slot to pick an open 30-minute window over the next 7 days. Once confirmed, you can reschedule to another open slot or cancel directly from the My Appointments tab with no phone call required.',
  },
  {
    id: 'referral-needed',
    category: 'Booking',
    question: 'Do I need a primary care referral before booking a specialist?',
    answer:
      'No clinic referral is required to reserve an appointment through MedQueue. If your insurance plan requires a referral authorization for specialist coverage, you can add your insurer details in your Patient Profile so our care coordinators can verify coverage ahead of your visit.',
  },
  {
    id: 'telehealth-vs-inperson',
    category: 'Visits & Telehealth',
    question: 'Which consultations are offered via telehealth versus in person?',
    answer:
      'Each specialist card lists whether the clinician offers both In-Person and Telehealth visits or In-Person Only care. Procedures requiring physical diagnostics, imaging, or joint exams take place on campus, while follow-ups, medication reviews, and lab consultations are available by secure video.',
  },
  {
    id: 'prepare-first-visit',
    category: 'Visits & Telehealth',
    question: 'What should I prepare before my first specialist consultation?',
    answer:
      'Arrive 10 minutes early for in-person appointments or join your video link 5 minutes ahead for telehealth. Completing your Patient Profile beforehand with current medications, known allergies, and recent lab notes allows your specialist to spend the full 30-minute slot focused on your care plan.',
  },
  {
    id: 'patient-profile-prefill',
    category: 'Records & Billing',
    question: 'How does my Patient Profile work across future bookings?',
    answer:
      'Your Patient Profile stores your contact details, date of birth, blood group, insurance provider, and clinical notes in one dedicated record. Whenever you book a new appointment, those details automatically pre-fill the intake step—and signing in with Google syncs your profile securely across devices.',
  },
  {
    id: 'insurance-billing',
    category: 'Records & Billing',
    question: 'Which payment options and insurance plans are accepted?',
    answer:
      'You can pay during booking with Credit/Debit Card, instant UPI ID, Insurance co-pay verification, or choose Pay at Clinic to settle at check-in. MedQueue accepts major PPO, HMO, and health insurance plans, and every booking summary records your payment status clearly.',
  },
  {
    id: 'verified-reviews',
    category: 'Records & Billing',
    question: 'Are the patient ratings and reviews on specialist profiles verified?',
    answer:
      'Yes. Every patient review displayed in our directory comes from a completed MedQueue consultation, including the visit type and date. You can expand Read reviews on any specialist card to inspect individual patient feedback before selecting a time slot.',
  },
];

interface FaqSectionProps {
  onQuickBook: () => void;
  onOpenProfile: () => void;
  onViewAppointments: () => void;
}

export function FaqSection({
  onQuickBook,
  onOpenProfile,
  onViewAppointments,
}: FaqSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<FaqCategory>('All');
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);

  const visibleItems = useMemo(() => {
    if (selectedCategory === 'All') {
      return FAQ_ITEMS;
    }
    return FAQ_ITEMS.filter((item) => item.category === selectedCategory);
  }, [selectedCategory]);

  const handleCategoryChange = (category: FaqCategory) => {
    setSelectedCategory(category);
    const matching =
      category === 'All'
        ? FAQ_ITEMS
        : FAQ_ITEMS.filter((item) => item.category === category);
    if (matching.length > 0 && !matching.some((item) => item.id === openId)) {
      setOpenId(matching[0].id);
    }
  };

  return (
    <section
      id="patient-support"
      aria-labelledby="patient-support-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
    >
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div>
          <p className="text-xs font-semibold text-teal-700">
            MedQueue Care Desk
          </p>
          <h1
            id="patient-support-heading"
            className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-950"
          >
            Patient Support
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            Get clear answers on appointment scheduling, telehealth preparation,
            UPI and card payments, and managing your patient record.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={onViewAppointments}
            className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            My Appointments
          </button>
          <button
            type="button"
            onClick={onQuickBook}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            Book a Visit
          </button>
        </div>
      </div>

      {/* Editorial 12-Column Split: Support Channels + Interactive FAQ */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Care Desk & Quick Actions */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-950">
                Direct Care Coordination
              </h2>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                Reach our clinical scheduling and billing team for urgent visit
                adjustments or telehealth setup assistance.
              </p>
            </div>

            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-3 first:pt-0 flex items-start gap-3">
                <Phone
                  className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-semibold text-slate-900">
                    Scheduling &amp; Triage Line
                  </dt>
                  <dd className="mt-0.5 text-slate-600 font-mono tabular-nums">
                    +1 (415) 555-0180
                  </dd>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <Mail
                  className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-semibold text-slate-900">
                    Patient Support Email
                  </dt>
                  <dd className="mt-0.5 text-slate-600">
                    support@medqueue.in
                  </dd>
                </div>
              </div>

              <div className="py-3 flex items-start gap-3">
                <Clock
                  className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-semibold text-slate-900">
                    Care Desk Hours
                  </dt>
                  <dd className="mt-0.5 text-slate-600 font-mono tabular-nums">
                    Daily · 08:00 – 19:00
                  </dd>
                </div>
              </div>

              <div className="py-3 last:pb-0 flex items-start gap-3">
                <CreditCard
                  className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-semibold text-slate-900">
                    Billing, Insurance &amp; UPI Desk
                  </dt>
                  <dd className="mt-0.5 text-slate-600">
                    Receipts, plan co-pay verification, and instant UPI
                    confirmations
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-950">
              <Headphones
                className="w-4 h-4 text-teal-700 shrink-0"
                aria-hidden="true"
              />
              <h2>Quick Self-Service</h2>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Manage your schedule or intake details directly without waiting on
              hold.
            </p>
            <div className="pt-1 space-y-2">
              <button
                type="button"
                onClick={onViewAppointments}
                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl flex items-center justify-between transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Calendar
                    className="w-3.5 h-3.5 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Reschedule or cancel a visit</span>
                </span>
                <span className="text-teal-700">Open</span>
              </button>
              <button
                type="button"
                onClick={onOpenProfile}
                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-200/80 rounded-xl flex items-center justify-between transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <UserCheck
                    className="w-3.5 h-3.5 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Update Patient Profile &amp; insurance</span>
                </span>
                <span className="text-teal-700">Open</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Frequently Asked Questions */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h2
              id="faq-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-slate-950"
            >
              Frequently asked questions
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Filter by topic to find guidance on bookings, telehealth visits,
              payments, and patient records.
            </p>
          </div>

          {/* Interactive Category Filter Controls */}
          <div
            role="tablist"
            aria-label="Filter frequently asked questions by topic"
            className="flex flex-wrap items-center gap-2 pb-4 border-b border-slate-200"
          >
            {FAQ_CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleCategoryChange(category)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          {/* Hairline-Divided Q&A Accordion */}
          <div className="divide-y divide-slate-200">
            {visibleItems.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `faq-panel-${item.id}`;
              const buttonId = `faq-trigger-${item.id}`;
              return (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenId(isOpen ? null : item.id)}
                      className="w-full flex items-start justify-between gap-4 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-lg py-0.5"
                    >
                      <div className="space-y-1">
                        <span className="block text-xs font-medium text-teal-700">
                          {item.category}
                        </span>
                        <span className="block text-base font-semibold text-slate-950 group-hover:text-teal-800 transition-colors">
                          {item.question}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-5 h-5 text-slate-400 group-hover:text-slate-700 shrink-0 mt-1 transition-transform duration-150 ${
                          isOpen ? 'rotate-180 text-teal-700' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  </h3>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="pt-3 pr-8"
                      >
                        <p className="text-sm text-slate-600 leading-relaxed">
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
