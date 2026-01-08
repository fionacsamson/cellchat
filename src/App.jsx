// src/App.jsx
import { useState, useEffect, useRef } from 'react';
import Header from './components/layout/Header';
import Sidebar from './components/layout/Sidebar';
import ChatWindow from './components/chat/ChatWindow';
import MessageInput from './components/chat/MessageInput';
import FileUpload from './components/upload/FileUpload';
import LoginButton from './components/auth/LoginButton';
import ChatHistory from './components/chat/ChatHistory';
import { useChat } from './hooks/useChat';

// Firebase imports
import { useAuth, AuthProvider } from './context/AuthContext';
import { uploadFile, upload10XFiles } from './firebase/storage';
import { 
  createDataset, 
  subscribeToDatasets,
  createChat,
  deleteChat,
  subscribeToChats,
} from './firebase/firestore';

function AppContent() {
  // Auth from context
  const { user, loading: authLoading, login, logout } = useAuth();
  const [loginLoading, setLoginLoading] = useState(false);
  
  // UI state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  
  // Data state
  const [datasets, setDatasets] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [activeDatasetId, setActiveDatasetId] = useState(null);
  
  // Chat state
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [chatsLoading, setChatsLoading] = useState(true);
  
  const { 
    messages, 
    isLoading, 
    isLoadingChat,
    sendMessage, 
    addMessage, 
    clearMessages,
    startNewChat,
    setMessages 
  } = useChat(user?.uid, activeDatasetId, activeChatId, setActiveChatId);

  // Track if welcome message has been shown
  const welcomeShown = useRef(false);

  // Subscribe to datasets when user is logged in
  useEffect(() => {
    if (!user) {
      setDatasets([]);
      setUploadedFiles([]);
      return;
    }

    const unsubscribe = subscribeToDatasets(user.uid, (updatedDatasets) => {
      setDatasets(updatedDatasets);
      setUploadedFiles(updatedDatasets.map(d => ({
        id: d.id,
        name: d.name,
        size: d.size,
        format: d.format || d.type || 'h5ad',
        uploadedAt: d.createdAt?.toDate?.() || new Date()
      })));
    });

    return () => unsubscribe();
  }, [user]);

  // Subscribe to chats when user is logged in
  useEffect(() => {
    if (!user) {
      setChats([]);
      setActiveChatId(null);
      setChatsLoading(false);
      return;
    }

    setChatsLoading(true);
    const unsubscribe = subscribeToChats(user.uid, (updatedChats) => {
      setChats(updatedChats);
      setChatsLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  // Add welcome message for new chats
  useEffect(() => {
    if (user && activeChatId && messages.length === 0 && !isLoadingChat && !welcomeShown.current) {
      welcomeShown.current = true;
      addMessage(
        `Hello ${user.displayName || 'there'}! I'm CellChat, your AI assistant for scRNA-seq analysis. You can upload your data (.h5ad files or 10X Genomics folders) or ask me questions about single-cell RNA sequencing. What would you like to do?`,
        'ai'
      );
    }
  }, [user, activeChatId, messages.length, isLoadingChat, addMessage]);

  // Reset welcome flag when changing chats
  useEffect(() => {
    welcomeShown.current = false;
  }, [activeChatId]);

  // Handle Google login
  const handleLogin = async () => {
    setLoginLoading(true);
    try {
      await login();
    } catch (error) {
      console.error('Login failed:', error);
    } finally {
      setLoginLoading(false);
    }
  };

  // Handle logout
  const handleLogout = async () => {
    try {
      await logout();
      clearMessages();
      setActiveDatasetId(null);
      setActiveChatId(null);
      welcomeShown.current = false;
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

 // Handle creating a new chat
const handleNewChat = async () => {
    if (!user) return;
    
    try {
      // Signal that we're switching chats - prevents saving to wrong chat
      startNewChat();
      welcomeShown.current = false;
      
      // Set to null first to prevent any effects from running with old ID
      setActiveChatId(null);
      
      // Small delay to let state settle
      await new Promise(resolve => setTimeout(resolve, 50));
      
      // Create new chat
      const newChat = await createChat(user.uid);
      setActiveChatId(newChat.id);
      setActiveTab('chat');
    } catch (error) {
      console.error('Error creating chat:', error);
    }
  };

  // Handle selecting a chat
const handleSelectChat = (chatId) => {
    if (chatId === activeChatId) {
      setActiveTab('chat');
      return;
    }
    
    // Clear current messages before switching
    clearMessages();
    welcomeShown.current = true; // Don't show welcome for existing chats
    setActiveChatId(chatId);
    setActiveTab('chat');
  };

  // Handle deleting a chat
  const handleDeleteChat = async (chatId) => {
    if (!user) return;
    
    try {
      await deleteChat(user.uid, chatId);
      if (activeChatId === chatId) {
        setActiveChatId(null);
        setMessages([]);
      }
    } catch (error) {
      console.error('Error deleting chat:', error);
    }
  };

  // Handle single file selection and upload
  const handleFileSelect = async (file) => {
    if (!user) return;

    console.log('File selected:', file);
    setUploadProgress(0);

    try {
      const uploadResult = await uploadFile(
        user.uid, 
        file, 
        (progress) => setUploadProgress(progress)
      );

      const newDataset = await createDataset(user.uid, {
        name: file.name,
        size: file.size,
        type: file.type,
        format: 'h5ad',
        storagePath: uploadResult.path,
        downloadURL: uploadResult.downloadURL
      });

      setUploadProgress(null);
      setActiveDatasetId(newDataset.id);

      // Create a new chat for this dataset if needed
      if (!activeChatId) {
        const newChat = await createChat(user.uid);
        setActiveChatId(newChat.id);
      }

      addMessage(
        `Great! I've received your file "${file.name}" and saved it to your account. Would you like me to run quality control on this dataset, or would you prefer to start with a different analysis?`,
        'ai'
      );

      setActiveTab('chat');

    } catch (error) {
      console.error('Upload failed:', error);
      setUploadProgress(null);
      addMessage(
        `Sorry, there was an error uploading your file: ${error.message}. Please try again.`,
        'ai'
      );
    }
  };

  // Handle 10X folder selection
  const handleFolderSelect = async (files) => {
    if (!user) return;

    console.log('10X files selected:', files.map(f => f.name));
    setUploadProgress(0);

    try {
      const uploadResult = await upload10XFiles(
        user.uid,
        files,
        (progress) => setUploadProgress(progress)
      );

      const newDataset = await createDataset(user.uid, {
        name: `10X Dataset ${new Date().toLocaleDateString()}`,
        size: uploadResult.totalSize,
        type: '10x_mtx',
        format: '10x',
        storagePath: uploadResult.folderPath,
        files: uploadResult.files.map(f => ({ name: f.name, path: f.path }))
      });

      setUploadProgress(null);
      setActiveDatasetId(newDataset.id);

      // Create a new chat for this dataset if needed
      if (!activeChatId) {
        const newChat = await createChat(user.uid);
        setActiveChatId(newChat.id);
      }

      addMessage(
        `Great! I've received your 10X Genomics files (${files.map(f => f.name).join(', ')}) and saved them to your account. The files will be automatically combined into a single dataset when you run analysis. Would you like me to run quality control on this dataset?`,
        'ai'
      );

      setActiveTab('chat');

    } catch (error) {
      console.error('Upload failed:', error);
      setUploadProgress(null);
      addMessage(
        `Sorry, there was an error uploading your files: ${error.message}. Please try again.`,
        'ai'
      );
    }
  };

  // Handle file from chat input
  const handleFileFromChat = (file) => {
    setActiveTab('upload');
    setTimeout(() => handleFileSelect(file), 100);
  };

  // Handle sending a message
  const handleSendMessage = async (text) => {
    await sendMessage(text, activeDatasetId);
  };

  // Render main content based on active tab and auth state
  const renderContent = () => {
    if (!user) {
      return (
        <div className="flex-1 flex items-center justify-center bg-gray-50 p-4">
          <LoginButton onLogin={handleLogin} isLoading={loginLoading} />
        </div>
      );
    }

    switch (activeTab) {
      case 'history':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50">
            <ChatHistory 
              chats={chats}
              activeChatId={activeChatId}
              onSelectChat={handleSelectChat}
              onNewChat={handleNewChat}
              onDeleteChat={handleDeleteChat}
              isLoading={chatsLoading}
            />
          </div>
        );

      case 'upload':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50">
            <FileUpload 
              onFileSelect={handleFileSelect}
              onFolderSelect={handleFolderSelect}
              uploadProgress={uploadProgress}
              uploadedFiles={uploadedFiles}
            />
          </div>
        );
      
      case 'datasets':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">My Datasets</h2>
            {datasets.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <p>No datasets uploaded yet.</p>
                <button 
                  onClick={() => setActiveTab('upload')}
                  className="mt-2 text-blue-600 hover:text-blue-700 font-medium"
                >
                  Upload your first dataset →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {datasets.map((dataset) => (
                  <div 
                    key={dataset.id}
                    className={`p-4 bg-white rounded-lg border cursor-pointer transition-colors ${
                      activeDatasetId === dataset.id 
                        ? 'border-blue-500 bg-blue-50' 
                        : 'border-gray-200 hover:border-blue-300'
                    }`}
                    onClick={() => {
                      setActiveDatasetId(dataset.id);
                      setActiveTab('chat');
                      addMessage(`I've selected the dataset "${dataset.name}". What would you like to do with it?`, 'ai');
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-700">{dataset.name}</p>
                        <p className="text-sm text-gray-500">
                          {dataset.size ? `${(dataset.size / 1024 / 1024).toFixed(2)} MB` : 'Size unknown'}
                          {' • '}
                          {dataset.format || dataset.type || 'h5ad'}
                          {' • '}
                          {dataset.status || 'uploaded'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {activeDatasetId === dataset.id && (
                          <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-700">
                            Active
                          </span>
                        )}
                        <div className={`px-2 py-1 rounded text-xs font-medium ${
                          dataset.status === 'ready' ? 'bg-green-100 text-green-700' :
                          dataset.status === 'processing' ? 'bg-yellow-100 text-yellow-700' :
                          dataset.status === 'error' ? 'bg-red-100 text-red-700' :
                          'bg-gray-100 text-gray-700'
                        }`}>
                          {dataset.status || 'uploaded'}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      
      case 'settings':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Settings</h2>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h3 className="font-medium text-gray-700 mb-4">Account</h3>
              <div className="space-y-3">
                <div>
                  <label className="text-sm text-gray-500">Email</label>
                  <p className="text-gray-700">{user.email}</p>
                </div>
                <div>
                  <label className="text-sm text-gray-500">Name</label>
                  <p className="text-gray-700">{user.displayName || 'Not set'}</p>
                </div>
              </div>
            </div>
          </div>
        );
      
      case 'help':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Help</h2>
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <div className="prose prose-gray max-w-none">
                <h3>Getting Started</h3>
                <ol className="list-decimal list-inside space-y-2 text-gray-600">
                  <li>Upload your scRNA-seq data (.h5ad file or 10X Genomics folder)</li>
                  <li>Ask CellChat to analyze your data</li>
                  <li>View results including UMAP plots, marker genes, and more</li>
                </ol>
                
                <h3 className="mt-6">Supported File Types</h3>
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  <li><strong>.h5ad</strong> - AnnData format (recommended)</li>
                  <li><strong>10X Genomics folder</strong> - Contains matrix.mtx.gz, features.tsv.gz, barcodes.tsv.gz</li>
                  <li><strong>.csv/.tsv</strong> - Count matrices</li>
                </ul>
                
                <h3 className="mt-6">Example Questions</h3>
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  <li>"Run quality control on my data"</li>
                  <li>"Cluster my cells and show me a UMAP"</li>
                  <li>"Find marker genes for cluster 0"</li>
                  <li>"What cell types are in my dataset?"</li>
                </ul>
              </div>
            </div>
          </div>
        );
      
      case 'chat':
      default:
        return (
          <>
            {isLoadingChat ? (
              <div className="flex-1 flex items-center justify-center bg-gray-50">
                <div className="text-gray-500">Loading chat...</div>
              </div>
            ) : (
              <ChatWindow messages={messages} isLoading={isLoading} />
            )}
            <MessageInput 
              onSend={handleSendMessage}
              onFileSelect={handleFileFromChat}
              isLoading={isLoading}
              disabled={!user}
            />
          </>
        );
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      <Header 
        user={user} 
        onLogout={handleLogout}
        onMenuClick={() => setSidebarOpen(true)}
      />
      
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          datasets={datasets}
        />
        
        <main className="flex-1 flex flex-col overflow-hidden">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

// Wrap with AuthProvider
function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;