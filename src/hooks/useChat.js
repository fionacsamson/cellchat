// src/hooks/useChat.js
import { useState, useCallback } from 'react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { generateId } from '../utils/helpers';

export function useChat(userId = null, activeDatasetId = null) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [conversationHistory, setConversationHistory] = useState([]);

  const addMessage = useCallback((text, sender, extra = {}) => {
    const newMessage = {
      id: generateId(),
      text,
      sender,
      timestamp: new Date(),
      ...extra
    };
    
    setMessages(prev => [...prev, newMessage]);
    return newMessage;
  }, []);

  const sendMessage = useCallback(async (text, datasetId = null) => {
    // Add user message to UI
    addMessage(text, 'user');
    
    // Add to conversation history for Claude
    const newHistory = [
      ...conversationHistory,
      { role: 'user', content: text }
    ];
    
    setIsLoading(true);
    
    try {
      // Call Firebase Function
      const functions = getFunctions();
      const chatWithAI = httpsCallable(functions, 'chat');
      
      const result = await chatWithAI({
        messages: newHistory,
        activeDatasetId: datasetId || activeDatasetId
      });
      
      const response = result.data;
      
      // Add AI response to UI
      addMessage(response.text, 'ai', {
        plotUrls: response.plotUrls,
        analysisResults: response.analysisResults
      });
      
      // Update conversation history
      setConversationHistory([
        ...newHistory,
        { role: 'assistant', content: response.text }
      ]);
      
    } catch (error) {
      console.error('Error sending message:', error);
      
      let errorMessage = "Sorry, I encountered an error. ";
      
      if (error.code === 'functions/unauthenticated') {
        errorMessage += "Please sign in to continue.";
      } else if (error.code === 'functions/unavailable') {
        errorMessage += "The service is temporarily unavailable. Please try again.";
      } else {
        errorMessage += error.message || "Please try again.";
      }
      
      addMessage(errorMessage, 'ai');
    } finally {
      setIsLoading(false);
    }
  }, [addMessage, conversationHistory, activeDatasetId]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setConversationHistory([]);
  }, []);

  const startNewChat = useCallback(() => {
    setMessages([]);
    setConversationHistory([]);
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    addMessage,
    clearMessages,
    startNewChat
  };
}