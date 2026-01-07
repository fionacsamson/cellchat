import AnalysisResult from './AnalysisResult';
import { User, Bot, Copy, Check } from 'lucide-react';
import { useState } from 'react';
import { formatTime } from '../../utils/helpers';

function Message({ message }) {
  const [copied, setCopied] = useState(false);
  const isAI = message.sender === 'ai';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`flex gap-3 ${isAI ? '' : 'flex-row-reverse'}`}>
      {/* Avatar */}
      <div className={`
        flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center
        ${isAI ? 'bg-primary-100' : 'bg-gray-200'}
      `}>
        {isAI ? (
          <Bot className="w-5 h-5 text-primary-600" />
        ) : (
          <User className="w-5 h-5 text-gray-600" />
        )}
      </div>

      {/* Message content */}
      <div className={`flex flex-col max-w-[75%] ${isAI ? '' : 'items-end'}`}>
        <div className={`
          rounded-2xl px-4 py-2.5 
          ${isAI 
            ? 'bg-white border border-gray-200 rounded-tl-none' 
            : 'bg-primary-500 text-white rounded-tr-none'}
        `}>
          {/* Text content */}
          {message.text}

            {/* Analysis results */}
            {message.analysisResults && (
            <AnalysisResult result={message.analysisResults} />
            )}

            {/* Plot images */}
            {message.plotUrls && message.plotUrls.map((url, index) => (
            <img 
                key={index}
                src={url} 
                alt={`Analysis plot ${index + 1}`} 
                className="mt-2 rounded-lg max-w-full"
            />
            ))}

          {/* If there's analysis data */}
          {message.analysisData && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <pre className="text-xs text-gray-600 overflow-x-auto">
                {JSON.stringify(message.analysisData, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Message footer */}
        <div className={`flex items-center gap-2 mt-1 px-1 ${isAI ? '' : 'flex-row-reverse'}`}>
          <span className="text-xs text-gray-400">
            {formatTime(message.timestamp)}
          </span>
          
          {isAI && (
            <button 
              onClick={handleCopy}
              className="p-1 hover:bg-gray-100 rounded text-gray-400 hover:text-gray-600"
              title="Copy message"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-green-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Message;