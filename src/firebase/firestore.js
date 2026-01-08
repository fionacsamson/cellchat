// src/firebase/firestore.js
import {
    collection,
    doc,
    addDoc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    orderBy,
    onSnapshot,
    serverTimestamp,
    arrayUnion,
  } from 'firebase/firestore';
  import { db } from './config';
  
  // ============ DATASET FUNCTIONS ============
  
  export async function createDataset(userId, datasetData) {
    const datasetsRef = collection(db, 'users', userId, 'datasets');
    const docRef = await addDoc(datasetsRef, {
      ...datasetData,
      status: 'uploaded',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docRef.id, ...datasetData };
  }
  
  export async function getDataset(userId, datasetId) {
    const datasetRef = doc(db, 'users', userId, 'datasets', datasetId);
    const snapshot = await getDoc(datasetRef);
    if (snapshot.exists()) {
      return { id: snapshot.id, ...snapshot.data() };
    }
    return null;
  }
  
  export async function getUserDatasets(userId) {
    const datasetsRef = collection(db, 'users', userId, 'datasets');
    const q = query(datasetsRef, orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
  
  export async function updateDataset(userId, datasetId, updates) {
    const datasetRef = doc(db, 'users', userId, 'datasets', datasetId);
    await updateDoc(datasetRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  }
  
  export async function deleteDataset(userId, datasetId) {
    const datasetRef = doc(db, 'users', userId, 'datasets', datasetId);
    await deleteDoc(datasetRef);
  }
  
  export function subscribeToDatasets(userId, callback) {
    const datasetsRef = collection(db, 'users', userId, 'datasets');
    const q = query(datasetsRef, orderBy('createdAt', 'desc'));
  
    return onSnapshot(q, (snapshot) => {
      const datasets = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      callback(datasets);
    });
  }
  
  // ============ CHAT FUNCTIONS ============
  
  export async function createChat(userId, initialMessage = null) {
    const chatsRef = collection(db, 'users', userId, 'chats');
    
    const chatData = {
      title: 'New Chat',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      messages: initialMessage ? [initialMessage] : [],
    };
    
    const docRef = await addDoc(chatsRef, chatData);
    return { id: docRef.id, ...chatData };
  }
  
  export async function getChat(userId, chatId) {
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
    const snapshot = await getDoc(chatRef);
    if (snapshot.exists()) {
      return { id: snapshot.id, ...snapshot.data() };
    }
    return null;
  }
  
  export async function getUserChats(userId) {
    const chatsRef = collection(db, 'users', userId, 'chats');
    const q = query(chatsRef, orderBy('updatedAt', 'desc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  }
  
  export async function updateChat(userId, chatId, updates) {
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
    await updateDoc(chatRef, {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  }
  
  export async function addMessageToChat(userId, chatId, message) {
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
    await updateDoc(chatRef, {
      messages: arrayUnion(message),
      updatedAt: serverTimestamp(),
    });
  }
  
  export async function updateChatMessages(userId, chatId, messages) {
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
    await updateDoc(chatRef, {
      messages: messages,
      updatedAt: serverTimestamp(),
    });
  }
  
  export async function deleteChat(userId, chatId) {
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
    await deleteDoc(chatRef);
  }
  
  export function subscribeToChats(userId, callback) {
    const chatsRef = collection(db, 'users', userId, 'chats');
    const q = query(chatsRef, orderBy('updatedAt', 'desc'));
  
    return onSnapshot(q, (snapshot) => {
      const chats = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      callback(chats);
    });
  }
  
  export function subscribeToChat(userId, chatId, callback) {
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
  
    return onSnapshot(chatRef, (snapshot) => {
      if (snapshot.exists()) {
        callback({ id: snapshot.id, ...snapshot.data() });
      } else {
        callback(null);
      }
    });
  }