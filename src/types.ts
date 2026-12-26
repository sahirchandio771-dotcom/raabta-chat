import type { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  displayName: string;
  bio: string;
  phone: string;
  phoneKey: string;
  photoURL: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PublicUser {
  uid: string;
  displayName: string;
  bio: string;
  photoURL: string;
  updatedAt: Timestamp;
}

export interface PhoneDirectoryEntry {
  phoneKey: string;
  phone: string;
  uid: string;
  displayName: string;
  bio: string;
  photoURL: string;
  updatedAt: Timestamp;
}

export interface Contact {
  id: string;
  ownerId: string;
  peerUid: string;
  peerPhone: string;
  peerPhoneKey: string;
  peerName: string;
  peerBio: string;
  peerPhotoURL: string;
  favorite: boolean;
  chatId: string;
  lastReadAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatRoom {
  id: string;
  chatId: string;
  memberIds: string[];
  lastMessageId: string;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAt: Timestamp;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  text: string;
  createdAt: Timestamp;
}

export type FilterTab = 'all' | 'unread' | 'favorites';

export type StatusMediaType = 'text' | 'image' | 'video';
export type StatusBgTheme = 'purple' | 'emerald' | 'obsidian' | 'sunset';

export interface StatusPost {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerPhotoURL: string;
  mediaType: StatusMediaType;
  mediaData: string;
  caption: string;
  bgTheme: StatusBgTheme;
  viewerIds: string[];
  createdAt: Timestamp;
  expiresAt: Timestamp;
}

export interface StatusView {
  id: string;
  viewerUid: string;
  viewerName: string;
  viewerPhotoURL: string;
  liked: boolean;
  viewedAt: Timestamp;
}

export interface ConversationItem {
  chatId: string;
  peerUid: string;
  displayName: string;
  phone: string;
  bio: string;
  photoURL: string;
  favorite: boolean;
  hasUnread: boolean;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAtMs: number;
  contact: Contact | null;
  chat: ChatRoom | null;
}
