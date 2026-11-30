import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { DEFAULT_PREFERENCES } from '../constants';
import { auth, db, googleAuthProvider, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';

function formatTimestamp(ts) {
  if (ts && typeof ts.toDate === 'function') {
    return ts.toDate().toISOString();
  }
  return new Date().toISOString();
}

function makeDocId(prefix) {
  const rand = crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  return `${prefix}_${rand}`;
}

export function useFirestoreData() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES);
  const [documents, setDocuments] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [activities, setActivities] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (nextUser && nextUser.emailVerified) {
        const userRef = doc(db, 'users', nextUser.uid);
        try {
          const snap = await getDoc(userRef);
          if (!snap.exists()) {
            await setDoc(userRef, {
              uid: nextUser.uid,
              email: (nextUser.email || 'user@example.com').slice(0, 254),
              displayName: (nextUser.displayName || 'VoiceAccess User').slice(0, 120),
              ...DEFAULT_PREFERENCES,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            const welcomeNotifId = makeDocId('notif');
            await setDoc(doc(db, 'users', nextUser.uid, 'notifications', welcomeNotifId), {
              id: welcomeNotifId,
              userId: nextUser.uid,
              title: 'Welcome to VoiceAccess',
              body: 'Your account is ready. You can configure emergency contacts and accessibility preferences in Settings.',
              severity: 'info',
              read: false,
              createdAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${nextUser.uid}`);
        }
      } else {
        setDocuments([]);
        setContacts([]);
        setActivities([]);
        setNotifications([
          {
            id: 'guest_welcome',
            userId: 'guest',
            title: 'VoiceAccess Ready',
            body: 'You are in privacy-first guest mode. Sign in with Google to save documents and emergency contacts across sessions.',
            severity: 'info',
            read: false,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const uid = user.uid;

    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPreferences({
            preferredLanguage: data.preferredLanguage || 'en',
            voiceSpeed: typeof data.voiceSpeed === 'number' ? data.voiceSpeed : 1.0,
            voiceVolume: typeof data.voiceVolume === 'number' ? data.voiceVolume : 1.0,
            preferredVoice: data.preferredVoice || 'browser',
            highContrast: Boolean(data.highContrast),
            largeText: Boolean(data.largeText),
            reducedMotion: Boolean(data.reducedMotion),
            autoSpeak: data.autoSpeak !== undefined ? Boolean(data.autoSpeak) : true,
            consentSaveHistory: Boolean(data.consentSaveHistory),
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`),
    );

    const docsQuery = query(
      collection(db, 'users', uid, 'documents'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const unsubDocs = onSnapshot(
      docsQuery,
      (snap) => {
        setDocuments(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: v.id,
              userId: v.userId,
              title: v.title,
              sourceType: v.sourceType,
              language: v.language,
              extractedText: v.extractedText,
              summary: v.summary,
              createdAt: formatTimestamp(v.createdAt),
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/documents`),
    );

    const contactsQuery = query(
      collection(db, 'users', uid, 'contacts'),
      where('userId', '==', uid),
      orderBy('createdAt', 'asc'),
      limit(20),
    );
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snap) => {
        setContacts(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: v.id,
              userId: v.userId,
              name: v.name,
              phone: v.phone,
              relationship: v.relationship,
              isPrimary: Boolean(v.isPrimary),
              createdAt: formatTimestamp(v.createdAt),
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/contacts`),
    );

    const activitiesQuery = query(
      collection(db, 'users', uid, 'activities'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50),
    );
    const unsubActivities = onSnapshot(
      activitiesQuery,
      (snap) => {
        setActivities(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: v.id,
              userId: v.userId,
              category: v.category,
              summary: v.summary,
              language: v.language,
              createdAt: formatTimestamp(v.createdAt),
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/activities`),
    );

    const notifsQuery = query(
      collection(db, 'users', uid, 'notifications'),
      where('userId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const unsubNotifs = onSnapshot(
      notifsQuery,
      (snap) => {
        setNotifications(
          snap.docs.map((d) => {
            const v = d.data();
            return {
              id: v.id,
              userId: v.userId,
              title: v.title,
              body: v.body,
              severity: v.severity,
              read: Boolean(v.read),
              createdAt: formatTimestamp(v.createdAt),
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`),
    );

    return () => {
      unsubProfile();
      unsubDocs();
      unsubContacts();
      unsubActivities();
      unsubNotifs();
    };
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      setAuthError(msg);
      throw err;
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const updatePreferences = useCallback(
    async (patch) => {
      const next = {
        ...preferences,
        ...patch,
        voiceSpeed: Math.min(2.0, Math.max(0.5, patch.voiceSpeed ?? preferences.voiceSpeed)),
        voiceVolume: Math.min(1.0, Math.max(0.0, patch.voiceVolume ?? preferences.voiceVolume)),
      };
      setPreferences(next);

      if (user && user.emailVerified) {
        const userRef = doc(db, 'users', user.uid);
        try {
          await updateDoc(userRef, {
            ...patch,
            voiceSpeed: next.voiceSpeed,
            voiceVolume: next.voiceVolume,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
        }
      }
    },
    [preferences, user],
  );

  const saveDocument = useCallback(
    async (input) => {
      const id = makeDocId('doc');
      const title = input.title.trim().slice(0, 160) || 'Scanned Document';
      const extractedText = input.extractedText.trim().slice(0, 50000);
      const summary = input.summary.trim().slice(0, 4000);

      if (!extractedText) return null;

      if (!user || !user.emailVerified) {
        const localDoc = {
          id,
          userId: 'guest',
          title,
          sourceType: input.sourceType,
          language: input.language,
          extractedText,
          summary,
          createdAt: new Date().toISOString(),
        };
        setDocuments((prev) => [localDoc, ...prev]);
        return localDoc;
      }

      const path = `users/${user.uid}/documents/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'documents', id), {
          id,
          userId: user.uid,
          title,
          sourceType: input.sourceType,
          language: input.language,
          extractedText,
          summary,
          createdAt: serverTimestamp(),
        });
        return {
          id,
          userId: user.uid,
          title,
          sourceType: input.sourceType,
          language: input.language,
          extractedText,
          summary,
          createdAt: new Date().toISOString(),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user],
  );

  const deleteSavedDocument = useCallback(
    async (docId) => {
      if (!user || !user.emailVerified) {
        setDocuments((prev) => prev.filter((d) => d.id !== docId));
        return;
      }
      const path = `users/${user.uid}/documents/${docId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'documents', docId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user],
  );

  const addEmergencyContact = useCallback(
    async (input) => {
      const id = makeDocId('contact');
      const name = input.name.trim().slice(0, 120);
      const phone = input.phone.trim().slice(0, 30);
      const relationship = input.relationship.trim().slice(0, 80) || 'Trusted Contact';

      if (!name || !/^[+0-9()\-\s]{3,30}$/.test(phone)) {
        throw new Error('Please enter a valid contact name and phone number (digits, +, spaces, hyphens).');
      }

      if (!user || !user.emailVerified) {
        const localContact = {
          id,
          userId: 'guest',
          name,
          phone,
          relationship,
          isPrimary: input.isPrimary || contacts.length === 0,
          createdAt: new Date().toISOString(),
        };
        setContacts((prev) =>
          localContact.isPrimary
            ? [localContact, ...prev.map((c) => ({ ...c, isPrimary: false }))]
            : [...prev, localContact],
        );
        return;
      }

      const path = `users/${user.uid}/contacts/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'contacts', id), {
          id,
          userId: user.uid,
          name,
          phone,
          relationship,
          isPrimary: input.isPrimary || contacts.length === 0,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [contacts.length, user],
  );

  const deleteEmergencyContact = useCallback(
    async (contactId) => {
      if (!user || !user.emailVerified) {
        setContacts((prev) => prev.filter((c) => c.id !== contactId));
        return;
      }
      const path = `users/${user.uid}/contacts/${contactId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'contacts', contactId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user],
  );

  const logActivity = useCallback(
    async (category, summary, forceLog = false) => {
      if (!preferences.consentSaveHistory && !forceLog) {
        const localEntry = {
          id: makeDocId('act'),
          userId: user?.uid || 'guest',
          category,
          summary: summary.slice(0, 500),
          language: preferences.preferredLanguage,
          createdAt: new Date().toISOString(),
        };
        setActivities((prev) => [localEntry, ...prev].slice(0, 50));
        return;
      }

      const id = makeDocId('act');
      const cleanSummary = summary.trim().slice(0, 500);
      if (!cleanSummary) return;

      if (!user || !user.emailVerified) {
        setActivities((prev) =>
          [
            {
              id,
              userId: 'guest',
              category,
              summary: cleanSummary,
              language: preferences.preferredLanguage,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ].slice(0, 50),
        );
        return;
      }

      const path = `users/${user.uid}/activities/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'activities', id), {
          id,
          userId: user.uid,
          category,
          summary: cleanSummary,
          language: preferences.preferredLanguage,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [preferences.consentSaveHistory, preferences.preferredLanguage, user],
  );

  const addNotification = useCallback(
    async (input) => {
      const id = makeDocId('notif');
      const title = input.title.trim().slice(0, 160);
      const body = input.body.trim().slice(0, 1000);

      if (!user || !user.emailVerified) {
        setNotifications((prev) => [
          {
            id,
            userId: 'guest',
            title,
            body,
            severity: input.severity,
            read: false,
            createdAt: new Date().toISOString(),
          },
          ...prev,
        ]);
        return;
      }

      const path = `users/${user.uid}/notifications/${id}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'notifications', id), {
          id,
          userId: user.uid,
          title,
          body,
          severity: input.severity,
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user],
  );

  const markNotificationRead = useCallback(
    async (notifId) => {
      if (!user || !user.emailVerified) {
        setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
        return;
      }
      const path = `users/${user.uid}/notifications/${notifId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'notifications', notifId), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user],
  );

  const deleteAllUserData = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setDocuments([]);
      setContacts([]);
      setActivities([]);
      setNotifications([]);
      return;
    }

    const uid = user.uid;
    const subcollections = ['documents', 'contacts', 'activities', 'notifications'];
    try {
      const batch = writeBatch(db);
      for (const sub of subcollections) {
        const q = query(collection(db, 'users', uid, sub), where('userId', '==', uid));
        const snap = await getDocs(q);
        snap.docs.forEach((d) => batch.delete(d.ref));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }, [user]);

  return {
    user,
    authReady,
    authError,
    preferences,
    documents,
    contacts,
    activities,
    notifications,
    signInWithGoogle,
    signOutUser,
    updatePreferences,
    saveDocument,
    deleteSavedDocument,
    addEmergencyContact,
    deleteEmergencyContact,
    logActivity,
    addNotification,
    markNotificationRead,
    deleteAllUserData,
  };
}
