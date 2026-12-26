import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  ConsentRecord,
  ConversationRecord,
  ElderlyProfile,
  FamilyRelationship,
  TestCaseResult,
  TranscriptMessage,
  VoiceProfile,
} from '../types/wansny';

function cleanId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).replace(/[^a-z0-9]/gi, '').slice(0, 8)}`;
}

// 1. User record (owner-scoped PII)
export async function syncUserDocument(user: { uid: string; email: string | null; displayName: string | null }) {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: (user.email || '').slice(0, 180),
        displayName: (user.displayName || 'مستخدم ونسني').slice(0, 100),
        role: 'elderly',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: (user.displayName || 'مستخدم ونسني').slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// 2. Elderly Profile
export async function loadElderlyProfile(uid: string): Promise<ElderlyProfile | null> {
  const path = `elderly_profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'elderly_profiles', uid));
    return snap.exists() ? (snap.data() as ElderlyProfile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveElderlyProfile(uid: string, profile: Omit<ElderlyProfile, 'ownerUid' | 'createdAt' | 'updatedAt'>) {
  const path = `elderly_profiles/${uid}`;
  try {
    const ref = doc(db, 'elderly_profiles', uid);
    const snap = await getDoc(ref);
    const payload = {
      fullName: profile.fullName.trim().slice(0, 100),
      preferredName: profile.preferredName.trim().slice(0, 60),
      age: profile.age.trim().slice(0, 10),
      city: profile.city.trim().slice(0, 80),
      emergencyContactName: profile.emergencyContactName.trim().slice(0, 100),
      emergencyContactPhone: profile.emergencyContactPhone.trim().slice(0, 30),
      assistantPersonality: profile.assistantPersonality,
      voiceName: profile.voiceName,
      privacyShareSummaries: Boolean(profile.privacyShareSummaries),
      privacyAllowRawAudio: Boolean(profile.privacyAllowRawAudio),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerUid: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// 3. Conversations & Messages subcollection
export async function saveConversation(params: {
  ownerUid: string;
  title: string;
  summary: string;
  mood: string;
  engine: 'gemini-live' | 'gemini-interactions';
  sharedWithFamily: boolean;
  messages: TranscriptMessage[];
  startedAt: number;
}): Promise<string> {
  const convId = cleanId('conv');
  const path = `conversations/${convId}`;
  try {
    const batch = writeBatch(db);
    const convRef = doc(db, 'conversations', convId);
    const boundedMessages = params.messages.slice(-40);

    batch.set(convRef, {
      ownerUid: params.ownerUid,
      title: params.title.trim().slice(0, 120) || 'دردشة مع ونسني',
      summary: params.summary.trim().slice(0, 800),
      mood: params.mood.trim().slice(0, 40) || 'محايد',
      engine: params.engine,
      messageCount: boundedMessages.length,
      status: 'ended',
      sharedWithFamily: Boolean(params.sharedWithFamily),
      startedAtMs: params.startedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const msg of boundedMessages) {
      const msgId = cleanId('msg');
      const msgRef = doc(db, 'conversations', convId, 'messages', msgId);
      batch.set(msgRef, {
        ownerUid: params.ownerUid,
        conversationId: convId,
        role: msg.role,
        text: msg.text.slice(0, 2000),
        interrupted: Boolean(msg.interrupted),
        source: msg.source,
        sentAtMs: msg.timestamp,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listConversations(uid: string): Promise<ConversationRecord[]> {
  const path = 'conversations';
  try {
    const q = query(
      collection(db, path),
      where('ownerUid', '==', uid),
      orderBy('startedAtMs', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerUid: data.ownerUid,
        title: data.title,
        summary: data.summary,
        mood: data.mood,
        engine: data.engine,
        messageCount: data.messageCount,
        status: data.status,
        sharedWithFamily: Boolean(data.sharedWithFamily),
        startedAt: data.startedAtMs || Date.now(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadConversationMessages(convId: string, uid: string): Promise<TranscriptMessage[]> {
  const path = `conversations/${convId}/messages`;
  try {
    const q = query(
      collection(db, 'conversations', convId, 'messages'),
      where('ownerUid', '==', uid),
      orderBy('sentAtMs', 'asc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        role: data.role,
        text: data.text,
        interrupted: Boolean(data.interrupted),
        source: data.source || 'voice',
        timestamp: data.sentAtMs || Date.now(),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function deleteConversation(convId: string) {
  const path = `conversations/${convId}`;
  try {
    await deleteDoc(doc(db, 'conversations', convId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 4. Family relationships
export async function listFamilyRelationships(uid: string): Promise<FamilyRelationship[]> {
  const path = 'family_relationships';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FamilyRelationship, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addFamilyRelationship(
  uid: string,
  input: Omit<FamilyRelationship, 'id' | 'ownerUid' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const relId = cleanId('fam');
  const path = `family_relationships/${relId}`;
  try {
    await setDoc(doc(db, 'family_relationships', relId), {
      ownerUid: uid,
      caregiverName: input.caregiverName.trim().slice(0, 100),
      caregiverEmail: input.caregiverEmail.trim().slice(0, 180),
      relationship: input.relationship.trim().slice(0, 40),
      status: input.status,
      canViewSummaries: Boolean(input.canViewSummaries),
      canManageEmergency: Boolean(input.canManageEmergency),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return relId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeFamilyRelationship(relId: string) {
  const path = `family_relationships/${relId}`;
  try {
    await deleteDoc(doc(db, 'family_relationships', relId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 5. Consent Records
export async function listConsentRecords(uid: string): Promise<ConsentRecord[]> {
  const path = 'consent_records';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConsentRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertConsentRecord(
  uid: string,
  consentType: ConsentRecord['consentType'],
  granted: boolean
): Promise<string> {
  const docId = `${uid}_${consentType}`;
  const path = `consent_records/${docId}`;
  try {
    const ref = doc(db, 'consent_records', docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerUid: uid,
        consentType,
        granted: Boolean(granted),
        consentTextVersion: 'v1.0-ar',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        granted: Boolean(granted),
        updatedAt: serverTimestamp(),
      });
    }
    return docId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// 6. Voice Profiles (metadata only, no raw audio blobs stored in Firestore)
export async function listVoiceProfiles(uid: string): Promise<VoiceProfile[]> {
  const path = 'voice_profiles';
  try {
    const q = query(collection(db, path), where('ownerUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VoiceProfile, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createVoiceProfile(
  uid: string,
  input: Omit<VoiceProfile, 'id' | 'ownerUid' | 'createdAt'>
): Promise<string> {
  const id = cleanId('vp');
  const path = `voice_profiles/${id}`;
  try {
    await setDoc(doc(db, 'voice_profiles', id), {
      ownerUid: uid,
      label: input.label.trim().slice(0, 80),
      provider: input.provider,
      externalVoiceId: input.externalVoiceId.trim().slice(0, 120),
      sampleDurationSec: Math.max(0, Math.min(600, Math.round(input.sampleDurationSec))),
      qualityScore: Math.max(0, Math.min(100, Math.round(input.qualityScore))),
      consentId: input.consentId.trim().slice(0, 128),
      status: input.status,
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// 7. Save ISEF Test Run
export async function saveTestRun(uid: string, results: TestCaseResult[]) {
  const runId = cleanId('test');
  const path = `test_runs/${runId}`;
  try {
    const passedCount = results.filter((r) => r.status === 'passed').length;
    await setDoc(doc(db, 'test_runs', runId), {
      ownerUid: uid,
      suiteName: 'ISEF Voice Companion Suite',
      passedCount,
      totalCount: results.length,
      summary: results
        .slice(0, 12)
        .map((r) => `${r.id}:${r.status}`)
        .join(','),
      createdAt: serverTimestamp(),
    });
    return runId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
