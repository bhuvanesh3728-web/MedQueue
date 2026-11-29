import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogIn, LogOut, Menu, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export type ActiveSection = 'specialists' | 'appointments' | 'support' | 'profile';

interface TopNavProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  onQuickBook: () => void;
  onOpenProfile: () => void;
  appointmentCount: number;
}

export function TopNav({
  activeSection,
  onSelectSection,
  onQuickBook,
  onOpenProfile,
  appointmentCount,
}: TopNavProps) {
  const { user, signInWithGoogle, signOutUser, loading } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileMenuOpen]);

  const handleNav = (section: ActiveSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
    setProfileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('specialists')}
          className="text-lg font-bold tracking-tight text-slate-950 font-display whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-md"
        >
          MedQueue
        </button>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => handleNav('specialists')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeSection === 'specialists'
                ? 'text-slate-950 border-teal-700'
                : 'border-transparent hover:text-slate-950 hover:border-slate-300'
            }`}
          >
            Specialists
          </button>
          <button
            type="button"
            onClick={onQuickBook}
            className="py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 border-transparent hover:text-slate-950 hover:border-slate-300"
          >
            Book Visit
          </button>
          <button
            type="button"
            onClick={() => handleNav('appointments')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeSection === 'appointments'
                ? 'text-slate-950 border-teal-700'
                : 'border-transparent hover:text-slate-950 hover:border-slate-300'
            }`}
          >
            My Appointments{appointmentCount > 0 ? ` (${appointmentCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => handleNav('support')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
              activeSection === 'support'
                ? 'text-slate-950 border-teal-700'
                : 'border-transparent hover:text-slate-950 hover:border-slate-300'
            }`}
          >
            Patient Support
          </button>
        </nav>

        {/* Zone 3: Single Profile Action (Houses Patient Profile + Sign in / Sign out) */}
        <div className="flex items-center gap-3 shrink-0">
          <div ref={profileMenuRef} className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label="Profile"
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                activeSection === 'profile'
                  ? 'bg-teal-700 text-white hover:bg-teal-800'
                  : 'text-slate-900 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <User
                className={`w-4 h-4 ${
                  activeSection === 'profile' ? 'text-white' : 'text-teal-700'
                }`}
                aria-hidden="true"
              />
              <span>Profile</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-150 ${
                  activeSection === 'profile' ? 'text-teal-100' : 'text-slate-500'
                } ${profileMenuOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {profileMenuOpen && (
              <div
                role="menu"
                aria-label="Profile options"
                className="absolute right-0 mt-2 w-64 rounded-xl bg-white border border-slate-200 shadow-lg py-2 z-50"
              >
                <div className="px-4 py-2.5 border-b border-slate-100">
                  <p className="text-sm font-semibold text-slate-950 truncate">
                    {user ? user.displayName || 'Patient Account' : 'Guest Session'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {user ? user.email : 'Manage intake details or sign in'}
                  </p>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onOpenProfile();
                  }}
                  className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-2.5 transition-colors ${
                    activeSection === 'profile'
                      ? 'bg-teal-50 text-teal-800 font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-950'
                  }`}
                >
                  <User className="w-4 h-4 text-teal-700" aria-hidden="true" />
                  <span>Patient Profile</span>
                </button>

                {user ? (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 transition-colors"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={loading}
                    onClick={() => {
                      setProfileMenuOpen(false);
                      void signInWithGoogle();
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-60 flex items-center gap-2.5 transition-colors"
                  >
                    <LogIn className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    <span>Sign in with Google</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <button
            type="button"
            onClick={() => handleNav('specialists')}
            className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              activeSection === 'specialists'
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Specialists
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onQuickBook();
            }}
            className="block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Book Visit
          </button>
          <button
            type="button"
            onClick={() => handleNav('appointments')}
            className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              activeSection === 'appointments'
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            My Appointments{appointmentCount > 0 ? ` (${appointmentCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => handleNav('support')}
            className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              activeSection === 'support'
                ? 'bg-teal-50 text-teal-800'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Patient Support
          </button>
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenProfile();
              }}
              className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 ${
                activeSection === 'profile'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-900 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>
                Profile{user ? ` (${user.displayName || user.email})` : ' · Patient Profile'}
              </span>
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOutUser();
                }}
                className="w-full py-2 px-4 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signInWithGoogle();
                }}
                className="w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
