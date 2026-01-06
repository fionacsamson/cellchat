import { 
    collection, 
    doc, 
    addDoc, 
    getDoc, 
    getDocs, 
    updateDoc, 
    deleteDoc,
    query, 
    where, 
    orderBy, 
    serverTimestamp,
    onSnapshot
  } from 'firebase/firestore';
  import { db } from './config';
  
  // ============ DATASETS ============
  
  /**
   * Create a new dataset record
   */
  export async function createDataset(userId, datasetData) {
    const datasetsRef = collection(db, 'users', userId, 'datasets');
    
    const newDataset = {
      ...datasetData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      status: 'uploaded', // uploaded, processing, ready, error
      analysisResults: {}
    };
    
    const docRef = await addDoc(datasetsRef, newDataset);
    return { id: docRef.id, ...newDataset };
  }
  
  /**
   * Get all datasets for a user
   */
  export async function getUserDatasets(userId) {
    const datasetsRef = collection(db, 'users', userId, 'datasets');
    const q = query(datasetsRef, orderBy('createdAt', 'desc'));
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  }
  
  /**
   * Get a single dataset
   */
  export async function getDataset(userId, datasetId) {
    const docRef = doc(db, 'users', userId, 'datasets', datasetId);
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
  }
  
  /**
   * Update a dataset
   */
  export async function updateDataset(userId, datasetId, updates) {
    const docRef = doc(db, 'users', userId, 'datasets', datasetId);
    
    await updateDoc(docRef, {
      ...updates,
      updatedAt: serverTimestamp()
    });
  }
  
  /**
   * Delete a dataset
   */
  export async function deleteDataset(userId, datasetId) {
    const docRef = doc(db, 'users', userId, 'datasets', datasetId);
    await deleteDoc(docRef);
  }
  
  /**
   * Subscribe to dataset changes (real-time)
   */
  export function subscribeToDatasets(userId, callback) {
    const datasetsRef = collection(db, 'users', userId, 'datasets');
    const q = query(datasetsRef, orderBy('createdAt', 'desc'));
    
    return onSnapshot(q, (snapshot) => {
      const datasets = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      callback(datasets);
    });
  }
  
  // ============ CHAT MESSAGES ============
  
  /**
   * Create a new chat session
   */
  export async function createChatSession(userId, datasetId = null) {
    const chatsRef = collection(db, 'users', userId, 'chats');
    
    const newChat = {
      datasetId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      title: 'New Chat'
    };
    
    const docRef = await addDoc(chatsRef, newChat);
    return { id: docRef.id, ...newChat };
  }
  
  /**
   * Add a message to a chat session
   */
  export async function addChatMessage(userId, chatId, message) {
    const messagesRef = collection(db, 'users', userId, 'chats', chatId, 'messages');
    
    const newMessage = {
      ...message,
      timestamp: serverTimestamp()
    };
    
    const docRef = await addDoc(messagesRef, newMessage);
    
    // Update the chat's updatedAt
    const chatRef = doc(db, 'users', userId, 'chats', chatId);
    await updateDoc(chatRef, { updatedAt: serverTimestamp() });
    
    return { id: docRef.id, ...newMessage };
  }
  
  /**
   * Get messages for a chat session
   */
  export async function getChatMessages(userId, chatId) {
    const messagesRef = collection(db, 'users', userId, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'asc'));
    
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  }
  
  /**
   * Subscribe to chat messages (real-time)
   */
  export function subscribeToChatMessages(userId, chatId, callback) {
    const messagesRef = collection(db, 'users', userId, 'chats', chatId, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'asc'));
    
    return onSnapshot(q, (snapshot) => {
      const messages = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      callback(messages);
    });
  }
  
  // ============ USER PROFILE ============
  
  /**
   * Create or update user profile
   */
  export async function updateUserProfile(userId, profileData) {
    const userRef = doc(db, 'users', userId);
    
    await updateDoc(userRef, {
      ...profileData,
      updatedAt: serverTimestamp()
    }).catch(async () => {
      // If document doesn't exist, create it
      const { setDoc } = await import('firebase/firestore');
      await setDoc(userRef, {
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    });
  }
  
  /**
   * Get user profile
   */
  export async function getUserProfile(userId) {
    const userRef = doc(db, 'users', userId);
    const docSnap = await getDoc(userRef);
    
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() };
    }
    return null;
  }