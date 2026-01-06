import { useState, useCallback, useEffect } from 'react';
import { generateId } from '../utils/helpers';

export function useChat(userId = null, chatId = null) {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [currentChatId, setCurrentChatId] = useState(chatId);

  const addMessage = useCallback((text, sender, extra = {}) => {
    const newMessage = {
      id: generateId(),
      text,
      sender,
      timestamp: new Date(),
      ...extra
    };
    
    setMessages(prev => [...prev, newMessage]);
    
    // TODO: In Phase 3, save to Firestore
    // if (userId && currentChatId) {
    //   addChatMessage(userId, currentChatId, newMessage);
    // }
    
    return newMessage;
  }, [userId, currentChatId]);

  const sendMessage = useCallback(async (text, datasets = []) => {
    // Add user message
    addMessage(text, 'user');
    
    setIsLoading(true);
    
    try {
      // TODO: In Phase 3, this will call the Claude API via Firebase Functions
      // For now, we'll simulate intelligent responses based on keywords
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      let response = "";
      const lowerText = text.toLowerCase();
      
      if (lowerText.includes('qc') || lowerText.includes('quality')) {
        response = "I can run quality control analysis on your dataset. This will filter out low-quality cells based on:\n\n• Minimum genes per cell (default: 200)\n• Maximum genes per cell (default: 5000)\n• Maximum mitochondrial percentage (default: 20%)\n\nWould you like me to proceed with these default parameters, or would you like to customize them?";
      } else if (lowerText.includes('cluster')) {
        response = "I can perform clustering analysis on your data. This involves:\n\n1. Running PCA for dimensionality reduction\n2. Computing a neighborhood graph\n3. Running Leiden clustering\n4. Generating a UMAP visualization\n\nShall I proceed? I'll use 50 principal components and resolution 1.0 by default.";
      } else if (lowerText.includes('marker') || lowerText.includes('gene')) {
        response = "I can identify marker genes for each cluster in your dataset. This will show you the top differentially expressed genes that define each cell population.\n\nWould you like me to find marker genes for all clusters, or for a specific cluster?";
      } else if (lowerText.includes('umap') || lowerText.includes('plot') || lowerText.includes('visualiz')) {
        response = "I can generate various visualizations for your data:\n\n• **UMAP plots** - colored by cluster, gene expression, or metadata\n• **Violin plots** - show gene expression distribution across clusters\n• **Heatmaps** - display multiple genes across clusters\n• **Dot plots** - combine expression and percentage\n\nWhat type of visualization would you like?";
      } else if (lowerText.includes('upload') || lowerText.includes('data')) {
        response = "To upload your scRNA-seq data, you can:\n\n1. Click the 'Upload Data' option in the sidebar\n2. Drag and drop your file onto the upload area\n3. Or click to browse and select your file\n\nI support .h5ad (AnnData), .csv, .tsv, and .mtx formats. The .h5ad format is recommended as it preserves all your data structure.";
      } else if (lowerText.includes('cell type') || lowerText.includes('annotation')) {
        response = "I can help annotate cell types based on marker genes. Once we've identified cluster markers, I can:\n\n• Compare markers to known cell type signatures\n• Suggest likely cell type identities\n• Help you validate annotations\n\nFirst, let's run clustering and marker gene analysis. Would you like to proceed?";
      } else if (datasets.length > 0) {
        response = `I see you have ${datasets.length} dataset${datasets.length > 1 ? 's' : ''} uploaded. What analysis would you like to run?\n\n• Quality control\n• Clustering\n• Marker gene identification\n• Visualization`;
      } else {
        response = "I can help you with various scRNA-seq analyses. Here are some things you can ask me:\n\n• 'Run QC on my data'\n• 'Cluster my cells'\n• 'Find marker genes'\n• 'Show me a UMAP'\n• 'What cell types are in my data?'\n\nIf you haven't uploaded data yet, you can do so by clicking 'Upload Data' in the sidebar.";
      }
      
      addMessage(response, 'ai');
      
    } catch (error) {
      console.error('Error sending message:', error);
      addMessage("Sorry, I encountered an error processing your request. Please try again.", 'ai');
    } finally {
      setIsLoading(false);
    }
  }, [addMessage]);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setCurrentChatId(null);
  }, []);

  const startNewChat = useCallback((newChatId = null) => {
    setMessages([]);
    setCurrentChatId(newChatId);
  }, []);

  return {
    messages,
    isLoading,
    sendMessage,
    addMessage,
    clearMessages,
    startNewChat,
    currentChatId
  };
}