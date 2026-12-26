import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Lock,
  LogOut,
  MessageSquarePlus,
  MessageSquareText,
  MoreVertical,
  Palette,
  Plus,
  Search,
  Settings,
  Share2,
  Star,
  UserPlus,
  X,
} from 'lucide-react';
import {
  OperationType,
  auth,
  db,
  formatListTimestamp,
  handleFirestoreError,
  isSafePhotoURL,
  makeChatId,
  normalizePhoneKey,
} from './firebase';
import {
  WALLPAPER_CLASSES,
  loadPreferences,
  playMessageChime,
  savePreferences,
  showSystemNotification,
  type AppPreferences,
} from './preferences';
import type {
  ChatMessage,
  ChatRoom,
  Contact,
  ConversationItem,
  FilterTab,
  PhoneDirectoryEntry,
  PublicUser,
  StatusBgTheme,
  StatusMediaType,
  StatusPost,
  UserProfile,
} from './types';
import { Avatar } from './components/Avatar';
import { AuthScreen } from './components/AuthScreen';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { AddContactModal } from './components/AddContactModal';
import { ChatView } from './components/ChatView';
import { ContactInfoModal } from './components/ContactInfoModal';
import { SplashScreen } from './components/SplashScreen';
import { StatusBar, type StatusGroup } from './components/StatusBar';
import { AddStatusModal } from './components/AddStatusModal';
import { StatusViewerModal } from './components/StatusViewerModal';
import { PinLockScreen, getPinHash, savePinHash } from './components/PinLockScreen';

interface ToastNotification {
  id: number;
  chatId: string;
  senderName: string;
  text: string;
  photoURL: string;
}

export function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [chats, setChats] = useState<ChatRoom[]>([]);
  const [peerProfiles, setPeerProfiles] = useState<Record<string, PublicUser>>({});
  const [activeChatId, setActiveChatId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('chat');
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [preferences, setPreferences] = useState<AppPreferences>(() => loadPreferences());
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission === 'granted'
      : false
  );
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const [showAddContact, setShowAddContact] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showContactInfo, setShowContactInfo] = useState(false);
  const [showAddStatus, setShowAddStatus] = useState(false);
  const [viewerStatuses, setViewerStatuses] = useState<StatusPost[] | null>(null);
  const [myStatuses, setMyStatuses] = useState<StatusPost[]>([]);
  const [contactStatuses, setContactStatuses] = useState<StatusPost[]>([]);
  const [pinHash, setPinHash] = useState('');
  const [isLocked, setIsLocked] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const hiddenAtRef = useRef<number | null>(null);

  const topMenuRef = useRef<HTMLDivElement | null>(null);
  const initialChatsLoadedRef = useRef(false);
  const lastNotifiedRef = useRef<Record<string, string>>({});
  const activeChatIdRef = useRef<string | null>(activeChatId);
  const peerProfilesRef = useRef<Record<string, PublicUser>>({});
  const contactsRef = useRef<Contact[]>([]);
  const prefsRef = useRef<AppPreferences>(preferences);

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);
  useEffect(() => {
    peerProfilesRef.current = peerProfiles;
  }, [peerProfiles]);
  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);
  useEffect(() => {
    prefsRef.current = preferences;
  }, [preferences]);

  const handlePreferencesChange = (next: AppPreferences) => {
    setPreferences(next);
    savePreferences(next);
  };

  // Opening splash animation timer (1.1s)
  useEffect(() => {
    const t = setTimeout(() => setShowSplash(false), 1100);
    return () => clearTimeout(t);
  }, []);

  // Auto-lock after returning from background > 60s when PIN is enabled
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && pinHash) {
        if (hiddenAtRef.current && Date.now() - hiddenAtRef.current > 60000) {
          setIsLocked(true);
        }
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [pinHash]);

  // Register Service Worker for system notifications & notification tap routing
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // non-fatal
      });
      const onSwMessage = (event: MessageEvent) => {
        if (event.data && event.data.type === 'OPEN_CHAT' && event.data.chatId) {
          setActiveChatId(String(event.data.chatId));
        }
      };
      navigator.serviceWorker.addEventListener('message', onSwMessage);
      return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
    }
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (topMenuRef.current && !topMenuRef.current.contains(e.target as Node)) {
        setTopMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleEnableNotifications = async () => {
    if (!('Notification' in window)) {
      setToast({
        id: Date.now(),
        chatId: '',
        senderName: 'Notifications',
        text: 'In-app popups and sound alerts are active on this device.',
        photoURL: '',
      });
      setTimeout(() => setToast(null), 3200);
      return;
    }
    const perm = await Notification.requestPermission();
    const ok = perm === 'granted';
    setNotifEnabled(ok);
    if (ok) {
      if (prefsRef.current.soundEnabled) playMessageChime();
      await showSystemNotification(
        'Raabta Alerts Enabled',
        'You will see incoming messages right in your notifications!'
      );
    }
  };

  // Auth listener + gated Firestore listeners
  useEffect(() => {
    let unsubProfile: Unsubscribe | null = null;
    let unsubContacts: Unsubscribe | null = null;
    let unsubChats: Unsubscribe | null = null;
    let unsubMyStatuses: Unsubscribe | null = null;
    let unsubContactStatuses: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubProfile?.();
      unsubContacts?.();
      unsubChats?.();
      unsubMyStatuses?.();
      unsubContactStatuses?.();
      unsubProfile = null;
      unsubContacts = null;
      unsubChats = null;
      unsubMyStatuses = null;
      unsubContactStatuses = null;
      initialChatsLoadedRef.current = false;
      lastNotifiedRef.current = {};

      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        setProfile(null);
        setProfileLoading(false);
        setContacts([]);
        setChats([]);
        setMyStatuses([]);
        setContactStatuses([]);
        setViewerStatuses(null);
        setPeerProfiles({});
        setActiveChatId(null);
        setMessages([]);
        setPinHash('');
        setIsLocked(false);
        return;
      }

      const savedHash = getPinHash(user.uid);
      setPinHash(savedHash);
      setIsLocked(Boolean(savedHash));
      setProfileLoading(true);

      unsubMyStatuses = onSnapshot(
        query(collection(db, 'statuses'), where('ownerId', '==', user.uid)),
        (snap) => {
          const now = Date.now();
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<StatusPost, 'id'>) }))
            .filter((s) => (s.expiresAt?.toMillis?.() ?? 0) > now)
            .sort(
              (a, b) =>
                (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0)
            );
          setMyStatuses(list);
        },
        () => {}
      );

      const startContactStatusListener = async () => {
        let baseMs = Date.now() + 60000;
        try {
          const resp = await fetch('/api/time', { cache: 'no-store' });
          if (resp.ok) {
            const payload = (await resp.json()) as { nowMs?: number };
            if (typeof payload.nowMs === 'number' && payload.nowMs > 0) {
              baseMs = payload.nowMs + 15000;
            }
          }
        } catch {
          // fallback to local time + 60s safety margin
        }

        if (auth.currentUser?.uid !== user.uid) return;
        unsubContactStatuses?.();
        unsubContactStatuses = onSnapshot(
          query(
            collection(db, 'statuses'),
            where('viewerIds', 'array-contains', user.uid),
            where('expiresAt', '>', Timestamp.fromMillis(baseMs))
          ),
          (snap) => {
            const now = Date.now();
            const list = snap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<StatusPost, 'id'>) }))
              .filter((s) => (s.expiresAt?.toMillis?.() ?? 0) > now - 300000)
              .sort(
                (a, b) =>
                  (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0)
              );
            setContactStatuses(list);
          },
          (err) => {
            console.error('Status listener error:', err);
            setErrorBanner('Could not load contact statuses. Please refresh.');
          }
        );
      };

      void startContactStatusListener();

      unsubProfile = onSnapshot(
        doc(db, 'users', user.uid),
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data() as UserProfile);
          } else {
            setProfile(null);
          }
          setProfileLoading(false);
        },
        (err) => {
          setProfileLoading(false);
          setErrorBanner('Unable to load your profile. Please reload the page.');
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }
      );

      unsubContacts = onSnapshot(
        query(collection(db, 'contacts'), where('ownerId', '==', user.uid)),
        (snap) => {
          const next: Contact[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Contact, 'id'>),
          }));
          setContacts(next);
        },
        (err) => {
          setErrorBanner('Unable to load contacts.');
          handleFirestoreError(err, OperationType.LIST, 'contacts');
        }
      );

      unsubChats = onSnapshot(
        query(collection(db, 'chats'), where('memberIds', 'array-contains', user.uid)),
        (snap) => {
          const next: ChatRoom[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatRoom, 'id'>),
          }));

          // Trigger real-time notifications only for NEW incoming messages after initial load
          if (!initialChatsLoadedRef.current) {
            for (const ch of next) {
              if (ch.lastMessageId) lastNotifiedRef.current[ch.chatId] = ch.lastMessageId;
            }
            initialChatsLoadedRef.current = true;
          } else {
            for (const ch of next) {
              if (!ch.lastMessageId || !ch.lastMessageText) continue;
              const prevId = lastNotifiedRef.current[ch.chatId];
              if (prevId === ch.lastMessageId) continue;
              lastNotifiedRef.current[ch.chatId] = ch.lastMessageId;

              if (ch.lastMessageSenderId !== user.uid) {
                const isViewingThisChat =
                  activeChatIdRef.current === ch.chatId &&
                  document.visibilityState === 'visible';
                if (!isViewingThisChat) {
                  const senderUid = ch.lastMessageSenderId;
                  const contact = contactsRef.current.find((c) => c.chatId === ch.chatId);
                  const pub = peerProfilesRef.current[senderUid];
                  const senderName = pub?.displayName || contact?.peerName || 'New message';
                  const photoURL = pub?.photoURL || contact?.peerPhotoURL || '';
                  const preview = prefsRef.current.showPreview
                    ? ch.lastMessageText
                    : 'Sent you a private message';

                  if (prefsRef.current.soundEnabled) playMessageChime();

                  setToast({
                    id: Date.now(),
                    chatId: ch.chatId,
                    senderName,
                    text: preview,
                    photoURL,
                  });
                  setTimeout(() => {
                    setToast((curr) => (curr && curr.chatId === ch.chatId ? null : curr));
                  }, 4200);

                  void showSystemNotification(senderName, preview, ch.chatId);
                }
              }
            }
          }

          setChats(next);
        },
        (err) => {
          setErrorBanner('Unable to load chats.');
          handleFirestoreError(err, OperationType.LIST, 'chats');
        }
      );
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
      unsubContacts?.();
      unsubChats?.();
      unsubMyStatuses?.();
      unsubContactStatuses?.();
    };
  }, []);

  // Track unique peer UIDs from both contacts and chats to fetch live public names, bios & avatars
  const peerUidsKey = useMemo(() => {
    if (!authUser) return '';
    const set = new Set<string>();
    for (const c of contacts) {
      if (c.peerUid && c.peerUid !== authUser.uid) set.add(c.peerUid);
    }
    for (const ch of chats) {
      for (const id of ch.memberIds) {
        if (id && id !== authUser.uid) set.add(id);
      }
    }
    return Array.from(set).sort().join(',');
  }, [contacts, chats, authUser]);

  useEffect(() => {
    if (!authUser || !peerUidsKey) return;
    const uids = peerUidsKey.split(',').filter(Boolean);
    const unsubs: Unsubscribe[] = [];

    for (const peerUid of uids) {
      const unsub = onSnapshot(
        doc(db, 'users_public', peerUid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as PublicUser;
            setPeerProfiles((prev) => ({ ...prev, [peerUid]: data }));
          }
        },
        () => {
          // Non-fatal fallback
        }
      );
      unsubs.push(unsub);
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [peerUidsKey, authUser]);

  // Listen to messages for active chat
  useEffect(() => {
    if (!authUser || !activeChatId) {
      setMessages([]);
      return;
    }

    const activeChatExists = chats.some((c) => c.chatId === activeChatId);
    if (!activeChatExists) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, 'chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: ChatMessage[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        }));
        setMessages(next);
      },
      (err) => {
        setErrorBanner('Unable to load messages.');
        handleFirestoreError(err, OperationType.LIST, `chats/${activeChatId}/messages`);
      }
    );

    return () => unsub();
  }, [authUser, activeChatId, chats]);

  const conversations = useMemo<ConversationItem[]>(() => {
    if (!authUser) return [];
    const map = new Map<string, ConversationItem>();

    for (const c of contacts) {
      const pub = peerProfiles[c.peerUid];
      map.set(c.chatId, {
        chatId: c.chatId,
        peerUid: c.peerUid,
        displayName: pub?.displayName || c.peerName || c.peerPhone,
        phone: c.peerPhone,
        bio: pub?.bio ?? c.peerBio ?? '',
        photoURL: pub?.photoURL || c.peerPhotoURL || '',
        favorite: c.favorite,
        hasUnread: false,
        lastMessageText: '',
        lastMessageSenderId: '',
        lastMessageAtMs: c.updatedAt?.toMillis?.() ?? 0,
        contact: c,
        chat: null,
      });
    }

    for (const ch of chats) {
      const peerUid = ch.memberIds.find((id) => id !== authUser.uid) || '';
      const pub = peerProfiles[peerUid];
      const existing = map.get(ch.chatId);
      const lastMsgMs = ch.lastMessageAt?.toMillis?.() ?? 0;
      const lastReadMs = existing?.contact?.lastReadAt?.toMillis?.() ?? 0;
      const hasUnread =
        Boolean(ch.lastMessageText) &&
        ch.lastMessageSenderId !== authUser.uid &&
        lastMsgMs > lastReadMs &&
        activeChatId !== ch.chatId;

      if (existing) {
        map.set(ch.chatId, {
          ...existing,
          displayName: pub?.displayName || existing.displayName,
          bio: pub?.bio ?? existing.bio,
          photoURL: pub?.photoURL || existing.photoURL,
          chat: ch,
          hasUnread,
          lastMessageText: ch.lastMessageText,
          lastMessageSenderId: ch.lastMessageSenderId,
          lastMessageAtMs: Math.max(lastMsgMs, existing.lastMessageAtMs),
        });
      } else {
        map.set(ch.chatId, {
          chatId: ch.chatId,
          peerUid,
          displayName: pub?.displayName || 'Raabta User',
          phone: '',
          bio: pub?.bio || '',
          photoURL: pub?.photoURL || '',
          favorite: false,
          hasUnread,
          lastMessageText: ch.lastMessageText,
          lastMessageSenderId: ch.lastMessageSenderId,
          lastMessageAtMs: lastMsgMs,
          contact: null,
          chat: ch,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
  }, [authUser, contacts, chats, peerProfiles, activeChatId]);

  const unreadCount = useMemo(
    () => conversations.filter((c) => c.hasUnread).length,
    [conversations]
  );

  const favoriteCount = useMemo(
    () => conversations.filter((c) => c.favorite).length,
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((item) => {
      if (filterTab === 'unread' && !item.hasUnread) return false;
      if (filterTab === 'favorites' && !item.favorite) return false;
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        item.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [conversations, filterTab, searchQuery]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.chatId === activeChatId) || null,
    [conversations, activeChatId]
  );

  const markChatRead = async (item: ConversationItem) => {
    if (!authUser || !item.contact) return;
    try {
      await updateDoc(doc(db, 'contacts', item.contact.id), {
        lastReadAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contacts/${item.contact.id}`);
    }
  };

  const handleSelectConversation = (item: ConversationItem) => {
    setActiveChatId(item.chatId);
    if (item.hasUnread && item.contact) {
      void markChatRead(item);
    }
  };

  const handleSaveProfile = async (data: {
    phone: string;
    displayName: string;
    bio: string;
    photoURL: string;
  }) => {
    if (!authUser) return;
    const phoneKey = normalizePhoneKey(data.phone);
    const oldPhoneKey = profile?.phoneKey || '';
    const photoURL = isSafePhotoURL(data.photoURL);

    const phoneRef = doc(db, 'phoneDirectory', phoneKey);
    try {
      const existingPhoneSnap = await getDoc(phoneRef);
      if (existingPhoneSnap.exists()) {
        const entry = existingPhoneSnap.data() as PhoneDirectoryEntry;
        if (entry.uid !== authUser.uid) {
          throw new Error('This phone number is already registered by another account.');
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes('already registered')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.GET, `phoneDirectory/${phoneKey}`);
    }

    const userRef = doc(db, 'users', authUser.uid);
    const pubRef = doc(db, 'users_public', authUser.uid);
    const batch = writeBatch(db);

    if (profile) {
      batch.update(userRef, {
        displayName: data.displayName,
        bio: data.bio,
        phone: data.phone,
        phoneKey,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(userRef, {
        uid: authUser.uid,
        displayName: data.displayName,
        bio: data.bio,
        phone: data.phone,
        phoneKey,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(pubRef, {
      uid: authUser.uid,
      displayName: data.displayName,
      bio: data.bio,
      photoURL,
      updatedAt: serverTimestamp(),
    });

    batch.set(phoneRef, {
      phoneKey,
      phone: data.phone,
      uid: authUser.uid,
      displayName: data.displayName,
      bio: data.bio,
      photoURL,
      updatedAt: serverTimestamp(),
    });

    if (oldPhoneKey && oldPhoneKey !== phoneKey) {
      batch.delete(doc(db, 'phoneDirectory', oldPhoneKey));
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}`);
    }
  };

  const handleAddContact = async (phoneInput: string) => {
    if (!authUser || !profile) return;
    const phoneKey = normalizePhoneKey(phoneInput);

    if (phoneKey === profile.phoneKey) {
      throw new Error('That is your own phone number. Enter a different number.');
    }

    let entry: PhoneDirectoryEntry | null = null;
    try {
      const snap = await getDoc(doc(db, 'phoneDirectory', phoneKey));
      if (snap.exists()) {
        entry = snap.data() as PhoneDirectoryEntry;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `phoneDirectory/${phoneKey}`);
    }

    if (!entry) {
      throw new Error(
        'No Raabta account found with this number yet. Ask them to sign in and register this number first.'
      );
    }

    if (entry.uid === authUser.uid) {
      throw new Error('That is your own phone number.');
    }

    const chatId = makeChatId(authUser.uid, entry.uid);
    const contactId = `${authUser.uid}_${entry.uid}`;
    const safePeerPhoto = isSafePhotoURL(entry.photoURL);

    try {
      const contactRef = doc(db, 'contacts', contactId);
      const existing = await getDoc(contactRef);
      if (existing.exists()) {
        await updateDoc(contactRef, {
          peerName: entry.displayName,
          peerBio: entry.bio,
          peerPhotoURL: safePeerPhoto,
          peerPhone: entry.phone,
          peerPhoneKey: entry.phoneKey,
          lastReadAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(contactRef, {
          ownerId: authUser.uid,
          peerUid: entry.uid,
          peerPhone: entry.phone,
          peerPhoneKey: entry.phoneKey,
          peerName: entry.displayName,
          peerBio: entry.bio,
          peerPhotoURL: safePeerPhoto,
          favorite: false,
          chatId,
          lastReadAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `contacts/${contactId}`);
    }

    try {
      const chatRef = doc(db, 'chats', chatId);
      const chatSnap = await getDoc(chatRef);
      if (!chatSnap.exists()) {
        const sortedMembers = [authUser.uid, entry.uid].sort();
        await setDoc(chatRef, {
          chatId,
          memberIds: sortedMembers,
          lastMessageId: '',
          lastMessageText: '',
          lastMessageSenderId: authUser.uid,
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `chats/${chatId}`);
    }

    // Immediately share owner's currently active statuses with the newly added contact
    const statusUpdates = myStatuses
      .filter((st) => !st.viewerIds.includes(entry!.uid) && st.viewerIds.length < 100)
      .map((st) =>
        updateDoc(doc(db, 'statuses', st.id), {
          viewerIds: arrayUnion(entry!.uid),
        })
      );
    if (statusUpdates.length > 0) {
      await Promise.allSettled(statusUpdates);
    }

    setActiveChatId(chatId);
  };

  const handleSendMessage = async (text: string) => {
    if (!authUser || !activeConversation) return;
    const chatId = activeConversation.chatId;
    const chatRef = doc(db, 'chats', chatId);

    if (!activeConversation.chat) {
      const sortedMembers = [authUser.uid, activeConversation.peerUid].sort();
      try {
        const existingChat = await getDoc(chatRef);
        if (!existingChat.exists()) {
          await setDoc(chatRef, {
            chatId,
            memberIds: sortedMembers,
            lastMessageId: '',
            lastMessageText: '',
            lastMessageSenderId: authUser.uid,
            lastMessageAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        setErrorBanner('Could not create conversation.');
        handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}`);
      }
    }

    const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
    const batch = writeBatch(db);
    batch.set(msgRef, {
      senderId: authUser.uid,
      text,
      createdAt: serverTimestamp(),
    });
    batch.update(chatRef, {
      lastMessageId: msgRef.id,
      lastMessageText: text.slice(0, 2000),
      lastMessageSenderId: authUser.uid,
      lastMessageAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (err) {
      setErrorBanner('Could not send message. Please try again.');
      handleFirestoreError(err, OperationType.CREATE, `chats/${chatId}/messages`);
    }

    if (activeConversation.contact) {
      void markChatRead(activeConversation);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeConversation) return;
    try {
      await deleteDoc(doc(db, 'chats', activeConversation.chatId, 'messages', messageId));
    } catch (err) {
      setErrorBanner('Could not delete message.');
      handleFirestoreError(
        err,
        OperationType.DELETE,
        `chats/${activeConversation.chatId}/messages/${messageId}`
      );
    }
  };

  const handleToggleFavorite = async (item: ConversationItem) => {
    if (!item.contact) return;
    try {
      await updateDoc(doc(db, 'contacts', item.contact.id), {
        favorite: !item.contact.favorite,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      setErrorBanner('Could not update favorite status.');
      handleFirestoreError(err, OperationType.UPDATE, `contacts/${item.contact.id}`);
    }
  };

  const handleDeleteContact = async (item: ConversationItem) => {
    if (!item.contact) return;
    try {
      await deleteDoc(doc(db, 'contacts', item.contact.id));
      for (const st of myStatuses) {
        if (st.viewerIds.includes(item.peerUid)) {
          try {
            await updateDoc(doc(db, 'statuses', st.id), {
              viewerIds: arrayRemove(item.peerUid),
            });
          } catch (revErr) {
            console.error('Status revoke error:', revErr);
          }
        }
      }
      if (!item.chat && activeChatId === item.chatId) {
        setActiveChatId(null);
      }
    } catch (err) {
      setErrorBanner('Could not remove contact.');
      handleFirestoreError(err, OperationType.DELETE, `contacts/${item.contact.id}`);
    }
  };

  // Auto-share any already-posted active statuses with all active contacts & chat peers
  useEffect(() => {
    if (!authUser || myStatuses.length === 0) return;
    const friendUids = new Set<string>();
    for (const c of contacts) {
      if (c.peerUid && c.peerUid !== authUser.uid) friendUids.add(c.peerUid);
    }
    for (const ch of chats) {
      for (const m of ch.memberIds) {
        if (m && m !== authUser.uid) friendUids.add(m);
      }
    }
    if (friendUids.size === 0) return;

    for (const st of myStatuses) {
      const missing = Array.from(friendUids).filter((uid) => !st.viewerIds.includes(uid));
      if (missing.length === 0) continue;
      const room = Math.max(0, 100 - st.viewerIds.length);
      const toAdd = missing.slice(0, room);
      if (toAdd.length === 0) continue;
      void updateDoc(doc(db, 'statuses', st.id), {
        viewerIds: arrayUnion(...toAdd),
      }).catch((err) => {
        console.error('Auto-share status error:', err);
      });
    }
  }, [authUser, myStatuses, contacts, chats]);

  const contactStatusGroups = useMemo<StatusGroup[]>(() => {
    const allowedOwners = new Set<string>();
    for (const c of contacts) {
      if (c.peerUid && c.peerUid !== authUser?.uid) allowedOwners.add(c.peerUid);
    }
    for (const ch of chats) {
      for (const m of ch.memberIds) {
        if (m && m !== authUser?.uid) allowedOwners.add(m);
      }
    }

    const map = new Map<string, StatusGroup>();
    for (const st of contactStatuses) {
      if (st.ownerId === authUser?.uid) continue;
      if (!allowedOwners.has(st.ownerId)) continue;
      const pub = peerProfiles[st.ownerId];
      const existing = map.get(st.ownerId);
      if (existing) {
        existing.items.push(st);
      } else {
        map.set(st.ownerId, {
          ownerId: st.ownerId,
          ownerName: pub?.displayName || st.ownerName,
          ownerPhotoURL: pub?.photoURL || st.ownerPhotoURL,
          items: [st],
          hasUnread: true,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aLast = a.items[a.items.length - 1]?.createdAt?.toMillis?.() ?? 0;
      const bLast = b.items[b.items.length - 1]?.createdAt?.toMillis?.() ?? 0;
      return bLast - aLast;
    });
  }, [contactStatuses, contacts, chats, authUser, peerProfiles]);

  const handlePostStatus = async (data: {
    mediaType: StatusMediaType;
    mediaData: string;
    caption: string;
    bgTheme: StatusBgTheme;
  }) => {
    if (!authUser || !profile) return;
    const viewerSet = new Set<string>();
    for (const c of contacts) {
      if (c.peerUid && c.peerUid !== authUser.uid) viewerSet.add(c.peerUid);
    }
    for (const ch of chats) {
      for (const m of ch.memberIds) {
        if (m && m !== authUser.uid) viewerSet.add(m);
      }
    }
    const viewerIds = Array.from(viewerSet).slice(0, 100);

    // Always compute expiresAt from server UTC time so wrong phone clocks never fail Firestore rules
    let nowMs = Date.now();
    try {
      const resp = await fetch('/api/time', { cache: 'no-store' });
      if (resp.ok) {
        const payload = (await resp.json()) as { nowMs?: number };
        if (typeof payload.nowMs === 'number' && payload.nowMs > 0) {
          nowMs = payload.nowMs;
        }
      }
    } catch {
      // fall back to local clock
    }
    const expiresAt = Timestamp.fromMillis(nowMs + 24 * 60 * 60 * 1000);

    try {
      await addDoc(collection(db, 'statuses'), {
        ownerId: authUser.uid,
        ownerName: profile.displayName,
        ownerPhotoURL: profile.photoURL || '',
        mediaType: data.mediaType,
        mediaData: data.mediaData,
        caption: data.caption,
        bgTheme: data.bgTheme,
        viewerIds,
        createdAt: serverTimestamp(),
        expiresAt,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'statuses');
    }
  };

  const handleDeleteStatus = async (statusId: string) => {
    try {
      await deleteDoc(doc(db, 'statuses', statusId));
    } catch (err) {
      setErrorBanner('Could not delete status.');
      handleFirestoreError(err, OperationType.DELETE, `statuses/${statusId}`);
    }
  };

  const handleShareApp = async () => {
    const shareUrl = `${window.location.origin}/`;
    const shareText = `Download Raabta for Android (.APK) & iPhone (.IPA): ${shareUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Raabta', text: shareText, url: shareUrl });
        return;
      } catch {
        // user canceled share sheet
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSignOut = async () => {
    setShowSettings(false);
    setTopMenuOpen(false);
    await signOut(auth);
  };

  if (showSplash || !authReady || (authUser && profileLoading)) {
    return <SplashScreen />;
  }

  if (!authUser) {
    return (
      <>
        {errorBanner && (
          <div
            role="alert"
            className="fixed left-1/2 top-4 z-50 flex w-[92%] max-w-md -translate-x-1/2 items-center gap-2 rounded-2xl border border-red-500/40 bg-obsidian-900/95 px-4 py-3 text-xs text-red-200 shadow-2xl"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
            <span className="flex-1">{errorBanner}</span>
            <button type="button" onClick={() => setErrorBanner('')} aria-label="Dismiss error">
              <X className="h-4 w-4 text-white/60 hover:text-white" />
            </button>
          </div>
        )}
        <AuthScreen onError={(msg) => setErrorBanner(msg)} />
      </>
    );
  }

  if (!profile) {
    return (
      <ProfileSetupModal
        mode="onboarding"
        uid={authUser.uid}
        userEmail={authUser.email}
        initialDisplayName={authUser.displayName || ''}
        initialPhotoURL={authUser.photoURL || ''}
        existingProfile={null}
        preferences={preferences}
        onPreferencesChange={handlePreferencesChange}
        onSave={handleSaveProfile}
        onSignOut={handleSignOut}
      />
    );
  }

  if (isLocked && pinHash) {
    return (
      <PinLockScreen
        uid={authUser.uid}
        userName={profile.displayName.split(/\s+/)[0] || profile.displayName}
        expectedHash={pinHash}
        onUnlock={() => setIsLocked(false)}
        onForgotSignOut={() => {
          savePinHash(authUser.uid, '');
          setPinHash('');
          setIsLocked(false);
          void handleSignOut();
        }}
      />
    );
  }

  const firstName = profile.displayName.split(/\s+/)[0] || profile.displayName;
  const wallpaperClass = WALLPAPER_CLASSES[preferences.wallpaper];

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-obsidian-950 text-white">
      {/* Live In-App Floating Notification Banner */}
      {toast && (
        <button
          type="button"
          onClick={() => {
            if (toast.chatId) setActiveChatId(toast.chatId);
            setToast(null);
          }}
          className="fixed left-1/2 top-3 z-[60] flex w-[92%] max-w-sm items-center gap-3 rounded-2xl border border-emeraldGlow-500/45 bg-obsidian-900/98 px-4 py-3 text-left shadow-2xl shadow-black/80 backdrop-blur-2xl animate-toast-in"
        >
          <Avatar name={toast.senderName} photoURL={toast.photoURL} size="sm" showOnline />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{toast.senderName}</p>
            <p className="truncate text-[11px] text-emeraldGlow-400">{toast.text}</p>
          </div>
          <span className="h-2 w-2 rounded-full bg-emeraldGlow-400 animate-ping" />
        </button>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="fixed left-1/2 top-3 z-50 flex w-[92%] max-w-md -translate-x-1/2 items-center gap-2 rounded-2xl border border-red-500/40 bg-obsidian-900/95 px-4 py-2.5 text-xs text-red-200 shadow-2xl backdrop-blur-xl"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <span className="flex-1">{errorBanner}</span>
          <button type="button" onClick={() => setErrorBanner('')} aria-label="Dismiss error">
            <X className="h-4 w-4 text-white/60 hover:text-white" />
          </button>
        </div>
      )}

      {/* Sidebar / Chat List Pane */}
      <aside
        className={`flex h-full w-full flex-col border-r border-royal-300/15 bg-obsidian-900/95 md:w-[365px] lg:w-[405px] shrink-0 ${
          activeConversation ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Stylish Greeting Header ("Welcome back / Hello, Name") + Bell + Green '+' + Green Three-Dot Menu */}
        <header className="relative z-20 header-aura px-4 pt-4 pb-3.5 border-b border-royal-300/15 overflow-hidden">
          <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-emeraldGlow-500/20 blur-2xl animate-orb" />
          <div className="relative flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="flex items-center gap-3 min-w-0 text-left group"
              title="Open Profile & Settings"
            >
              <Avatar
                name={profile.displayName}
                photoURL={profile.photoURL}
                size="md"
                showOnline
              />
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-royal-300/85 leading-tight">
                  Welcome back,
                </p>
                <h1 className="truncate text-lg font-extrabold tracking-tight text-white leading-tight group-hover:text-emeraldGlow-400 transition">
                  Hello, {firstName} 👋
                </h1>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleEnableNotifications()}
                aria-label="Toggle notifications"
                title={notifEnabled ? 'Notifications active' : 'Enable notifications'}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                  notifEnabled
                    ? 'bg-royal-600/30 text-royal-300 ring-1 ring-royal-400/45 hover:bg-royal-600 hover:text-white'
                    : 'bg-obsidian-850/90 text-white/65 ring-1 ring-white/10 hover:text-emeraldGlow-400'
                }`}
              >
                {notifEnabled ? (
                  <Bell className="h-4 w-4" />
                ) : (
                  <BellOff className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowAddContact(true)}
                aria-label="Add new contact"
                title="Add New Contact"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-emeraldGlow-500 text-obsidian-950 shadow-lg shadow-emeraldGlow-500/35 transition hover:scale-105 hover:bg-emeraldGlow-400"
              >
                <Plus className="h-5 w-5 stroke-[2.6]" />
              </button>

              <div className="relative" ref={topMenuRef}>
                <button
                  type="button"
                  onClick={() => setTopMenuOpen((prev) => !prev)}
                  aria-label="Open menu"
                  title="Menu & Settings"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-emeraldGlow-500/15 text-emeraldGlow-400 ring-1 ring-emeraldGlow-500/45 transition hover:bg-emeraldGlow-500 hover:text-obsidian-950"
                >
                  <MoreVertical className="h-5 w-5" />
                </button>

                {topMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-royal-300/25 bg-obsidian-900/98 backdrop-blur-2xl py-1.5 shadow-2xl shadow-black/80 animate-modal-spring">
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setShowSettings(true);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-royal-600/25"
                    >
                      <Settings className="h-4 w-4 text-emeraldGlow-400" />
                      Settings & Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setShowSettings(true);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-royal-600/25"
                    >
                      <Palette className="h-4 w-4 text-royal-300" />
                      Text Themes & Wallpaper
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setShowAddContact(true);
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-royal-600/25"
                    >
                      <UserPlus className="h-4 w-4 text-emeraldGlow-400" />
                      Add New Contact
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setFilterTab('favorites');
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-royal-600/25"
                    >
                      <Star className="h-4 w-4 text-royal-300" />
                      Favorites
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        void handleShareApp();
                      }}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500/15"
                    >
                      <Share2 className="h-4 w-4" />
                      Share App on WhatsApp
                    </button>
                    {pinHash && (
                      <button
                        type="button"
                        onClick={() => {
                          setTopMenuOpen(false);
                          setIsLocked(true);
                        }}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-royal-300 transition hover:bg-royal-600/25"
                      >
                        <Lock className="h-4 w-4 text-emeraldGlow-400" />
                        Lock App Now
                      </button>
                    )}
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-semibold text-red-300 transition hover:bg-red-500/15"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="relative mt-2.5 flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white/75">
              <MessageSquareText className="h-3.5 w-3.5 text-emeraldGlow-400" />
              Raabta · <span className="text-royal-300">{profile.phone}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emeraldGlow-500/15 px-2 py-0.5 text-[10px] font-bold text-emeraldGlow-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emeraldGlow-400 animate-pulse" />
              Online
            </span>
          </div>
        </header>

        {/* 1-tap Message Pop-Up Notification prompt */}
        {!notifEnabled &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'default' && (
            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className="flex items-center justify-between gap-2 border-b border-emeraldGlow-500/25 bg-emeraldGlow-500/10 px-4 py-2 text-left text-[11px] font-semibold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500/20"
            >
              <span className="flex items-center gap-2">
                <Bell className="h-3.5 w-3.5 shrink-0" />
                Tap to enable top pop-up message notifications
              </span>
              <span className="rounded-full bg-emeraldGlow-500 px-2 py-0.5 text-[10px] font-bold text-obsidian-950">
                Allow
              </span>
            </button>
          )}

        {/* Status / Stories Strip (right above Search & Chats) */}
        <StatusBar
          currentUserName={profile.displayName}
          currentUserPhoto={profile.photoURL}
          myStatuses={myStatuses}
          contactGroups={contactStatusGroups}
          onAddStatus={() => setShowAddStatus(true)}
          onOpenMyStatus={() => setViewerStatuses(myStatuses)}
          onOpenGroup={(group) => setViewerStatuses(group.items)}
        />

        {/* Search & Filter Chips */}
        <div className="px-4 pt-3 pb-2.5 space-y-3 border-b border-white/5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-300/60" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats or phone numbers..."
              className="w-full rounded-2xl border border-white/10 bg-obsidian-850 pl-10 pr-4 py-2.5 text-sm text-white placeholder-white/40 transition focus:border-royal-400 focus:outline-none focus:ring-2 focus:ring-royal-500/25"
            />
          </div>

          <div className="flex items-center gap-2">
            {(
              [
                { key: 'all', label: 'All', count: conversations.length },
                { key: 'unread', label: 'Unread', count: unreadCount },
                { key: 'favorites', label: 'Favorites', count: favoriteCount },
              ] as const
            ).map((tab) => {
              const active = filterTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilterTab(tab.key)}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-royal-600 to-royal-500 text-white shadow-md shadow-royal-700/40 scale-[1.03]'
                      : 'bg-obsidian-850 text-royal-300/85 hover:bg-obsidian-800 hover:text-white border border-white/5'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                        active
                          ? 'bg-emeraldGlow-500 text-obsidian-950'
                          : 'bg-royal-500/25 text-royal-300'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-2">
          {filteredConversations.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="relative mb-5 flex h-20 w-20 items-center justify-center animate-float">
                <span className="absolute inset-0 rounded-3xl bg-gradient-to-br from-royal-600/35 to-emeraldGlow-500/30 blur-xl" />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-royal-300/30 bg-obsidian-850/90 shadow-xl">
                  <MessageSquarePlus className="h-9 w-9 text-emeraldGlow-400" />
                </div>
              </div>
              <h3 className="text-base font-extrabold text-white">
                {searchQuery
                  ? 'No matching chats'
                  : filterTab === 'unread'
                    ? 'All caught up!'
                    : filterTab === 'favorites'
                      ? 'No favorites yet'
                      : 'Your inbox is ready'}
              </h3>
              <p className="mt-1.5 text-xs text-royal-300/75 max-w-[240px] leading-relaxed">
                {searchQuery
                  ? 'Try searching a different name or phone number.'
                  : filterTab !== 'all'
                    ? 'Switch back to All to see your conversations.'
                    : 'Tap Add New Contact and enter a friend’s registered number to start chatting.'}
              </p>
              {filterTab === 'all' && !searchQuery && (
                <button
                  type="button"
                  onClick={() => setShowAddContact(true)}
                  className="mt-5 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emeraldGlow-500 to-royal-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emeraldGlow-600/25 transition hover:scale-105 hover:brightness-110"
                >
                  <UserPlus className="h-4 w-4" />
                  Add New Contact
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredConversations.map((item) => {
                const selected = item.chatId === activeChatId;
                return (
                  <button
                    key={item.chatId}
                    type="button"
                    onClick={() => handleSelectConversation(item)}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition animate-fade-in-up ${
                      selected
                        ? 'bg-gradient-to-r from-royal-600/35 to-emeraldGlow-500/20 ring-1 ring-royal-400/45 shadow-lg'
                        : 'hover:bg-obsidian-800/85'
                    }`}
                  >
                    <Avatar
                      name={item.displayName}
                      photoURL={item.photoURL}
                      size="md"
                      showOnline
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-white flex items-center gap-1.5">
                          {item.displayName}
                          {item.favorite && (
                            <Star className="h-3 w-3 shrink-0 fill-royal-300 text-royal-300" />
                          )}
                        </span>
                        <span
                          className={`shrink-0 text-[11px] font-medium ${
                            item.hasUnread ? 'text-emeraldGlow-400' : 'text-white/40'
                          }`}
                        >
                          {formatListTimestamp(item.lastMessageAtMs)}
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            item.hasUnread
                              ? 'text-white font-semibold'
                              : 'text-royal-300/75'
                          }`}
                        >
                          {item.lastMessageText
                            ? item.lastMessageSenderId === authUser.uid
                              ? `You: ${item.lastMessageText}`
                              : item.lastMessageText
                            : item.phone || item.bio || 'Tap to start chatting'}
                        </p>
                        {item.hasUnread && (
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emeraldGlow-400 ring-2 ring-emeraldGlow-500/35 animate-pulse" />
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Sleek Floating Pill Bottom Bar (Chats + Contacts + Settings — No Status) */}
        <nav className="border-t border-royal-300/15 bg-obsidian-950/95 px-3 py-2.5 backdrop-blur-xl">
          <div className="flex items-center justify-around rounded-2xl border border-white/10 bg-obsidian-900/90 p-1.5">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-royal-600 to-royal-500 px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-royal-700/35 transition hover:brightness-110"
            >
              <MessageSquareText className="h-4 w-4" />
              Chats
            </button>
            <button
              type="button"
              onClick={() => setShowAddContact(true)}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-emeraldGlow-400 transition hover:bg-emeraldGlow-500/15"
            >
              <UserPlus className="h-4 w-4" />
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-royal-300 transition hover:bg-obsidian-800 hover:text-white"
            >
              <Settings className="h-4 w-4" />
              Settings
            </button>
          </div>
        </nav>
      </aside>

      {/* Active Chat Pane */}
      <main
        className={`h-full flex-1 min-w-0 ${
          activeConversation ? 'flex' : 'hidden md:flex'
        }`}
      >
        {activeConversation ? (
          <ChatView
            currentUid={authUser.uid}
            conversation={activeConversation}
            messages={messages}
            preferences={preferences}
            onBack={() => setActiveChatId(null)}
            onSendMessage={handleSendMessage}
            onDeleteMessage={handleDeleteMessage}
            onOpenInfo={() => setShowContactInfo(true)}
            onOpenSettings={() => setShowSettings(true)}
            onToggleFavorite={() => void handleToggleFavorite(activeConversation)}
            onDeleteContact={() => void handleDeleteContact(activeConversation)}
          />
        ) : (
          <div
            className={`${wallpaperClass} relative flex h-full w-full flex-col items-center justify-center p-8 text-center overflow-hidden`}
          >
            <div className="pointer-events-none absolute -top-20 left-1/4 h-72 w-72 rounded-full bg-royal-600/20 blur-[100px] animate-orb" />
            <div className="pointer-events-none absolute -bottom-20 right-1/4 h-72 w-72 rounded-full bg-emeraldGlow-500/18 blur-[100px] animate-orb" />
            <div className="relative max-w-sm rounded-3xl border border-royal-300/25 bg-obsidian-900/80 backdrop-blur-2xl p-8 shadow-2xl shadow-black/60 animate-fade-in-up">
              <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-royal-600 via-royal-500 to-emeraldGlow-500 shadow-2xl shadow-royal-700/40 ring-2 ring-white/25 animate-float">
                <MessageSquareText className="h-10 w-10 text-white" />
              </div>
              <h2 className="text-2xl font-extrabold text-white">
                Hello, {firstName} 👋
              </h2>
              <p className="mt-2 text-sm text-royal-300/85 leading-relaxed">
                Pick a chat from the left or add a friend by their registered phone number.
              </p>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={() => setShowAddContact(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emeraldGlow-500 to-royal-600 px-5 py-3 text-xs font-bold text-white shadow-lg shadow-emeraldGlow-600/25 transition hover:scale-105 hover:brightness-110"
                >
                  <UserPlus className="h-4 w-4" />
                  Add Contact
                </button>
                <button
                  type="button"
                  onClick={() => setShowSettings(true)}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-royal-300/30 bg-obsidian-850 px-5 py-3 text-xs font-bold text-royal-300 transition hover:bg-obsidian-800 hover:text-white"
                >
                  <Palette className="h-4 w-4 text-emeraldGlow-400" />
                  Text Themes
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Modals */}
      {showAddContact && (
        <AddContactModal
          onAddContact={handleAddContact}
          onClose={() => setShowAddContact(false)}
        />
      )}

      {showSettings && (
        <ProfileSetupModal
          mode="settings"
          uid={authUser.uid}
          userEmail={authUser.email}
          initialDisplayName={authUser.displayName || ''}
          initialPhotoURL={authUser.photoURL || ''}
          existingProfile={profile}
          preferences={preferences}
          onPreferencesChange={handlePreferencesChange}
          hasPin={Boolean(pinHash)}
          onPinHashChange={(h) => setPinHash(h)}
          onLockNow={() => {
            setShowSettings(false);
            setIsLocked(true);
          }}
          onSave={handleSaveProfile}
          onClose={() => setShowSettings(false)}
          onSignOut={handleSignOut}
        />
      )}

      {showContactInfo && activeConversation && (
        <ContactInfoModal
          conversation={activeConversation}
          onToggleFavorite={() => void handleToggleFavorite(activeConversation)}
          onDeleteContact={() => void handleDeleteContact(activeConversation)}
          onClose={() => setShowContactInfo(false)}
        />
      )}

      {showAddStatus && (
        <AddStatusModal
          onPostStatus={handlePostStatus}
          onClose={() => setShowAddStatus(false)}
        />
      )}

      {viewerStatuses && viewerStatuses.length > 0 && (
        <StatusViewerModal
          statuses={viewerStatuses}
          currentUser={profile}
          onDeleteStatus={handleDeleteStatus}
          onClose={() => setViewerStatuses(null)}
        />
      )}
    </div>
  );
}

export type { Timestamp };
export default App;
