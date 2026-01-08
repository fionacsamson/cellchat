// src/hooks/useChat.js
import { useState, useCallback, useEffect, useRef } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase/config';
import { 
  createChat, 
  getChat, 
  updateChatMessages,
  updateChat 
} from '../firebase/firestore';
import { generateId } from '../utils/helpers';

export function useChat(userId, activeDatasetId, activeChatId, setActiveChatId) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingChat, setIsLoadingChat] = useState(false);
  
  // Track if we should save (only after user interaction, not on load)
  const shouldSave = useRef(false);
  const currentChatIdRef = useRef(activeChatId);
  const isSwitchingChat = useRef(false);

  // Synchronously update ref when activeChatId changes (before effects run)
  if (activeChatId !== currentChatIdRef.current) {
    currentChatIdRef.current = activeChatId;
    // Disable saving during chat switch
    shouldSave.current = false;
  }

  // Load chat when activeChatId changes
  useEffect(() => {
    if (!userId || !activeChatId) {
      setMessages([]);
      return;
    }

    // Don't save while loading a different chat
    shouldSave.current = false;
    isSwitchingChat.current = true;

    const loadChat = async () => {
      setIsLoadingChat(true);
      try {
        const chat = await getChat(userId, activeChatId);
        if (chat && chat.messages && Array.isArray(chat.messages)) {
          setMessages(chat.messages);
        } else {
          setMessages([]);
        }
      } catch (error) {
        console.error('Error loading chat:', error);
        setMessages([]);
      } finally {
        setIsLoadingChat(false);
        isSwitchingChat.current = false;
      }
    };

    loadChat();
  }, [userId, activeChatId]);

  // Save messages to Firestore
  const saveMessages = useCallback(async (messagesToSave, chatId) => {
    if (!userId || !chatId || messagesToSave.length === 0 || isSwitchingChat.current) return;

    try {
      await updateChatMessages(userId, chatId, messagesToSave);
      
      // Update chat title based on first user message
      const firstUserMessage = messagesToSave.find(m => m.sender === 'user');
      if (firstUserMessage) {
        const title = firstUserMessage.text.slice(0, 50) + (firstUserMessage.text.length > 50 ? '...' : '');
        await updateChat(userId, chatId, { title });
      }
    } catch (error) {
      console.error('Error saving messages:', error);
    }
  }, [userId]);

  // Save messages when they change (only if shouldSave is true and not switching)
  useEffect(() => {
    if (shouldSave.current && messages.length > 0 && currentChatIdRef.current && !isSwitchingChat.current) {
      saveMessages(messages, currentChatIdRef.current);
    }
  }, [messages, saveMessages]);

  const addMessage = useCallback((text, sender, extras = {}) => {
    // Don't add messages or enable saving if we're switching chats
    if (isSwitchingChat.current) return null;

    const newMessage = {
      id: generateId(),
      text,
      sender,
      timestamp: new Date().toISOString(),
      ...extras,
    };

    // Only enable saving if we have a valid chat ID
    if (currentChatIdRef.current) {
      shouldSave.current = true;
    }

    setMessages(prev => [...prev, newMessage]);

    return newMessage;
  }, []);

  const sendMessage = useCallback(async (text, datasetId) => {
    if (!text.trim() || !userId) return;

    let currentChatId = activeChatId;

    // Create a new chat if none exists
    if (!currentChatId) {
      try {
        isSwitchingChat.current = false; // We're creating, not switching
        const newChat = await createChat(userId);
        currentChatId = newChat.id;
        currentChatIdRef.current = currentChatId;
        if (setActiveChatId) {
          setActiveChatId(currentChatId);
        }
      } catch (error) {
        console.error('Error creating chat:', error);
        return;
      }
    }

    // Enable saving
    shouldSave.current = true;

    // Add user message
    const userMessage = {
      id: generateId(),
      text,
      sender: 'user',
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      // Format messages for the API - only include messages with valid text content
      const apiMessages = updatedMessages
        .filter(m => (m.sender === 'user' || m.sender === 'ai') && m.text && typeof m.text === 'string' && m.text.trim())
        .map(m => ({
          role: m.sender === 'user' ? 'user' : 'assistant',
          content: m.text.trim(),
        }));

      const chatFunction = httpsCallable(functions, 'chat');
      const result = await chatFunction({
        message: text,
        messages: apiMessages,
        datasetId: datasetId || activeDatasetId,
      });

      const responseText = result.data?.response || result.data?.text || result.data?.message || '';
      
      // Extract plot URLs from various possible locations
      let plotUrls = [];
      
      if (result.data?.plotUrls && Array.isArray(result.data.plotUrls)) {
        plotUrls = [...plotUrls, ...result.data.plotUrls];
      }
      
      if (result.data?.analysisResults?.plot_url) {
        plotUrls.push(result.data.analysisResults.plot_url);
      }
      
      if (result.data?.toolResults && Array.isArray(result.data.toolResults)) {
        result.data.toolResults.forEach(toolResult => {
          if (toolResult?.plot_url) {
            plotUrls.push(toolResult.plot_url);
          }
          if (toolResult?.result?.plot_url) {
            plotUrls.push(toolResult.result.plot_url);
          }
        });
      }

      const urlRegex = /(https?:\/\/[^\s\)]+\.png)/gi;
      const textUrls = responseText.match(urlRegex) || [];
      plotUrls = [...plotUrls, ...textUrls];
      plotUrls = [...new Set(plotUrls)];
      
      const aiMessage = {
        id: generateId(),
        text: responseText || 'I received your request but got an empty response. Please try again.',
        sender: 'ai',
        timestamp: new Date().toISOString(),
        analysisResults: result.data?.analysisResults || {},
        plotUrls: plotUrls,
      };

      setMessages(prev => [...prev, aiMessage]);

    } catch (error) {
      console.error('Error sending message:', error);

      const errorMessage = {
        id: generateId(),
        text: `Sorry, I encountered an error. ${error.message}`,
        sender: 'ai',
        timestamp: new Date().toISOString(),
        isError: true,
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [userId, activeDatasetId, activeChatId, setActiveChatId, messages]);

  const clearMessages = useCallback(() => {
    shouldSave.current = false;
    setMessages([]);
  }, []);

  const startNewChat = useCallback(() => {
    isSwitchingChat.current = true;
    shouldSave.current = false;
    setMessages([]);
  }, []);

  return {
    messages,
    isLoading,
    isLoadingChat,
    sendMessage,
    addMessage,
    clearMessages,
    startNewChat,
    setMessages,
  };
}