import React, { useState, useMemo } from 'react';
import { ImageRecord } from '../types';
import { updateImage } from '../services/firebaseService';

interface KanbanBoardProps {
  tasks: ImageRecord[];
  onTaskClick: (task: ImageRecord) => void;
  onTaskUpdate: (task: ImageRecord) => void;
  users: Array<{ name: string }>;
}

type KanbanStatus = 'backlog' | 'waiting' | 'todo' | 'in_progress' | 'completed';

interface KanbanColumn {
  id: KanbanStatus;
  title: string;
  color: string;
  bgColor: string;
}

const COLUMNS: KanbanColumn[] = [
  { id: 'backlog', title: 'Huỷ', color: 'text-pink-700', bgColor: 'bg-pink-500' },
  { id: 'waiting', title: 'Chờ', color: 'text-orange-700', bgColor: 'bg-blue-400' },
  { id: 'todo', title: 'Cần thực hiện', color: 'text-blue-700', bgColor: 'bg-purple-500' },
  { id: 'in_progress', title: 'Đang tiến hành', color: 'text-yellow-700', bgColor: 'bg-teal-500' },
  { id: 'completed', title: 'Hoàn thành', color: 'text-green-700', bgColor: 'bg-green-500' },
];

// Helper function to calculate days remaining
const getDaysRemaining = (deadline?: number): number | null => {
  if (!deadline) return null;
  const now = new Date();
  const deadlineDate = new Date(deadline);
  const diffTime = deadlineDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

export const KanbanBoard: React.FC<KanbanBoardProps> = ({ tasks, onTaskClick, onTaskUpdate, users }) => {
  const [draggedTask, setDraggedTask] = useState<ImageRecord | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanStatus | null>(null);
  
  // Filter states
  const [filterDateFrom, setFilterDateFrom] = useState<string>('');
  const [filterDateTo, setFilterDateTo] = useState<string>('');
  const [filterDeadlineFrom, setFilterDeadlineFrom] = useState<string>('');
  const [filterDeadlineTo, setFilterDeadlineTo] = useState<string>('');
  const [filterAssignee, setFilterAssignee] = useState<string>('');
  const [filterProject, setFilterProject] = useState<string>('');

  // Get unique assignees from tasks
  const assignees = useMemo(() => {
    const assigneeSet = new Set<string>();
    tasks.forEach(task => {
      if (task.assignee) {
        assigneeSet.add(task.assignee);
      }
    });
    return Array.from(assigneeSet).sort();
  }, [tasks]);

  // Get unique projects from tasks
  const projects = useMemo(() => {
    const projectSet = new Set<string>();
    tasks.forEach(task => {
      const projectName = task.project || 'Chung';
      projectSet.add(projectName);
    });
    return Array.from(projectSet).sort();
  }, [tasks]);

  // Filter tasks
  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      // Filter by assigned date
      if (filterDateFrom && task.assignedDate) {
        const taskDate = new Date(task.assignedDate);
        const fromDate = new Date(filterDateFrom);
        fromDate.setHours(0, 0, 0, 0);
        if (taskDate < fromDate) return false;
      }
      if (filterDateTo && task.assignedDate) {
        const taskDate = new Date(task.assignedDate);
        const toDate = new Date(filterDateTo);
        toDate.setHours(23, 59, 59, 999);
        if (taskDate > toDate) return false;
      }
      
      // Filter by deadline
      if (filterDeadlineFrom && task.deadline) {
        const taskDeadline = new Date(task.deadline);
        const fromDate = new Date(filterDeadlineFrom);
        fromDate.setHours(0, 0, 0, 0);
        if (taskDeadline < fromDate) return false;
      }
      if (filterDeadlineTo && task.deadline) {
        const taskDeadline = new Date(task.deadline);
        const toDate = new Date(filterDeadlineTo);
        toDate.setHours(23, 59, 59, 999);
        if (taskDeadline > toDate) return false;
      }
      
      // Filter by assignee
      if (filterAssignee && task.assignee !== filterAssignee) {
        return false;
      }
      
      // Filter by project
      if (filterProject) {
        const taskProject = task.project || 'Chung';
        if (taskProject !== filterProject) {
          return false;
        }
      }
      
      return true;
    });
  }, [tasks, filterDateFrom, filterDateTo, filterDeadlineFrom, filterDeadlineTo, filterAssignee, filterProject]);

  // Map tasks to columns
  const tasksByColumn = useMemo(() => {
    const grouped: Record<KanbanStatus, ImageRecord[]> = {
      backlog: [],
      waiting: [],
      todo: [],
      in_progress: [],
      completed: [],
    };

    filteredTasks.forEach(task => {
      // Map old 'pending' status to 'todo' for backward compatibility
      let status: KanbanStatus = (task.status === 'pending' || !task.status) ? 'todo' : task.status as KanbanStatus;
      
      // If status is not a valid Kanban status, default to 'backlog'
      if (!['backlog', 'waiting', 'todo', 'in_progress', 'completed'].includes(status)) {
        status = 'backlog';
      }
      
      grouped[status].push(task);
    });

    return grouped;
  }, [filteredTasks]);

  const handleDragStart = (e: React.DragEvent, task: ImageRecord) => {
    setDraggedTask(task);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, columnId: KanbanStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(columnId);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = async (e: React.DragEvent, targetColumn: KanbanStatus) => {
    e.preventDefault();
    setDragOverColumn(null);

    if (!draggedTask) return;

    // Don't update if dropped in the same column
    const currentStatus = (draggedTask.status === 'pending' || !draggedTask.status) ? 'todo' : draggedTask.status as KanbanStatus;
    if (currentStatus === targetColumn) {
      setDraggedTask(null);
      return;
    }

    // Update task status
    const updatedTask: ImageRecord = {
      ...draggedTask,
      status: targetColumn,
    };

    // Update in Firebase
    if (updatedTask.id) {
      try {
        await updateImage(updatedTask.id, { status: targetColumn });
        onTaskUpdate(updatedTask);
      } catch (error) {
        console.error('Failed to update task status:', error);
      }
    }

    setDraggedTask(null);
  };

  const getTaskStatusBadge = (task: ImageRecord) => {
    // Extract status from task if available
    const statusText = task.status || 'todo';
    const statusMap: Record<string, string> = {
      'Theo dõi': 'bg-blue-100 text-blue-700',
      'Cần xem xét lại': 'bg-yellow-100 text-yellow-700',
      'Thảo luận thêm': 'bg-purple-100 text-purple-700',
    };
    
    // Try to find status in description or return default
    for (const [key, className] of Object.entries(statusMap)) {
      if (task.description?.includes(key)) {
        return { text: key, className };
      }
    }
    return null;
  };

  const resetFilters = () => {
    setFilterDateFrom('');
    setFilterDateTo('');
    setFilterDeadlineFrom('');
    setFilterDeadlineTo('');
    setFilterAssignee('');
    setFilterProject('');
  };

  const getInitials = (name: string): string => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  // Calculate user task counts
  const userTaskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    assignees.forEach(assignee => {
      counts[assignee] = filteredTasks.filter(t => t.assignee === assignee).length;
    });
    return counts;
  }, [filteredTasks, assignees]);

  return (
    <div className="flex-1 flex flex-col bg-gray-50">
      {/* Header with Color Tabs */}
      <div className="bg-gray-800 text-white px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Bảng công việc</h2>
          <div className="flex items-center gap-4">
            <button className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded transition-colors">
              + Thêm
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {COLUMNS.map((column) => {
            const columnTasks = tasksByColumn[column.id];
            return (
              <button
                key={column.id}
                className={`px-4 py-2 rounded-t-lg font-medium text-sm flex items-center gap-2 transition-colors ${
                  column.bgColor
                } text-white hover:opacity-90`}
              >
                <span>{column.title}</span>
                <span className="bg-white/20 px-2 py-0.5 rounded text-xs">
                  {columnTasks.length}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Lọc theo ngày bắt đầu:</span>
            <input
              type="date"
              value={filterDateFrom}
              onChange={(e) => setFilterDateFrom(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-gray-500">đến</span>
            <input
              type="date"
              value={filterDateTo}
              onChange={(e) => setFilterDateTo(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Lọc theo deadline:</span>
            <input
              type="date"
              value={filterDeadlineFrom}
              onChange={(e) => setFilterDeadlineFrom(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <span className="text-gray-500">đến</span>
            <input
              type="date"
              value={filterDeadlineTo}
              onChange={(e) => setFilterDeadlineTo(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Lọc theo nhân sự:</span>
            <select
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Tất cả</option>
              {assignees.map(assignee => (
                <option key={assignee} value={assignee}>{assignee}</option>
              ))}
            </select>
          </div>
          
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-700">Lọc theo dự án:</span>
            <select
              value={filterProject}
              onChange={(e) => setFilterProject(e.target.value)}
              className="border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Tất cả</option>
              {projects.map(project => (
                <option key={project} value={project}>{project}</option>
              ))}
            </select>
          </div>
          
          {(filterDateFrom || filterDateTo || filterDeadlineFrom || filterDeadlineTo || filterAssignee || filterProject) && (
            <button
              onClick={resetFilters}
              className="px-3 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 rounded text-sm transition-colors"
            >
              Đặt lại
            </button>
          )}
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto p-6 flex gap-4">
        <div className="flex gap-4 min-w-max h-full flex-1">
        {COLUMNS.map((column) => {
          const columnTasks = tasksByColumn[column.id];
          const isDragOver = dragOverColumn === column.id;

          return (
            <div
              key={column.id}
              className={`flex-shrink-0 w-80 flex flex-col ${isDragOver ? 'bg-gray-100' : ''} transition-colors`}
              onDragOver={(e) => handleDragOver(e, column.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, column.id)}
            >
              {/* Column Content */}
              <div className={`flex-1 ${column.bgColor} rounded-lg p-3 space-y-2 overflow-y-auto min-h-[500px] max-h-[calc(100vh-250px)]`}>
                {(() => {
                  // Group tasks by category
                  const groupedByCategory = columnTasks.reduce((acc, task) => {
                    const category = task.category || 'Khác';
                    if (!acc[category]) {
                      acc[category] = [];
                    }
                    acc[category].push(task);
                    return acc;
                  }, {} as Record<string, ImageRecord[]>);

                  const categories = Object.keys(groupedByCategory).sort();

                  if (categories.length === 0) {
                    return (
                      <div className="text-center text-gray-400 text-sm py-8">
                        Không có task
                      </div>
                    );
                  }

                  return categories.map((category) => (
                    <div key={category} className="space-y-1.5">
                      {/* Category Header */}
                      <div className="sticky top-0 bg-gray-200 px-2 py-1 rounded text-[10px] font-semibold text-gray-700 z-10">
                        {category} ({groupedByCategory[category].length})
                      </div>
                      
                      {/* Tasks in this category */}
                      {groupedByCategory[category].map((task) => {
                        const statusBadge = getTaskStatusBadge(task);
                        const daysRemaining = getDaysRemaining(task.deadline);
                        
                        return (
                          <div
                            key={task.id || task.timestamp}
                            draggable
                            onDragStart={(e) => handleDragStart(e, task)}
                            onClick={() => onTaskClick(task)}
                            className="bg-white rounded-lg p-3 shadow-sm hover:shadow-md transition-all cursor-pointer border border-gray-200"
                          >
                            {/* Task Title */}
                            <h3 className="font-semibold text-gray-800 text-sm mb-2 line-clamp-2 leading-tight">
                              {task.title}
                            </h3>

                            {/* Tags and Priority */}
                            <div className="flex items-center gap-1 mb-2 flex-wrap">
                              {statusBadge && (
                                <span className={`${statusBadge.className} text-[10px] px-2 py-0.5 rounded font-medium`}>
                                  {statusBadge.text}
                                </span>
                              )}
                              {task.category && (
                                <span className="bg-blue-100 text-blue-700 text-[10px] px-2 py-0.5 rounded font-medium">
                                  {task.category}
                                </span>
                              )}
                              {daysRemaining !== null && daysRemaining < 0 && (
                                <span className="bg-red-100 text-red-700 text-[10px] px-2 py-0.5 rounded font-medium">
                                  Urgent
                                </span>
                              )}
                            </div>

                            {/* Date and Days Remaining */}
                            {task.deadline && (
                              <div className="flex items-center gap-1 mb-2 text-xs text-gray-600">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span>Due: {new Date(task.deadline).toLocaleDateString('vi-VN')}</span>
                                {daysRemaining !== null && (
                                  <span className={`font-semibold ${
                                    daysRemaining < 0 
                                      ? 'text-red-600' 
                                      : daysRemaining <= 3 
                                        ? 'text-orange-600' 
                                        : 'text-green-600'
                                  }`}>
                                    ({daysRemaining < 0 ? `-${Math.abs(daysRemaining)}d` : `${daysRemaining}d`})
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Assignee Avatar */}
                            {task.assignee && (
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-700">
                                  {getInitials(task.assignee)}
                                </div>
                                <span className="text-xs text-gray-600">{task.assignee}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ));
                })()}
              </div>
            </div>
          );
        })}
        </div>

        {/* Right Sidebar - User Avatars */}
        <div className="w-16 bg-gray-800 rounded-lg p-3 flex flex-col gap-3 overflow-y-auto">
          {assignees.map(assignee => (
            <div key={assignee} className="flex flex-col items-center gap-1">
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-700">
                {getInitials(assignee)}
              </div>
              <span className="text-white text-xs font-semibold">{userTaskCounts[assignee] || 0}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

