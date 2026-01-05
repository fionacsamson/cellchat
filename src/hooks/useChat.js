import { useState, useCallback } from 'react';
import { generateId } from '../utils/helpers';

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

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

  const sendMessage = useCallback(async (text) => {
    // Add user message
    addMessage(text, 'user');
    
    setIsLoading(true);
    
    try {
      // TODO: In Phase 3, this will call the Claude API
      // For now, we'll simulate a response
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Simulated AI response
      const responses = [
        "I see you want to analyze your scRNA-seq data! Please upload a .h5ad file to get started.",
        "That's a great question about single-cell analysis. Let me help you understand the process.",
        "I can help you with quality control, clustering, and finding marker genes. What would you like to do first?",
        "Interesting! Once you upload your data, I can run various analyses including PCA, UMAP, and differential expression."
      ];
      
      const randomResponse = responses[Math.floor(Math.random() * responses.length)];
      addMessage(randomResponse, 'ai');
      
    } catch (error) {
      console.error('Error sending message:', error);
      addMessage("Sorry, I encountered an error. Please try again.", 'ai');
    } finally {
      setIsLoading(false);
    }
  }, [addMessage]);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    addMessage,
    clearMessages
  };
}