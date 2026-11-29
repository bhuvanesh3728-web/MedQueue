import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, ShieldCheck, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PatientProfile } from '../lib/api';

interface PatientProfilePanelProps {
  patientProfile: PatientProfile | null;
  loading: boolean;
  onSavePatientProfile: (
    payload: Omit<PatientProfile, 'id' | 'userId' | 'updatedAt'>
  ) => Promise<void>;
  onViewAppointments: () => void;
  onBrowseSpecialists: () => void;
}

export function PatientProfilePanel({
  patientProfile,
  loading,
  onSavePatientProfile,
  onViewAppointments,
  onBrowseSpecialists,
}: PatientProfilePanelProps) {
  const { user, signInWithGoogle } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [medicalNotes, setMedicalNotes] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSavedMessage, setProfileSavedMessage] = useState<string | null>(
    null
  );
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    if (patientProfile) {
      setFullName(patientProfile.fullName);
      setEmail(patientProfile.email);
      setPhone(patientProfile.phone);
      setDateOfBirth(patientProfile.dateOfBirth);
      setGender(patientProfile.gender);
      setBloodGroup(patientProfile.bloodGroup || '');
      setInsuranceProvider(patientProfile.insuranceProvider || '');
      setMedicalNotes(patientProfile.medicalNotes || '');
    } else if (user) {
      setFullName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
  }, [patientProfile, user]);

  const isRecordComplete = Boolean(
    fullName.trim() &&
      email.trim() &&
      phone.trim() &&
      dateOfBirth.trim() &&
      gender.trim()
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSavedMessage(null);

    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !dateOfBirth.trim() ||
      !gender.trim()
    ) {
      setProfileError('Complete all required patient fields before saving.');
      return;
    }

    setProfileSaving(true);
    try {
      await onSavePatientProfile({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        dateOfBirth: dateOfBirth.trim(),
        gender: gender.trim(),
        bloodGroup: bloodGroup.trim() || null,
        insuranceProvider: insuranceProvider.trim() || null,
        medicalNotes: medicalNotes.trim() || null,
      });
      setProfileSavedMessage('Patient profile saved.');
    } catch (err: unknown) {
      setProfileError(
        err instanceof Error ? err.message : 'Could not save patient details.'
      );
    } finally {
      setProfileSaving(false);
    }
  };

  return (
    <section
      id="patient-profile-record"
      aria-labelledby="patient-profile-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-slate-200">
        <div>
          <h1
            id="patient-profile-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-950"
          >
            Patient Profile
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-2xl">
            Keep your personal details, insurance coverage, and medical notes up
            to date so future specialist bookings pre-fill automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onViewAppointments}
            className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            My Appointments
          </button>
          <button
            type="button"
            onClick={onBrowseSpecialists}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            Book New Appointment
          </button>
        </div>
      </div>

      {!user && (
        <div className="mt-6 p-5 rounded-2xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-950">
              Sign in with Google to save your patient profile permanently
            </p>
            <p className="mt-1 text-xs text-slate-600">
              You can fill out your profile now for this session, or sign in to
              sync your intake record securely across devices.
            </p>
          </div>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-teal-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            Sign in with Google
          </button>
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Summary Overview */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-950">
              Record Summary
            </h2>
          </div>

          <dl className="divide-y divide-slate-100 text-xs">
            <div className="py-3 first:pt-0 flex items-center justify-between gap-3">
              <dt className="text-slate-500">Account</dt>
              <dd className="font-medium text-slate-900 text-right truncate">
                {user ? user.email : 'Guest Preview Session'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500">Intake Status</dt>
              <dd
                className={`font-semibold inline-flex items-center gap-1 ${
                  isRecordComplete ? 'text-teal-700' : 'text-amber-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isRecordComplete ? 'Ready for Booking' : 'Incomplete'}</span>
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-3">
              <dt className="text-slate-500">Insurance</dt>
              <dd className="font-medium text-slate-900 text-right truncate">
                {insuranceProvider.trim() || 'Not specified'}
              </dd>
            </div>
            <div className="py-3 last:pb-0 flex items-center justify-between gap-3">
              <dt className="text-slate-500">Blood Group</dt>
              <dd className="font-mono tabular-nums font-medium text-slate-900 text-right">
                {bloodGroup.trim() || 'Not specified'}
              </dd>
            </div>
          </dl>

          <div className="pt-4 border-t border-slate-100 space-y-2.5 text-xs text-slate-600 leading-relaxed">
            <p className="flex items-start gap-2">
              <ShieldCheck
                className="w-4 h-4 text-teal-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Your profile details are shared only with the MedQueue
                specialists you choose to book.
              </span>
            </p>
            <p className="flex items-start gap-2">
              <Calendar
                className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Need to modify an upcoming visit? Visit My Appointments to
                reschedule or cancel.
              </span>
            </p>
          </div>
        </aside>

        {/* Right Patient Profile Record Form */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="pb-5 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-950">
              Patient Profile Record
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Fields marked required are needed to confirm clinic check-in and
              telehealth consultations.
            </p>
          </div>

          {loading ? (
            <div className="mt-6 space-y-4 animate-pulse">
              <div className="h-10 bg-slate-100 rounded-xl" />
              <div className="grid grid-cols-2 gap-4">
                <div className="h-10 bg-slate-100 rounded-xl" />
                <div className="h-10 bg-slate-100 rounded-xl" />
              </div>
              <div className="h-24 bg-slate-100 rounded-xl" />
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="mt-6 space-y-5">
              {profileError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 p-3 rounded-xl"
                >
                  {profileError}
                </p>
              )}
              {profileSavedMessage && (
                <p
                  role="status"
                  className="text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 p-3 rounded-xl"
                >
                  {profileSavedMessage}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-full-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Maya Lin"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email *
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="maya.lin@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label
                    htmlFor="profile-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Phone *
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0194"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-dob"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Date of Birth *
                  </label>
                  <input
                    id="profile-dob"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-gender"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Gender *
                  </label>
                  <select
                    id="profile-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  >
                    <option value="">Select</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="profile-blood"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Blood Group
                  </label>
                  <input
                    id="profile-blood"
                    type="text"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    placeholder="O+"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-insurance"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Insurance Provider
                  </label>
                  <input
                    id="profile-insurance"
                    type="text"
                    value={insuranceProvider}
                    onChange={(e) => setInsuranceProvider(e.target.value)}
                    placeholder="Aetna PPO"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-notes"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Medical Notes &amp; Allergies
                </label>
                <textarea
                  id="profile-notes"
                  rows={3}
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  placeholder="Known allergies, ongoing prescriptions, or relevant clinical history"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Changes apply immediately to all upcoming booking forms.
                </p>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-teal-700 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
                >
                  {profileSaving ? 'Saving Profile...' : 'Save Patient Details'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
