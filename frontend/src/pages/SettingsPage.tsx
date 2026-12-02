import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  User, Palette, Bell, Shield, Save,
  Eye, EyeOff, AlertCircle, Navigation,
} from 'lucide-react';
import api from '../api';
import { useAuth } from '../AuthContext';

type Tab = 'profile' | 'security';

const TIMEZONES = [
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin',
  'America/New_York', 'America/Chicago', 'America/Los_Angeles',
  'Australia/Sydney', 'Pacific/Auckland', 'UTC',
];

// ── Section wrapper ───────────────────────────────────────────────────────────
const Section = ({
  title, subtitle, children,
}: { title: string; subtitle?: string; children: React.ReactNode }) => (
  <div style={{ marginBottom: 32 }}>
    <div style={{ marginBottom: 20, paddingBottom: 14, borderBottom: '2px solid rgba(26,18,7,0.12)' }}>
      <h3 style={{
        fontFamily: "'Archivo Black', sans-serif",
        fontSize: 14, fontWeight: 900,
        textTransform: 'uppercase', letterSpacing: '0.04em',
        color: '#1a1207',
      }}>
        {title}
      </h3>
      {subtitle && (
        <p style={{ color: '#9a7a60', fontSize: 12, marginTop: 4, fontFamily: "'IBM Plex Mono', monospace" }}>
          {subtitle}
        </p>
      )}
    </div>
    {children}
  </div>
);

// ── Field wrapper ─────────────────────────────────────────────────────────────
const Field = ({
  label, children, half = false,
}: { label: string; children: React.ReactNode; half?: boolean }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: half ? '1 1 calc(50% - 8px)' : '1 1 100%', minWidth: 0 }}>
    <label style={{
      fontFamily: "'IBM Plex Mono', monospace",
      fontSize: 10, fontWeight: 700, color: '#5a3d25',
      letterSpacing: '0.12em', textTransform: 'uppercase',
    }}>
      {label}
    </label>
    {children}
  </div>
);

// ── Main component ────────────────────────────────────────────────────────────
const SettingsPage: React.FC = () => {
  const { user, login, token } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('profile');

  // Profile form state
  const [name,      setName]      = useState(user?.name      ?? '');
  const [email,     setEmail]     = useState(user?.email     ?? '');
  const [bio,       setBio]       = useState(user?.bio       ?? '');
  const [city,      setCity]      = useState(user?.city      ?? '');
  const [country,   setCountry]   = useState(user?.country   ?? '');
  const [timezone,  setTimezone]  = useState(user?.timezone  ?? 'Asia/Kolkata');
  const [latitude,  setLatitude]  = useState(user?.latitude  ? String(user.latitude)  : '');
  const [longitude, setLongitude] = useState(user?.longitude ? String(user.longitude) : '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError,  setProfileError]  = useState('');

  // Security form state
  const [currentPwd,  setCurrentPwd]  = useState('');
  const [newPwd,      setNewPwd]      = useState('');
  const [confirmPwd,  setConfirmPwd]  = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew,     setShowNew]     = useState(false);
  const [savingPwd,   setSavingPwd]   = useState(false);
  const [pwdError,    setPwdError]    = useState('');

  // Sync from auth context when user object changes
  useEffect(() => {
    if (user) {
      setName(user.name      ?? '');
      setEmail(user.email    ?? '');
      setBio(user.bio        ?? '');
      setCity(user.city      ?? '');
      setCountry(user.country ?? '');
      setTimezone(user.timezone ?? 'Asia/Kolkata');
      setLatitude(user.latitude  ? String(user.latitude)  : '');
      setLongitude(user.longitude ? String(user.longitude) : '');
    }
  }, [user]);

  // ── Detect GPS ──────────────────────────────────────────────────────────────
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        toast.success('Location detected!');
      },
      () => toast.error('Unable to detect location. Please allow access.'),
    );
  };

  // ── Save profile ────────────────────────────────────────────────────────────
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setSavingProfile(true);
    try {
      const payload: Record<string, any> = {
        name:     name.trim()  || undefined,
        email:    email.trim() || undefined,
        bio:      bio.trim()   || undefined,
        city:     city.trim()  || undefined,
        country:  country.trim() || undefined,
        timezone: timezone     || undefined,
        latitude:  latitude  ? parseFloat(latitude)  : undefined,
        longitude: longitude ? parseFloat(longitude) : undefined,
      };
      // Remove undefined keys
      Object.keys(payload).forEach(k => payload[k] === undefined && delete payload[k]);

      const { data: updatedUser } = await api.put('/auth/profile', payload);

      // Update the auth context so changes reflect in the sidebar instantly
      if (token) login(token, updatedUser);
      toast.success('Profile saved successfully!');
    } catch (err: any) {
      const msg = err.response?.data?.detail;
      setProfileError(typeof msg === 'string' ? msg : 'Failed to save profile');
    } finally {
      setSavingProfile(false);
    }
  };

  // ── Change password ─────────────────────────────────────────────────────────
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPwd !== confirmPwd) {
      setPwdError('New passwords do not match');
      return;
    }
    setSavingPwd(true);
    try {
      await api.put('/auth/password', {
        current_password: currentPwd,
        new_password:     newPwd,
      });
      toast.success('Password changed successfully!');
      setCurrentPwd(''); setNewPwd(''); setConfirmPwd('');
    } catch (err: any) {
      const msg = err.response?.data?.detail;
      setPwdError(typeof msg === 'string' ? msg : 'Failed to change password');
    } finally {
      setSavingPwd(false);
    }
  };

  // ── Avatar initials ─────────────────────────────────────────────────────────
  const initials = (user?.name ?? 'U')
    .split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  // ── Tab config ──────────────────────────────────────────────────────────────
  const TABS: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile',  label: 'Profile',  icon: <User size={15} strokeWidth={2.2} /> },
    { id: 'security', label: 'Security', icon: <Shield size={15} strokeWidth={2.2} /> },
  ];

  return (
    <div>
      {/* ── Page header ───────────────────────────────────────────────── */}
      <div className="page-header">
        <div>
          <div className="page-title">Settings</div>
          <div className="page-subtitle">Manage your account and preferences</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start' }}>

        {/* ── Left: Tab navigation ───────────────────────────────────── */}
        <div style={{
          width: 200, flexShrink: 0,
          background: '#ede8e2',
          border: '2px solid rgba(26,18,7,0.2)',
          padding: 8,
          boxShadow: '3px 3px 0px rgba(26,18,7,0.1)',
        }}>
          {TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                border: '2px solid transparent',
                borderRadius: 0,
                background: activeTab === tab.id ? '#b94b10' : 'transparent',
                color:      activeTab === tab.id ? '#fff'    : '#5a3d25',
                cursor: 'pointer',
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: 12, fontWeight: 600,
                letterSpacing: '0.06em', textTransform: 'uppercase',
                textAlign: 'left',
                transition: 'all 0.12s',
                marginBottom: 2,
              }}
              onMouseEnter={e => {
                if (activeTab !== tab.id) {
                  (e.currentTarget as HTMLButtonElement).style.background = '#e3ddd5';
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(26,18,7,0.2)';
                }
              }}
              onMouseLeave={e => {
                if (activeTab !== tab.id) {
                  (e.currentTarget as HTMLButtonElement).style.background = 'transparent';
                  (e.currentTarget as HTMLButtonElement).style.borderColor = 'transparent';
                }
              }}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}

          {/* Coming soon tabs */}
          {[
            { label: 'Appearance', icon: <Palette size={15} strokeWidth={2.2} /> },
            { label: 'Notifications', icon: <Bell size={15} strokeWidth={2.2} /> },
          ].map(t => (
            <button
              key={t.label}
              disabled
              style={{
                width: '100%',
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 12px',
                border: '2px solid transparent', borderRadius: 0,
                background: 'transparent',
                color: '#c4a882', cursor: 'not-allowed',
                fontFamily: "'IBM Plex Mono', monospace",
                fontSize: 12, fontWeight: 600,
                letterSpacing: '0.06em', textTransform: 'uppercase',
                textAlign: 'left', marginBottom: 2, opacity: 0.5,
              }}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* ── Right: Content area ────────────────────────────────────── */}
        <div style={{ flex: 1, minWidth: 0, maxWidth: 640 }}>

          {/* ── PROFILE TAB ─────────────────────────────────────────── */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile}>

              {/* Avatar block */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 20,
                padding: '20px 24px',
                background: '#ede8e2',
                border: '2px solid rgba(26,18,7,0.2)',
                marginBottom: 24,
                boxShadow: '3px 3px 0px rgba(26,18,7,0.1)',
              }}>
                <div style={{
                  width: 64, height: 64, flexShrink: 0,
                  background: '#b94b10', border: '3px solid #8f3509',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: "'Archivo Black', sans-serif",
                  fontSize: 22, fontWeight: 900, color: '#fff',
                }}>
                  {initials}
                </div>
                <div>
                  <div style={{
                    fontFamily: "'Archivo Black', sans-serif",
                    fontSize: 18, fontWeight: 900, color: '#1a1207',
                  }}>
                    {user?.name}
                  </div>
                  <div style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: 12, color: '#9a7a60', marginTop: 3,
                  }}>
                    {user?.email}
                  </div>
                  <div style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: 10, color: '#b94b10', marginTop: 4, letterSpacing: '0.08em',
                  }}>
                    Member since {new Date(user?.created_at ?? '').toLocaleDateString('en-IN', { year: 'numeric', month: 'long' })}
                  </div>
                </div>
              </div>

              {profileError && (
                <div className="alert alert-error" style={{ marginBottom: 20 }}>
                  <AlertCircle size={14} style={{ flexShrink: 0 }} /> {profileError}
                </div>
              )}

              {/* Profile Information */}
              <Section title="Profile Information" subtitle="Update your display name, email, and bio">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  <Field label="Full Name" half>
                    <input
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Your full name"
                    />
                  </Field>
                  <Field label="Email Address" half>
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="you@company.com"
                    />
                  </Field>
                  <Field label="Bio">
                    <textarea
                      value={bio}
                      onChange={e => setBio(e.target.value)}
                      placeholder="Tell your team a little about yourself…"
                      rows={3}
                      style={{ resize: 'vertical' }}
                    />
                  </Field>
                </div>
              </Section>

              {/* Location */}
              <Section title="Location" subtitle="Shown on team maps and used for timezone-aware scheduling">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
                  <Field label="City" half>
                    <input
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      placeholder="e.g. Patna, Delhi, Mumbai"
                    />
                  </Field>
                  <Field label="Country" half>
                    <input
                      value={country}
                      onChange={e => setCountry(e.target.value)}
                      placeholder="e.g. India"
                    />
                  </Field>
                  <Field label="Timezone">
                    <select value={timezone} onChange={e => setTimezone(e.target.value)}>
                      {TIMEZONES.map(tz => (
                        <option key={tz} value={tz}>{tz.replace('_', ' ')}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Latitude" half>
                    <input
                      type="number"
                      step="any"
                      value={latitude}
                      onChange={e => setLatitude(e.target.value)}
                      placeholder="e.g. 25.5941"
                    />
                  </Field>
                  <Field label="Longitude" half>
                    <input
                      type="number"
                      step="any"
                      value={longitude}
                      onChange={e => setLongitude(e.target.value)}
                      placeholder="e.g. 85.1376"
                    />
                  </Field>
                </div>

                {/* GPS Detect button */}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleDetectGPS}
                  style={{ marginTop: 12, gap: 8 }}
                >
                  <Navigation size={13} strokeWidth={2.5} />
                  Detect my location via GPS
                </button>
                <p style={{
                  fontFamily: "'IBM Plex Mono', monospace",
                  fontSize: 10, color: '#9a7a60', marginTop: 8,
                }}>
                  Click Detect to use your browser's GPS, or enter coordinates manually.
                  Find coordinates at{' '}
                  <a href="https://latlong.net" target="_blank" rel="noreferrer"
                    style={{ color: '#b94b10' }}>latlong.net</a>
                </p>
              </Section>

              {/* Save button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingProfile}
                  style={{ gap: 8, padding: '11px 22px' }}
                >
                  {savingProfile
                    ? <span className="spinner" style={{ borderTopColor: '#fff' }} />
                    : <Save size={14} />
                  }
                  Save Changes
                </button>
              </div>
            </form>
          )}

          {/* ── SECURITY TAB ────────────────────────────────────────── */}
          {activeTab === 'security' && (
            <form onSubmit={handleChangePassword}>
              <Section title="Change Password" subtitle="Use a strong password at least 6 characters long">
                {pwdError && (
                  <div className="alert alert-error" style={{ marginBottom: 20 }}>
                    <AlertCircle size={14} style={{ flexShrink: 0 }} /> {pwdError}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {/* Current password */}
                  <Field label="Current Password">
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showCurrent ? 'text' : 'password'}
                        value={currentPwd}
                        onChange={e => setCurrentPwd(e.target.value)}
                        placeholder="Enter current password"
                        required
                        style={{ paddingRight: 44 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrent(s => !s)}
                        style={{
                          position: 'absolute', right: 12, top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none', border: 'none',
                          color: '#9a7a60', cursor: 'pointer', display: 'flex',
                        }}
                      >
                        {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </Field>

                  {/* New password */}
                  <Field label="New Password">
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showNew ? 'text' : 'password'}
                        value={newPwd}
                        onChange={e => setNewPwd(e.target.value)}
                        placeholder="At least 6 characters"
                        required
                        minLength={6}
                        style={{ paddingRight: 44 }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew(s => !s)}
                        style={{
                          position: 'absolute', right: 12, top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none', border: 'none',
                          color: '#9a7a60', cursor: 'pointer', display: 'flex',
                        }}
                      >
                        {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </Field>

                  {/* Confirm password */}
                  <Field label="Confirm New Password">
                    <input
                      type="password"
                      value={confirmPwd}
                      onChange={e => setConfirmPwd(e.target.value)}
                      placeholder="Re-enter new password"
                      required
                      minLength={6}
                    />
                  </Field>
                </div>
              </Section>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={savingPwd}
                  style={{ gap: 8, padding: '11px 22px' }}
                >
                  {savingPwd
                    ? <span className="spinner" style={{ borderTopColor: '#fff' }} />
                    : <Shield size={14} />
                  }
                  Update Password
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
};

export default SettingsPage;