import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Home,
  Mic,
  History,
  Users,
  FlaskConical,
  AudioWaveform,
  SlidersHorizontal,
  LogIn,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AmbientBackground } from './components/AmbientBackground';
import { CinematicIntro } from './components/CinematicIntro';
import { DashboardHome } from './components/DashboardHome';
import { VoiceScreen } from './components/VoiceScreen';
import { HistoryView } from './components/HistoryView';
import { FamilyDashboard } from './components/FamilyDashboard';
import { VoiceStudioView } from './components/VoiceStudioView';
import { TestingCenterView } from './components/TestingCenterView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';
import { useVoiceCompanion } from './hooks/useVoiceCompanion';
import {
  auth,
  formatFirebaseAuthError,
  signInWithGooglePopup,
  signOutUser,
  testFirestoreConnection,
} from './lib/firebase';
import {
  addFamilyRelationship,
  createVoiceProfile,
  deleteConversation,
  listConsentRecords,
  listConversations,
  listFamilyRelationships,
  listVoiceProfiles,
  loadConversationMessages,
  loadElderlyProfile,
  removeFamilyRelationship,
  saveConversation,
  saveElderlyProfile,
  saveTestRun,
  syncUserDocument,
  upsertConsentRecord,
} from './lib/firestoreService';
import {
  OFFICIAL_LOGO_URL,
  type AppView,
  type ConsentRecord,
  type ConversationRecord,
  type ElderlyProfile,
  type FamilyRelationship,
  type IntegrationsStatusResponse,
  type TestCaseResult,
  type VoiceProfile,
} from './types/wansny';

const GUEST_PROFILE_KEY = 'wansny_guest_profile_v1';

const DEFAULT_PROFILE: ElderlyProfile = {
  ownerUid: '',
  fullName: '',
  preferredName: '',
  age: '',
  city: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  assistantPersonality: 'warm',
  voiceName: 'Zephyr',
  privacyShareSummaries: false,
  privacyAllowRawAudio: false,
};

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const [activeView, setActiveView] = useState<AppView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<ElderlyProfile>(() => {
    try {
      const cached = localStorage.getItem(GUEST_PROFILE_KEY);
      if (cached) return { ...DEFAULT_PROFILE, ...JSON.parse(cached) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PROFILE;
  });

  const [conversations, setConversations] = useState<ConversationRecord[]>([]);
  const [loadingConvs, setLoadingConvs] = useState(false);
  const [relationships, setRelationships] = useState<FamilyRelationship[]>([]);
  const [consents, setConsents] = useState<ConsentRecord[]>([]);
  const [voiceProfiles, setVoiceProfiles] = useState<VoiceProfile[]>([]);
  const [integrationsStatus, setIntegrationsStatus] = useState<IntegrationsStatusResponse | null>(null);

  const [isSavingConv, setIsSavingConv] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Core real-time voice companion hook (Gemini Live WebSocket + Barge-in + TTS fallback)
  const companion = useVoiceCompanion({
    userName: profile.preferredName || profile.fullName || '',
    personality: profile.assistantPersonality,
    voiceName: profile.voiceName,
  });

  // Fetch honest backend integration status on mount
  useEffect(() => {
    testFirestoreConnection();
    fetch('/api/integrations/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setIntegrationsStatus(data);
      })
      .catch(() => {});
  }, []);

  // Auth state listener & Firestore sync
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setConversations([]);
        setRelationships([]);
        setConsents([]);
        setVoiceProfiles([]);
        return;
      }

      try {
        await syncUserDocument(nextUser);
        setLoadingConvs(true);
        const [loadedProfile, loadedConvs, loadedRels, loadedConsents, loadedVoices] =
          await Promise.all([
            loadElderlyProfile(nextUser.uid),
            listConversations(nextUser.uid),
            listFamilyRelationships(nextUser.uid),
            listConsentRecords(nextUser.uid),
            listVoiceProfiles(nextUser.uid),
          ]);

        if (loadedProfile) {
          setProfile({ ...DEFAULT_PROFILE, ...loadedProfile });
        } else {
          setProfile((prev) => ({
            ...prev,
            ownerUid: nextUser.uid,
            fullName: prev.fullName || nextUser.displayName || '',
            preferredName: prev.preferredName || (nextUser.displayName || '').split(' ')[0] || '',
          }));
        }
        setConversations(loadedConvs);
        setRelationships(loadedRels);
        setConsents(loadedConsents);
        setVoiceProfiles(loadedVoices);
      } catch (err) {
        console.error('Failed to sync user data:', err);
      } finally {
        setLoadingConvs(false);
      }
    });
    return () => unsub();
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const handleNavigate = useCallback((view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleQuickPrompt = useCallback(
    async (promptText: string) => {
      setActiveView('voice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      await companion.sendTextTurn(promptText);
    },
    [companion]
  );

  const handleSaveConversation = useCallback(async () => {
    if (!user || companion.messages.length === 0) return;
    setIsSavingConv(true);
    setSavedNotice(null);
    try {
      let title = 'دردشة مع ونسني';
      let summary = 'محادثة ودية مع ونسني باللهجة المصرية.';
      let mood = 'محايد';

      try {
        const sumResp = await fetch('/api/companion/summarize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: companion.messages.map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        if (sumResp.ok) {
          const sumData = await sumResp.json();
          if (sumData.title) title = sumData.title;
          if (sumData.summary) summary = sumData.summary;
          if (sumData.mood) mood = sumData.mood;
        }
      } catch {
        // Proceed with minimal summary if summarizer is temporarily unavailable
      }

      const shareConsent = consents.find((c) => c.consentType === 'family_summary_sharing')?.granted;
      await saveConversation({
        ownerUid: user.uid,
        title,
        summary,
        mood,
        engine: companion.isConnected ? 'gemini-live' : 'gemini-interactions',
        sharedWithFamily: Boolean(shareConsent || profile.privacyShareSummaries),
        messages: companion.messages,
        startedAt: companion.messages[0]?.timestamp || Date.now(),
      });

      const refreshed = await listConversations(user.uid);
      setConversations(refreshed);
      setSavedNotice('تم حفظ ملخص المحادثة بأمان في سجلك.');
      window.setTimeout(() => setSavedNotice(null), 4000);
    } finally {
      setIsSavingConv(false);
    }
  }, [companion.isConnected, companion.messages, consents, profile.privacyShareSummaries, user]);

  const handleSaveProfile = useCallback(
    async (next: Omit<ElderlyProfile, 'ownerUid' | 'createdAt' | 'updatedAt'>) => {
      const merged: ElderlyProfile = { ...profile, ...next };
      setProfile(merged);
      try {
        localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      if (user) {
        await saveElderlyProfile(user.uid, next);
      }
    },
    [profile, user]
  );

  const handleToggleConsent = useCallback(
    async (consentType: ConsentRecord['consentType'], granted: boolean) => {
      if (!user) return;
      await upsertConsentRecord(user.uid, consentType, granted);
      const updated = await listConsentRecords(user.uid);
      setConsents(updated);
      if (consentType === 'family_summary_sharing') {
        await handleSaveProfile({ ...profile, privacyShareSummaries: granted });
      }
    },
    [handleSaveProfile, profile, user]
  );

  const handleAddFamily = useCallback(
    async (input: Omit<FamilyRelationship, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => {
      if (!user) return;
      await addFamilyRelationship(user.uid, input);
      setRelationships(await listFamilyRelationships(user.uid));
    },
    [user]
  );

  const handleRemoveFamily = useCallback(
    async (relId: string) => {
      if (!user) return;
      await removeFamilyRelationship(relId);
      setRelationships((prev) => prev.filter((r) => r.id !== relId));
    },
    [user]
  );

  const handleSaveVoiceProfile = useCallback(
    async (input: Omit<VoiceProfile, 'id' | 'ownerUid' | 'createdAt'>) => {
      if (!user) return;
      await createVoiceProfile(user.uid, input);
      setVoiceProfiles(await listVoiceProfiles(user.uid));
    },
    [user]
  );

  const handleSaveTestRun = useCallback(
    async (results: TestCaseResult[]) => {
      if (!user) return;
      await saveTestRun(user.uid, results);
    },
    [user]
  );

  const displayName = profile.preferredName || profile.fullName || user?.displayName?.split(' ')[0] || '';

  const NAV_LINKS: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'الرئيسية' },
    { id: 'voice', label: 'تحدث الآن' },
    { id: 'history', label: 'المحادثات' },
    { id: 'family', label: 'العائلة' },
    { id: 'testing', label: 'الاختبار' },
  ];

  const MOBILE_TABS: Array<{ id: AppView; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'voice', label: 'ونسني', icon: Mic },
    { id: 'history', label: 'السجل', icon: History },
    { id: 'family', label: 'العائلة', icon: Users },
    { id: 'testing', label: 'الاختبار', icon: FlaskConical },
  ];

  return (
    <div dir="rtl" className="relative min-h-screen overflow-x-hidden bg-[#FFF8EF] text-[#263329]">
      <AmbientBackground />

      {showIntro && <CinematicIntro onComplete={() => setShowIntro(false)} />}

      {/* Clean 3-Zone Top Header Bar */}
      <header className="sticky top-0 z-30 border-b border-[#263329]/8 bg-[#FFFDF9]/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:gap-8">
          {/* Zone 1: Brand Wordmark + Official Logo */}
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap"
          >
            <img
              src={OFFICIAL_LOGO_URL}
              alt="ونسني"
              referrerPolicy="no-referrer"
              className="wansny-logo-blend h-10 w-auto object-contain"
            />
            <span className="font-['Cairo'] text-lg font-extrabold text-[#263329] whitespace-nowrap shrink-0">
              ونسني
            </span>
          </button>

          {/* Zone 2: 5 concise single-line navigation links */}
          <nav className="hidden items-center gap-6 md:flex" aria-label="التنقل الرئيسي">
            {NAV_LINKS.map((link) => {
              const active = activeView === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => handleNavigate(link.id)}
                  className={`cursor-pointer border-b-2 py-1 font-['Cairo'] text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#F58220] text-[#E86A0A]'
                      : 'border-transparent text-[#5A6A5E] hover:text-[#263329]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex shrink-0 items-center gap-2">
            {!authReady ? (
              <div className="h-10 w-24 animate-pulse rounded-xl bg-[#263329]/6" />
            ) : user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#FFF4E6] px-4 py-2 font-['Cairo'] text-xs font-bold text-[#263329] transition-colors hover:bg-[#FFEAD1] whitespace-nowrap shrink-0"
              >
                <LogOut className="h-4 w-4 text-[#E86A0A]" />
                <span className="max-w-[96px] truncate">{displayName || 'خروج'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authBusy}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#F58220] px-4 py-2 font-['Cairo'] text-xs font-bold text-white transition-colors hover:bg-[#E86A0A] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <LogIn className="h-4 w-4" />
                تسجيل الدخول
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="المزيد من الأقسام"
              className="inline-flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-xl text-[#263329] hover:bg-[#FFF4E6] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Slide-down mobile secondary drawer */}
        {mobileMenuOpen && (
          <div className="border-t border-[#263329]/8 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              {[
                { id: 'studio' as AppView, label: 'استوديو الصوت (ElevenLabs)', icon: AudioWaveform },
                { id: 'settings' as AppView, label: 'الإعدادات والخصوصية', icon: SlidersHorizontal },
                { id: 'help' as AppView, label: 'المساعدة والدعم', icon: Home },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className="flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl px-3 text-right font-['Cairo'] text-sm font-bold text-[#263329] hover:bg-[#FFF4E6]"
                  >
                    <Icon className="h-4 w-4 text-[#F58220]" />
                    {item.label}
                  </button>
                );
              })}
              <div className="mt-1 border-t border-[#263329]/8 pt-1">
                <PWAInstallButton variant="menu" />
              </div>
            </div>
          </div>
        )}
      </header>

      {authError && (
        <div className="relative z-20 mx-auto mt-3 max-w-6xl px-4">
          <div className="flex items-center justify-between rounded-2xl bg-red-50 px-4 py-2.5 text-sm text-red-800 ring-1 ring-red-200">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError(null)} className="cursor-pointer font-bold">
              إغلاق
            </button>
          </div>
        </div>
      )}

      {/* Main Content Viewport */}
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-6 pb-28 sm:px-6 sm:pt-8 md:pb-14">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {activeView === 'home' && (
              <DashboardHome
                userName={displayName}
                onNavigate={handleNavigate}
                onQuickPrompt={handleQuickPrompt}
                recentConversations={conversations}
                integrationsStatus={integrationsStatus}
                onReplayIntro={() => setShowIntro(true)}
              />
            )}

            {activeView === 'voice' && (
              <VoiceScreen
                companion={companion}
                userName={displayName}
                isSignedIn={Boolean(user)}
                onRequireSignIn={handleSignIn}
                onSaveConversation={handleSaveConversation}
                isSaving={isSavingConv}
                savedNotice={savedNotice}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                conversations={conversations}
                isSignedIn={Boolean(user)}
                isLoading={loadingConvs}
                onRequireSignIn={handleSignIn}
                onLoadMessages={(convId) =>
                  user ? loadConversationMessages(convId, user.uid) : Promise.resolve([])
                }
                onDelete={async (convId) => {
                  await deleteConversation(convId);
                  setConversations((prev) => prev.filter((c) => c.id !== convId));
                }}
                onStartVoice={() => handleNavigate('voice')}
              />
            )}

            {activeView === 'family' && (
              <FamilyDashboard
                profile={profile}
                conversations={conversations}
                relationships={relationships}
                integrationsStatus={integrationsStatus}
                isSignedIn={Boolean(user)}
                isVoiceConnected={companion.isConnected}
                onRequireSignIn={handleSignIn}
                onAddRelationship={handleAddFamily}
                onRemoveRelationship={handleRemoveFamily}
                onGoToPrivacy={() => handleNavigate('settings')}
              />
            )}

            {activeView === 'studio' && (
              <VoiceStudioView
                integrationsStatus={integrationsStatus}
                voiceProfiles={voiceProfiles}
                isSignedIn={Boolean(user)}
                onRequireSignIn={handleSignIn}
                onSaveVoiceProfile={handleSaveVoiceProfile}
                onRecordConsent={(granted) =>
                  user
                    ? upsertConsentRecord(user.uid, 'voice_customization', granted)
                    : Promise.resolve(undefined)
                }
              />
            )}

            {activeView === 'testing' && (
              <TestingCenterView
                isSignedIn={Boolean(user)}
                onSaveRun={handleSaveTestRun}
              />
            )}

            {(activeView === 'settings' || activeView === 'help') && (
              <SettingsView
                mode={activeView}
                profile={profile}
                consents={consents}
                isSignedIn={Boolean(user)}
                onRequireSignIn={handleSignIn}
                onSaveProfile={handleSaveProfile}
                onToggleConsent={handleToggleConsent}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="relative z-10 hidden border-t border-[#263329]/8 py-6 text-center text-xs text-[#5A6A5E] md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6">
          <span>ونسني.. سلامة وراحة وحياة — مشروع علمي للمؤانسة الذكية لكبار السن</span>
          <div className="flex items-center gap-5">
            <PWAInstallButton variant="footer" />
            <button type="button" onClick={() => handleNavigate('studio')} className="cursor-pointer hover:text-[#263329]">
              استوديو الصوت
            </button>
            <button type="button" onClick={() => handleNavigate('settings')} className="cursor-pointer hover:text-[#263329]">
              الإعدادات والخصوصية
            </button>
            <button type="button" onClick={() => handleNavigate('help')} className="cursor-pointer hover:text-[#263329]">
              المساعدة
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Compact Bottom Tab Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-[#263329]/10 bg-white/95 backdrop-blur-md md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNavigate(tab.id)}
                className={`flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                  active ? 'text-[#E86A0A]' : 'text-[#5A6A5E]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineBanner />
    </div>
  );
}
