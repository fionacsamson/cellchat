// src/components/chat/ChatHistory.jsx
import { useState } from 'react';
import { MessageSquare, Trash2, Plus, Loader2 } from 'lucide-react';
import { formatDate, formatTime } from '../../utils/helpers';

function ChatHistory({ 
  chats, 
  activeChatId, 
  onSelectChat, 
  onNewChat, 
  onDeleteChat,
  isLoading 
}) {
  const [deletingId, setDeletingId] = useState(null);

  const handleDelete = async (e, chatId) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this chat?')) {
      setDeletingId(chatId);
      try {
        await onDeleteChat(chatId);
      } finally {
        setDeletingId(null);
      }
    }
  };

  const formatChatDate = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    const now = new Date();
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return `Today at ${formatTime(date)}`;
    } else if (diffDays === 1) {
      return `Yesterday at ${formatTime(date)}`;
    } else if (diffDays < 7) {
      return date.toLocaleDateString('en-US', { weekday: 'long' });
    } else {
      return formatDate(date);
    }
  };

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-800">Chat History</h2>
        <button
          onClick={onNewChat}
          className="flex items-center gap-2 px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
        </div>
      ) : chats.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <MessageSquare className="w-12 h-12 mx-auto mb-3 text-gray-300" />
          <p>No chat history yet.</p>
          <p className="text-sm mt-1">Start a new conversation!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {chats.map((chat) => (
            <div
              key={chat.id}
              onClick={() => onSelectChat(chat.id)}
              className={`
                p-3 rounded-lg cursor-pointer transition-all
                ${activeChatId === chat.id 
                  ? 'bg-blue-50 border-2 border-blue-500' 
                  : 'bg-white border border-gray-200 hover:border-blue-300 hover:shadow-sm'}
              `}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <MessageSquare className={`w-4 h-4 flex-shrink-0 ${
                      activeChatId === chat.id ? 'text-blue-500' : 'text-gray-400'
                    }`} />
                    <p className="font-medium text-gray-800 truncate">
                      {chat.title || 'New Chat'}
                    </p>
                  </div>
                  <p className="text-xs text-gray-500 mt-1 ml-6">
                    {formatChatDate(chat.updatedAt)}
                  </p>
                  {chat.messages && chat.messages.length > 0 && (
                    <p className="text-sm text-gray-500 mt-1 ml-6 truncate">
                      {chat.messages.length} message{chat.messages.length !== 1 ? 's' : ''}
                    </p>
                  )}
                </div>
                <button
                  onClick={(e) => handleDelete(e, chat.id)}
                  disabled={deletingId === chat.id}
                  className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                  title="Delete chat"
                >
                  {deletingId === chat.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ChatHistory;