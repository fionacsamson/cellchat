import { Menu, Bell, User, LogOut } from 'lucide-react';

function Header({ user, onLogout, onMenuClick }) {
  return (
    <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
      {/* Left side - Menu button and Logo */}
      <div className="flex items-center gap-4">
        <button 
          onClick={onMenuClick}
          className="p-2 hover:bg-gray-100 rounded-lg lg:hidden"
        >
          <Menu className="w-5 h-5 text-gray-600" />
        </button>
        
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg flex items-center justify-center">
            <span className="text-white font-bold text-sm">CC</span>
          </div>
          <h1 className="text-xl font-semibold text-gray-800">CellChat</h1>
        </div>
      </div>

      {/* Right side - User info */}
      <div className="flex items-center gap-3">
        {user ? (
          <>
            <button className="p-2 hover:bg-gray-100 rounded-lg relative">
              <Bell className="w-5 h-5 text-gray-600" />
            </button>
            
            <div className="flex items-center gap-3 pl-3 border-l border-gray-200">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-gray-700">{user.displayName || 'User'}</p>
                <p className="text-xs text-gray-500">{user.email}</p>
              </div>
              
              {user.photoURL ? (
                <img 
                  src={user.photoURL} 
                  alt="Profile" 
                  className="w-9 h-9 rounded-full"
                />
              ) : (
                <div className="w-9 h-9 bg-primary-100 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 text-primary-600" />
                </div>
              )}
              
              <button 
                onClick={onLogout}
                className="p-2 hover:bg-gray-100 rounded-lg"
                title="Sign out"
              >
                <LogOut className="w-5 h-5 text-gray-600" />
              </button>
            </div>
          </>
        ) : (
          <div className="text-sm text-gray-500">Not signed in</div>
        )}
      </div>
    </header>
  );
}

export default Header;