import { useState, useEffect } from 'react';
import Header from './components/layout/Header';
import Sidebar from './components/layout/Sidebar';
import ChatWindow from './components/chat/ChatWindow';
import MessageInput from './components/chat/MessageInput';
import FileUpload from './components/upload/FileUpload';
import LoginButton from './components/auth/LoginButton';
import { useChat } from './hooks/useChat';

// Firebase imports (will be configured in Phase 2)
// import { auth, googleProvider } from './firebase/config';
// import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';

function App() {
  // Auth state (will be connected to Firebase in Phase 2)
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  
  // UI state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat');
  
  // Data state
  const [datasets, setDatasets] = useState([]);
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  
  // Chat state from custom hook
  const { messages, isLoading, sendMessage, addMessage } = useChat();

  // Simulated login (will be replaced with Firebase in Phase 2)
  const handleLogin = async () => {
    setAuthLoading(true);
    // Simulate login delay
    await new Promise(resolve => setTimeout(resolve, 1000));
    setUser({
      uid: 'demo-user-123',
      displayName: 'Demo User',
      email: 'demo@example.com',
      photoURL: null
    });
    setAuthLoading(false);
    
    // Add welcome message
    addMessage(
      "Hello! I'm CellChat, your AI assistant for scRNA-seq analysis. You can upload your data or ask me questions about single-cell RNA sequencing. What would you like to do?",
      'ai'
    );
  };

  const handleLogout = async () => {
    setUser(null);
  };

  // Handle file selection
  const handleFileSelect = async (file) => {
    console.log('File selected:', file);
    
    // Simulate upload progress
    setUploadProgress(0);
    
    for (let i = 0; i <= 100; i += 10) {
      await new Promise(resolve => setTimeout(resolve, 200));
      setUploadProgress(i);
    }
    
    // Add to uploaded files
    const newFile = {
      id: Date.now().toString(),
      name: file.name,
      size: file.size,
      uploadedAt: new Date()
    };
    
    setUploadedFiles(prev => [...prev, newFile]);
    setDatasets(prev => [...prev, { id: newFile.id, name: file.name }]);
    setUploadProgress(null);
    
    // Add message about the upload
    addMessage(
      `Great! I've received your file "${file.name}". Would you like me to run quality control on this dataset, or would you prefer to start with a different analysis?`,
      'ai'
    );
    
    // Switch to chat view
    setActiveTab('chat');
  };

  // Handle file from chat input
  const handleFileFromChat = (file) => {
    setActiveTab('upload');
    // Small delay to let the tab switch render
    setTimeout(() => handleFileSelect(file), 100);
  };

  // Render main content based on active tab and auth state
  const renderContent = () => {
    if (!user) {
      return (
        <div className="flex-1 flex items-center justify-center bg-gray-50 p-4">
          <LoginButton onLogin={handleLogin} isLoading={authLoading} />
        </div>
      );
    }

    switch (activeTab) {
      case 'upload':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50">
            <FileUpload 
              onFileSelect={handleFileSelect}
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
                  className="mt-2 text-primary-600 hover:text-primary-700 font-medium"
                >
                  Upload your first dataset →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {datasets.map((dataset) => (
                  <div 
                    key={dataset.id}
                    className="p-4 bg-white rounded-lg border border-gray-200 hover:border-primary-300 cursor-pointer"
                    onClick={() => setActiveTab('chat')}
                  >
                    <p className="font-medium text-gray-700">{dataset.name}</p>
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
            <p className="text-gray-500">Settings will be available soon.</p>
          </div>
        );
      
      case 'help':
        return (
          <div className="flex-1 overflow-y-auto bg-gray-50 p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Help</h2>
            <div className="prose prose-gray max-w-none">
              <h3>Getting Started</h3>
              <ol>
                <li>Upload your scRNA-seq data (.h5ad, .csv, or other supported formats)</li>
                <li>Ask CellChat to analyze your data</li>
                <li>View results including UMAP plots, marker genes, and more</li>
              </ol>
              
              <h3>Supported File Types</h3>
              <ul>
                <li><strong>.h5ad</strong> - AnnData format (recommended)</li>
                <li><strong>.csv/.tsv</strong> - Count matrices</li>
                <li><strong>.mtx</strong> - Market Exchange format</li>
              </ul>
              
              <h3>Example Questions</h3>
              <ul>
                <li>"Run quality control on my data"</li>
                <li>"Cluster my cells and show me a UMAP"</li>
                <li>"Find marker genes for cluster 0"</li>
                <li>"What cell types are in my dataset?"</li>
              </ul>
            </div>
          </div>
        );
      
      case 'chat':
      default:
        return (
          <>
            <ChatWindow messages={messages} isLoading={isLoading} />
            <MessageInput 
              onSend={sendMessage}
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

export default App;