// src/components/chat/Message.jsx
import { useState } from 'react';
import { Copy, Check, User, Bot } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { formatTime } from '../../utils/helpers';
import AnalysisResult from './AnalysisResult';

function Message({ message }) {
  const [copied, setCopied] = useState(false);
  const isUser = message.sender === 'user';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  // Extract image URLs from text
  const extractImageUrls = (text) => {
    const imageExtensions = /\.(png|jpg|jpeg|gif|webp)/i;
    const urlRegex = /(https?:\/\/[^\s\)]+)/g;
    const urls = text.match(urlRegex) || [];
    return urls.filter(url => imageExtensions.test(url));
  };

  // Remove image URLs from text for cleaner display
  const cleanTextForDisplay = (text) => {
    const imageUrls = extractImageUrls(text);
    let cleanedText = text;
    
    // Remove markdown image syntax ![...](...) 
    cleanedText = cleanedText.replace(/!\[([^\]]*)\]\([^\)]+\)/g, '');
    
    // Remove standalone image URLs and surrounding brackets/parentheses
    imageUrls.forEach(url => {
      // Remove [View...](url) pattern
      cleanedText = cleanedText.replace(new RegExp(`\\[([^\\]]+)\\]\\(${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'g'), '');
      // Remove standalone URLs
      cleanedText = cleanedText.replace(url, '');
    });
    
    // Clean up extra whitespace and empty parentheses
    cleanedText = cleanedText.replace(/\(\s*\)/g, '');
    cleanedText = cleanedText.replace(/\n\s*\n\s*\n/g, '\n\n');
    
    return cleanedText.trim();
  };

  const imageUrls = extractImageUrls(message.text || '');
  const displayText = imageUrls.length > 0 ? cleanTextForDisplay(message.text) : message.text;

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      {/* Avatar */}
      <div className={`
        w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0
        ${isUser ? 'bg-blue-500' : 'bg-gray-700'}
      `}>
        {isUser ? (
          <User className="w-5 h-5 text-white" />
        ) : (
          <Bot className="w-5 h-5 text-white" />
        )}
      </div>

      {/* Message content */}
      <div className={`
        max-w-[80%] rounded-2xl px-4 py-3
        ${isUser 
          ? 'bg-blue-500 text-white' 
          : 'bg-white border border-gray-200 text-gray-800'}
      `}>
        {/* Text content with Markdown */}
        {displayText && (
          <div className={`prose prose-sm max-w-none ${isUser ? 'prose-invert' : ''}`}>
            <ReactMarkdown
              components={{
                p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                h2: ({ children }) => <h2 className="text-lg font-bold mt-4 mb-2">{children}</h2>,
                h3: ({ children }) => <h3 className="text-base font-bold mt-3 mb-1">{children}</h3>,
                ul: ({ children }) => <ul className="list-disc list-inside mb-2 space-y-1">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal list-inside mb-2 space-y-1">{children}</ol>,
                li: ({ children }) => <li className="ml-2">{children}</li>,
                strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                a: ({ href, children }) => (
                  <a 
                    href={href} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className={`underline ${isUser ? 'text-blue-100' : 'text-blue-600 hover:text-blue-800'}`}
                  >
                    {children}
                  </a>
                ),
                code: ({ children }) => (
                  <code className={`px-1 py-0.5 rounded text-sm ${isUser ? 'bg-blue-600' : 'bg-gray-100'}`}>
                    {children}
                  </code>
                ),
                pre: ({ children }) => (
                  <pre className={`p-3 rounded-lg overflow-x-auto text-sm my-2 ${isUser ? 'bg-blue-600' : 'bg-gray-100'}`}>
                    {children}
                  </pre>
                ),
              }}
            >
              {displayText}
            </ReactMarkdown>
          </div>
        )}

        {/* Inline images extracted from text */}
        {imageUrls.length > 0 && (
          <div className="mt-3 space-y-3">
            {imageUrls.map((url, index) => (
              <div key={index} className="rounded-lg overflow-hidden border border-gray-200">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <img 
                    src={url} 
                    alt={`Analysis plot ${index + 1}`} 
                    className="w-full max-w-lg"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                </a>
              </div>
            ))}
          </div>
        )}

        {/* Analysis results */}
        {message.analysisResults && Object.keys(message.analysisResults).length > 0 && (
          <AnalysisResult result={message.analysisResults} />
        )}

        {/* Plot images from plotUrls array */}
        {message.plotUrls && message.plotUrls.length > 0 && (
          <div className="mt-3 space-y-3">
            {message.plotUrls.map((url, index) => (
              <div key={index} className="rounded-lg overflow-hidden border border-gray-200">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <img 
                    src={url} 
                    alt={`Plot ${index + 1}`} 
                    className="w-full max-w-lg"
                  />
                </a>
              </div>
            ))}
          </div>
        )}

        {/* Image if present */}
        {message.image && (
          <img 
            src={message.image} 
            alt="Uploaded" 
            className="mt-2 rounded-lg max-w-full"
          />
        )}

        {/* Timestamp and copy button */}
        <div className={`
          flex items-center gap-2 mt-2 text-xs
          ${isUser ? 'text-blue-100' : 'text-gray-400'}
        `}>
          <span>{formatTime(message.timestamp)}</span>
          
          {!isUser && (
            <button
              onClick={handleCopy}
              className="p-1 hover:bg-gray-100 rounded transition-colors"
              title="Copy message"
            >
              {copied ? (
                <Check className="w-3 h-3 text-green-500" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Message;