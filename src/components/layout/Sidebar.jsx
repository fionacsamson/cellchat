// src/components/layout/Sidebar.jsx
import { 
    X, 
    MessageSquare, 
    Upload, 
    Database, 
    Settings, 
    HelpCircle,
    History
  } from 'lucide-react';
  
  function Sidebar({ isOpen, onClose, activeTab, onTabChange, datasets }) {
    const menuItems = [
      { id: 'chat', label: 'Chat', icon: MessageSquare },
      { id: 'history', label: 'Chat History', icon: History },
      { id: 'upload', label: 'Upload Data', icon: Upload },
      { id: 'datasets', label: 'My Datasets', icon: Database, badge: datasets?.length || 0 },
      { id: 'settings', label: 'Settings', icon: Settings },
      { id: 'help', label: 'Help', icon: HelpCircle },
    ];
  
    return (
      <>
        {/* Overlay for mobile */}
        {isOpen && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 z-20 lg:hidden"
            onClick={onClose}
          />
        )}
  
        {/* Sidebar */}
        <aside className={`
          fixed lg:static inset-y-0 left-0 z-30
          w-64 bg-white border-r border-gray-200
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          flex flex-col
        `}>
          
          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onTabChange(item.id);
                    onClose();
                  }}
                  className={`
                    w-full flex items-center gap-3 px-3 py-2.5 rounded-lg
                    transition-colors text-left
                    ${isActive 
                      ? 'bg-blue-50 text-blue-600 font-medium' 
                      : 'text-gray-600 hover:bg-gray-100'}
                  `}
                >
                  <Icon className="w-5 h-5" />
                  <span className="flex-1">{item.label}</span>
                  {item.badge > 0 && (
                    <span className={`
                      px-2 py-0.5 text-xs rounded-full
                      ${isActive ? 'bg-blue-100 text-blue-600' : 'bg-gray-200 text-gray-600'}
                    `}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
  
          {/* Footer */}
          <div className="p-4 border-t border-gray-200">
            <p className="text-xs text-gray-400 text-center">
              CellChat v1.0 • AI-Powered scRNA-seq
            </p>
          </div>
        </aside>
      </>
    );
  }
  
  export default Sidebar;