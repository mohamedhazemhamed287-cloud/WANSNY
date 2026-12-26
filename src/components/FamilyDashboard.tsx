import React, { useState } from 'react';
import { Users, ShieldCheck, Phone, Trash2, UserPlus, Lock } from 'lucide-react';
import type {
  ConversationRecord,
  ElderlyProfile,
  FamilyRelationship,
  IntegrationsStatusResponse,
} from '../types/wansny';

interface FamilyDashboardProps {
  profile: ElderlyProfile;
  conversations: ConversationRecord[];
  relationships: FamilyRelationship[];
  integrationsStatus: IntegrationsStatusResponse | null;
  isSignedIn: boolean;
  isVoiceConnected: boolean;
  onRequireSignIn: () => void;
  onAddRelationship: (input: Omit<FamilyRelationship, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRemoveRelationship: (relId: string) => Promise<void>;
  onGoToPrivacy: () => void;
}

export const FamilyDashboard: React.FC<FamilyDashboardProps> = ({
  profile,
  conversations,
  relationships,
  integrationsStatus,
  isSignedIn,
  isVoiceConnected,
  onRequireSignIn,
  onAddRelationship,
  onRemoveRelationship,
  onGoToPrivacy,
}) => {
  const [caregiverName, setCaregiverName] = useState('');
  const [caregiverEmail, setCaregiverEmail] = useState('');
  const [relationship, setRelationship] = useState('ابن / ابنة');
  const [canViewSummaries, setCanViewSummaries] = useState(true);
  const [canManageEmergency, setCanManageEmergency] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const permittedSummaries = conversations.filter((c) => c.sharedWithFamily);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caregiverName.trim() || !caregiverEmail.trim()) return;
    setSubmitting(true);
    try {
      await onAddRelationship({
        caregiverName: caregiverName.trim(),
        caregiverEmail: caregiverEmail.trim(),
        relationship,
        status: 'active',
        canViewSummaries,
        canManageEmergency,
      });
      setCaregiverName('');
      setCaregiverEmail('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl bg-white p-10 text-center shadow-sm ring-1 ring-[#263329]/8">
        <Lock className="mx-auto h-12 w-12 text-[#27613D]" />
        <h1 className="mt-4 font-['Cairo'] text-2xl font-bold text-[#263329]">لوحة العائلة محمية بصلاحيات</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5A6A5E]">
          لحماية خصوصية كبار السن، تتطلب إدارة روابط العائلة والملخصات المسموح بها تسجيل الدخول بحساب Google.
        </p>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="mt-6 inline-flex min-h-[52px] cursor-pointer items-center justify-center rounded-2xl bg-[#27613D] px-7 py-3 font-['Cairo'] text-base font-bold text-white hover:bg-[#1F4F31]"
        >
          تسجيل الدخول بحساب Google
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-['Cairo'] text-2xl font-bold text-[#263329] sm:text-3xl">
            لوحة العائلة ومقدمي الرعاية
          </h1>
          <p className="mt-1 text-sm text-[#5A6A5E]">
            متابعة هادئة ومحترمة لخصوصية {profile.preferredName || profile.fullName || 'كبير السن'}.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToPrivacy}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-2xl bg-white px-4 py-2 text-xs font-bold text-[#27613D] ring-1 ring-[#27613D]/25 hover:bg-[#27613D]/5"
        >
          <ShieldCheck className="h-4 w-4" />
          إدارة الموافقات والخصوصية
        </button>
      </div>

      {/* Overview Row */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#263329]/8">
          <div className="text-xs text-[#5A6A5E]">حالة المساعد الصوتي</div>
          <div className="mt-2 font-['Cairo'] text-xl font-bold text-[#263329]">
            {isVoiceConnected ? 'جلسة صوتية نشطة الآن' : 'لا توجد مكالمة نشطة حالياً'}
          </div>
          <div className="mt-1 text-xs text-[#5A6A5E]">
            {integrationsStatus?.integrations?.geminiLive?.configured
              ? 'المحرك الصوتي مهيأ على الخادم'
              : 'المحرك الصوتي غير مهيأ'}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#263329]/8">
          <div className="text-xs text-[#5A6A5E]">الملخصات المسموح بمشاركتها</div>
          <div className="mt-2 font-['Cairo'] text-2xl font-bold text-[#263329] tabular-nums">
            {permittedSummaries.length}
          </div>
          <div className="mt-1 text-xs text-[#5A6A5E]">
            {profile.privacyShareSummaries ? 'المشاركة مفعّلة بموافقة المستخدم' : 'المشاركة موقوفة حالياً'}
          </div>
        </div>

        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#263329]/8">
          <div className="flex items-center gap-1.5 text-xs text-[#5A6A5E]">
            <Phone className="h-3.5 w-3.5 text-[#27613D]" />
            جهة اتصال الطوارئ
          </div>
          <div className="mt-2 font-['Cairo'] text-lg font-bold text-[#263329]">
            {profile.emergencyContactName || 'لم يتم تحديد جهة اتصال'}
          </div>
          <div className="mt-0.5 font-['IBM_Plex_Mono'] text-xs text-[#5A6A5E] tabular-nums" dir="ltr">
            {profile.emergencyContactPhone || '—'}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Authorized Family Members */}
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 lg:col-span-6">
          <div className="flex items-center gap-2 border-b border-[#263329]/8 pb-4">
            <Users className="h-5 w-5 text-[#27613D]" />
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">أفراد الأسرة المصرّح لهم</h2>
          </div>

          {relationships.length === 0 ? (
            <p className="py-6 text-sm text-[#5A6A5E]">لم تتم إضافة أي فرد من العائلة بعد.</p>
          ) : (
            <ul className="divide-y divide-[#263329]/8">
              {relationships.map((rel) => (
                <li key={rel.id} className="flex items-center justify-between gap-3 py-4">
                  <div>
                    <div className="font-['Cairo'] text-base font-bold text-[#263329]">
                      {rel.caregiverName}
                    </div>
                    <div className="text-xs text-[#5A6A5E]">
                      {rel.relationship} · {rel.caregiverEmail}
                    </div>
                    <div className="mt-1 text-[11px] text-[#27613D]">
                      {rel.canViewSummaries ? 'عرض الملخصات العامة' : 'بدون عرض ملخصات'}
                      {rel.canManageEmergency ? ' · إدارة الطوارئ' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveRelationship(rel.id)}
                    aria-label="إزالة التصريح"
                    className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAdd} className="mt-5 space-y-3 border-t border-[#263329]/8 pt-5">
            <h3 className="font-['Cairo'] text-sm font-bold text-[#263329]">إضافة قريب مصرّح له</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={caregiverName}
                onChange={(e) => setCaregiverName(e.target.value)}
                placeholder="الاسم"
                className="min-h-[44px] rounded-xl bg-[#FFF8EF] px-3.5 text-sm ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
              />
              <input
                type="text"
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                placeholder="صلة القرابة"
                className="min-h-[44px] rounded-xl bg-[#FFF8EF] px-3.5 text-sm ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
              />
            </div>
            <input
              type="email"
              required
              value={caregiverEmail}
              onChange={(e) => setCaregiverEmail(e.target.value)}
              placeholder="البريد الإلكتروني"
              className="min-h-[44px] w-full rounded-xl bg-[#FFF8EF] px-3.5 text-sm ring-1 ring-[#263329]/12 focus:ring-[#F58220] focus:outline-none"
            />
            <div className="flex flex-wrap gap-4 text-xs text-[#263329]">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={canViewSummaries}
                  onChange={(e) => setCanViewSummaries(e.target.checked)}
                  className="accent-[#27613D]"
                />
                السماح برؤية الملخصات العامة
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={canManageEmergency}
                  onChange={(e) => setCanManageEmergency(e.target.checked)}
                  className="accent-[#27613D]"
                />
                جهة طوارئ رئيسية
              </label>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-xl bg-[#27613D] px-5 py-2.5 font-['Cairo'] text-sm font-bold text-white hover:bg-[#1F4F31] disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              إضافة فرد العائلة
            </button>
          </form>
        </section>

        {/* Permitted Conversation Summaries */}
        <section className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#263329]/8 lg:col-span-6">
          <div className="border-b border-[#263329]/8 pb-4">
            <h2 className="font-['Cairo'] text-lg font-bold text-[#263329]">الملخصات المسموح بعرضها للعائلة</h2>
            <p className="mt-1 text-xs text-[#5A6A5E]">
              تظهر هنا فقط المحادثات التي وافق المستخدم على مشاركة ملخصها العام.
            </p>
          </div>
          {permittedSummaries.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#5A6A5E]">
              لا توجد ملخصات مشتركة حالياً. يمكن تفعيل مشاركة الملخصات من إعدادات الخصوصية.
            </p>
          ) : (
            <ul className="divide-y divide-[#263329]/8">
              {permittedSummaries.slice(0, 6).map((c) => (
                <li key={c.id} className="py-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-['Cairo'] text-base font-bold text-[#263329]">{c.title}</h3>
                    <span className="text-xs text-[#5A6A5E] tabular-nums">
                      {new Date(c.startedAt).toLocaleDateString('ar-EG')}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#5A6A5E]">{c.summary}</p>
                  <div className="mt-1.5 text-xs text-[#27613D]">المزاج العام: {c.mood}</div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
