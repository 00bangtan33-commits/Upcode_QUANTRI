import React from 'react';
import { User } from '../types';

interface SidebarProps {
  currentUser: User;
  currentView: string;
  activeProject: string | null;
  projects: Array<{ name: string; count: number; completedCount: number }>;
  onNavigate: (view: string, project?: string | null) => void;
  onLogout: () => void;
  onProjectClick: (projectName: string) => void;
  onCreateProject?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  currentView,
  activeProject,
  projects,
  onNavigate,
  onLogout,
  onProjectClick,
  onCreateProject
}) => {
  if (!currentUser) {
    return null;
  }

  return (
    <div className="w-64 bg-[#350D36] text-white flex flex-col h-screen flex-shrink-0">
      {/* Workspace Header */}
      <div className="h-12 px-4 flex items-center border-b border-[#3F0E40] hover:bg-[#3F0E40] cursor-pointer transition-colors">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="w-8 h-8 rounded bg-[#611F69] flex items-center justify-center font-bold text-sm flex-shrink-0">
            {currentUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-sm truncate">ImageVault</div>
            <div className="text-xs text-[#D1D2D3] truncate">{currentUser.name}</div>
          </div>
        </div>
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#D1D2D3] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto">
        {/* Channels Section */}
        <div className="px-2 py-3">
          <div className="px-2 mb-1 flex items-center justify-between">
            <span className="text-xs font-bold text-[#D1D2D3] uppercase tracking-wider">Dự án</span>
            {onCreateProject && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onCreateProject();
                }}
                className="text-[#D1D2D3] hover:text-white transition-colors"
                title="Thêm dự án"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </button>
            )}
          </div>
          
          {/* All Projects */}
          <button
            onClick={() => onNavigate('projects_grid')}
            className={`w-full px-2 py-1.5 rounded text-sm flex items-center gap-2 hover:bg-[#3F0E40] transition-colors ${
              currentView === 'projects_grid' && !activeProject ? 'bg-[#1164A3] text-white' : 'text-[#D1D2D3]'
            }`}
          >
            <span className="text-[#D1D2D3]">#</span>
            <span className="flex-1 text-left truncate">Tất cả dự án</span>
          </button>

          {/* Project List */}
          {projects && projects.length > 0 ? (
            projects.map((project) => (
              <button
                key={project.name}
                onClick={() => onProjectClick(project.name)}
                className={`w-full px-2 py-1.5 rounded text-sm flex items-center gap-2 hover:bg-[#3F0E40] transition-colors group ${
                  activeProject === project.name ? 'bg-[#1164A3] text-white' : 'text-[#D1D2D3]'
                }`}
              >
                <span className="text-[#D1D2D3]">#</span>
                <span className="flex-1 text-left truncate">{project.name || 'Unnamed'}</span>
                {project.count > 0 && (
                  <span className="text-xs bg-[#611F69] px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                    {project.count}
                  </span>
                )}
              </button>
            ))
          ) : (
            <div className="px-2 py-2 text-xs text-[#D1D2D3] italic">Chưa có dự án nào</div>
          )}
        </div>

        {/* Direct Messages Section */}
        <div className="px-2 py-3 border-t border-[#3F0E40]">
          <div className="px-2 mb-1 flex items-center justify-between">
            <span className="text-xs font-bold text-[#D1D2D3] uppercase tracking-wider">Quản lý</span>
          </div>
          
          <button
            onClick={() => onNavigate('kanban')}
            className={`w-full px-2 py-1.5 rounded text-sm flex items-center gap-2 hover:bg-[#3F0E40] transition-colors ${
              currentView === 'kanban' ? 'bg-[#1164A3] text-white' : 'text-[#D1D2D3]'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
            </svg>
            <span className="flex-1 text-left">Bảng công việc</span>
          </button>

          {/* Timeline */}
          <button
            onClick={() => onNavigate('timeline')}
            className={`w-full px-2 py-1.5 rounded text-sm flex items-center gap-2 hover:bg-[#3F0E40] transition-colors ${
              currentView === 'timeline' ? 'bg-[#1164A3] text-white' : 'text-[#D1D2D3]'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <span className="flex-1 text-left">Timeline</span>
          </button>
          
          <button
            onClick={() => onNavigate('skills')}
            className={`w-full px-2 py-1.5 rounded text-sm flex items-center gap-2 hover:bg-[#3F0E40] transition-colors ${
              currentView === 'skills' ? 'bg-[#1164A3] text-white' : 'text-[#D1D2D3]'
            }`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            <span className="flex-1 text-left">Skills</span>
          </button>
          
          {currentUser.role === 'admin' && (
            <button
              onClick={() => onNavigate('personnel')}
              className={`w-full px-2 py-1.5 rounded text-sm flex items-center gap-2 hover:bg-[#3F0E40] transition-colors ${
                currentView === 'personnel' ? 'bg-[#1164A3] text-white' : 'text-[#D1D2D3]'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <span className="flex-1 text-left">Nhân sự</span>
            </button>
          )}
        </div>
      </div>

      {/* User Info Footer */}
      <div className="h-12 px-2 border-t border-[#3F0E40] flex items-center gap-2 hover:bg-[#3F0E40] transition-colors group">
        <div className="w-8 h-8 rounded bg-[#611F69] flex items-center justify-center font-bold text-sm flex-shrink-0">
          {currentUser.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium truncate">{currentUser.name}</div>
          {currentUser.role === 'admin' && (
            <div className="text-xs text-[#D1D2D3]">Admin</div>
          )}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onLogout}
            className="p-1 rounded hover:bg-[#611F69] transition-colors"
            title="Đăng xuất"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

