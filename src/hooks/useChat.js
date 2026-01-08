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
  
  const skipNextLoad = useRef(false);
  const currentChatIdRef = useRef(activeChatId);
  const shouldSave = useRef(false);

  useEffect(() => {
    currentChatIdRef.current = activeChatId;
  }, [activeChatId]);

  // Load chat when activeChatId changes
  useEffect(() => {
    if (!userId || !activeChatId) {
      if (!activeChatId) {
        setMessages([]);
      }
      return;
    }

    // Skip if we just created this chat
    if (skipNextLoad.current) {
      skipNextLoad.current = false;
      return;
    }

    shouldSave.current = false;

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
      }
    };

    loadChat();
  }, [userId, activeChatId]);

  const saveMessages = useCallback(async (messagesToSave, chatId) => {
    if (!userId || !chatId || messagesToSave.length === 0) return;

    try {
      await updateChatMessages(userId, chatId, messagesToSave);
      
      const firstUserMessage = messagesToSave.find(m => m.sender === 'user');
      if (firstUserMessage) {
        const title = firstUserMessage.text.slice(0, 50) + (firstUserMessage.text.length > 50 ? '...' : '');
        await updateChat(userId, chatId, { title });
      }
    } catch (error) {
      console.error('Error saving messages:', error);
    }
  }, [userId]);

  useEffect(() => {
    if (shouldSave.current && messages.length > 0 && currentChatIdRef.current) {
      saveMessages(messages, currentChatIdRef.current);
    }
  }, [messages, saveMessages]);

  const addMessage = useCallback((text, sender, extras = {}) => {
    const newMessage = {
      id: generateId(),
      text,
      sender,
      timestamp: new Date().toISOString(),
      ...extras,
    };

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
        const newChat = await createChat(userId);
        currentChatId = newChat.id;
        currentChatIdRef.current = currentChatId;
        
        // IMPORTANT: Set this BEFORE calling setActiveChatId
        skipNextLoad.current = true;
        shouldSave.current = true;
        
        setActiveChatId(currentChatId);
        
        // Small delay to ensure state is set
        await new Promise(resolve => setTimeout(resolve, 10));
      } catch (error) {
        console.error('Error creating chat:', error);
        return;
      }
    }

    shouldSave.current = true;

    const userMessage = {
      id: generateId(),
      text,
      sender: 'user',
      timestamp: new Date().toISOString(),
    };

    // Add user message immediately
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);

    // Save the user message
    const currentMessagesWithUser = [...messages, userMessage];
    saveMessages(currentMessagesWithUser, currentChatId);

    try {
      const apiMessages = currentMessagesWithUser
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
  }, [userId, activeDatasetId, activeChatId, setActiveChatId, messages, saveMessages]);

  const clearMessages = useCallback(() => {
    shouldSave.current = false;
    skipNextLoad.current = false;
    setMessages([]);
  }, []);

  const startNewChat = useCallback(() => {
    shouldSave.current = false;
    skipNextLoad.current = false;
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