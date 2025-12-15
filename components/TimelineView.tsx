import React, { useMemo, useState, useRef, useEffect } from 'react';
import { ImageRecord, User } from '../types';

interface TimelineViewProps {
    tasks: ImageRecord[];
    users: User[];
    onTaskClick: (task: ImageRecord) => void;
}

interface TimelineTask {
    task: ImageRecord;
    startDate: Date;
    endDate: Date;
    left: number; // Percentage from left
    width: number; // Percentage width
    color: string;
}

// Color mapping based on status - must match KanbanBoard colors
const getStatusColor = (status?: string): string => {
    switch (status) {
        case 'backlog':
            return 'bg-pink-500'; // Huỷ - pink
        case 'waiting':
            return 'bg-blue-400'; // Chờ - blue (light)
        case 'todo':
            return 'bg-purple-500'; // Cần thực hiện - purple
        case 'in_progress':
            return 'bg-teal-500'; // Đang tiến hành - teal
        case 'completed':
            return 'bg-green-500'; // Hoàn thành - green
        case 'pending':
            return 'bg-purple-500'; // Pending maps to todo (purple)
        default:
            return 'bg-purple-500'; // Default to todo color
    }
};

export const TimelineView: React.FC<TimelineViewProps> = ({ tasks, users, onTaskClick }) => {
    const [dateRange, setDateRange] = useState<{ start: Date; end: Date }>(() => {
        const now = new Date();
        const start = new Date(now);
        start.setDate(start.getDate() - 7);
        const end = new Date(now);
        end.setDate(end.getDate() + 14);
        return { start, end };
    });
    const [selectedTask, setSelectedTask] = useState<ImageRecord | null>(null);
    const [draggingTask, setDraggingTask] = useState<{ task: ImageRecord; startX: number } | null>(null);
    const [filterProject, setFilterProject] = useState<string>('');
    const [filterAssignee, setFilterAssignee] = useState<string>('');
    const timelineRef = useRef<HTMLDivElement>(null);

    // Get unique projects
    const projects = useMemo(() => {
        const projectSet = new Set<string>();
        tasks.forEach(task => {
            const projectName = task.project || 'Chung';
            projectSet.add(projectName);
        });
        return Array.from(projectSet).sort();
    }, [tasks]);

    // Get unique assignees
    const assignees = useMemo(() => {
        const assigneeSet = new Set<string>();
        tasks.forEach(task => {
            if (task.assignee) {
                assigneeSet.add(task.assignee);
            }
        });
        return Array.from(assigneeSet).sort();
    }, [tasks]);

    // Filter tasks by project and assignee
    const filteredTasks = useMemo(() => {
        let filtered = tasks;
        if (filterProject) {
            filtered = filtered.filter(task => (task.project || 'Chung') === filterProject);
        }
        if (filterAssignee) {
            filtered = filtered.filter(task => task.assignee === filterAssignee);
        }
        return filtered;
    }, [tasks, filterProject, filterAssignee]);

    // Generate date range - normalize to start of day
    const dates = useMemo(() => {
        const dates: Date[] = [];
        const current = new Date(dateRange.start);
        current.setHours(0, 0, 0, 0);
        const end = new Date(dateRange.end);
        end.setHours(0, 0, 0, 0);
        while (current <= end) {
            dates.push(new Date(current));
            current.setDate(current.getDate() + 1);
        }
        return dates;
    }, [dateRange]);

    // Calculate timeline tasks
    const timelineTasks = useMemo(() => {
        const timelineTasks: TimelineTask[] = [];
        
        filteredTasks.forEach((task) => {
            let startDate: Date;
            let endDate: Date;

            // Priority: Use assignedDate and deadline if both exist
            if (task.assignedDate && task.deadline) {
                // assignedDate and deadline are timestamps (numbers)
                startDate = new Date(task.assignedDate);
                endDate = new Date(task.deadline);
                // Ensure endDate is after startDate
                if (endDate < startDate) {
                    // Swap if deadline is before assignedDate
                    const temp = startDate;
                    startDate = endDate;
                    endDate = temp;
                }
            } else if (task.assignedDate) {
                // If only assignedDate, use duration to calculate endDate
                startDate = new Date(task.assignedDate);
                const taskDurationDays = task.duration 
                    ? (task.durationUnit === 'days' ? task.duration : Math.ceil(task.duration / 8))
                    : 1;
                endDate = new Date(startDate);
                endDate.setDate(endDate.getDate() + taskDurationDays - 1); // -1 because assignedDate is day 1
            } else if (task.deadline) {
                // If only deadline, calculate backwards from deadline
                endDate = new Date(task.deadline);
                const taskDurationDays = task.duration 
                    ? (task.durationUnit === 'days' ? task.duration : Math.ceil(task.duration / 8))
                    : 1;
                startDate = new Date(endDate);
                startDate.setDate(startDate.getDate() - (taskDurationDays - 1)); // -1 because deadline is last day
            } else {
                return; // Skip tasks without dates
            }

            // Normalize dates to start of day for accurate calculation
            const startOfStartDate = new Date(startDate);
            startOfStartDate.setHours(0, 0, 0, 0);
            // endDate should be the deadline day itself (inclusive)
            const startOfEndDate = new Date(endDate);
            startOfEndDate.setHours(0, 0, 0, 0);
            
            // Ensure startOfStartDate is before or equal to startOfEndDate
            if (startOfEndDate < startOfStartDate) {
                return; // Invalid date range, skip this task
            }
            
            const startOfRangeStart = new Date(dateRange.start);
            startOfRangeStart.setHours(0, 0, 0, 0);
            const startOfRangeEnd = new Date(dateRange.end);
            startOfRangeEnd.setHours(0, 0, 0, 0);

            // Only include tasks that overlap with date range
            if (startOfEndDate < startOfRangeStart || startOfStartDate > startOfRangeEnd) {
                return;
            }

            // Helper function to compare dates (year, month, day only)
            const isSameDate = (d1: Date, d2: Date): boolean => {
                return d1.getFullYear() === d2.getFullYear() &&
                       d1.getMonth() === d2.getMonth() &&
                       d1.getDate() === d2.getDate();
            };

            // Find the index of startDate and endDate in the dates array
            const startDateIndex = dates.findIndex(d => isSameDate(d, startOfStartDate));
            const endDateIndex = dates.findIndex(d => isSameDate(d, startOfEndDate));

            // If dates are not in range, calculate based on position
            let taskStartIndex: number;
            let taskEndIndex: number;

            if (startDateIndex >= 0) {
                taskStartIndex = startDateIndex;
            } else if (startOfStartDate < startOfRangeStart) {
                taskStartIndex = 0; // Task starts before range
            } else {
                return; // Task starts after range
            }

            if (endDateIndex >= 0) {
                taskEndIndex = endDateIndex;
            } else if (startOfEndDate > startOfRangeEnd) {
                taskEndIndex = dates.length - 1; // Task ends after range
            } else {
                return; // Task ends before range
            }

            // Calculate task duration in days (inclusive: end - start + 1)
            const taskDurationDays = taskEndIndex - taskStartIndex + 1;

            // Calculate position and width based on dates array
            // Each day takes equal width, so we divide by total days
            const totalDays = dates.length;
            const left = (taskStartIndex / totalDays) * 100;
            const width = (taskDurationDays / totalDays) * 100;

            // Use status-based color
            const status = task.status || 'todo';
            const color = getStatusColor(status);

            timelineTasks.push({
                task,
                startDate: startOfStartDate,
                endDate: startOfEndDate,
                left: left,
                width: width,
                color: color,
            });
        });

        return timelineTasks;
    }, [filteredTasks, dateRange]);

    const getInitials = (name: string): string => {
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    };

    const formatDate = (date: Date): string => {
        return date.toLocaleDateString('vi-VN', { day: 'numeric', month: 'short' });
    };

    const handleMouseDown = (e: React.MouseEvent, task: ImageRecord) => {
        e.stopPropagation();
        setDraggingTask({ task, startX: e.clientX });
    };

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            if (!draggingTask || !timelineRef.current) return;

            const rect = timelineRef.current.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const percentage = (x / rect.width) * 100;
            const daysOffset = Math.round((percentage / 100) * dates.length);
            const newStartDate = new Date(dateRange.start);
            newStartDate.setDate(newStartDate.getDate() + daysOffset);

            // Update task assignedDate
            const taskDuration = draggingTask.task.duration || 1;
            const durationDays = taskDuration * (draggingTask.task.durationUnit === 'days' ? 1 : 0.125);
            const newEndDate = new Date(newStartDate);
            newEndDate.setDate(newEndDate.getDate() + durationDays);

            // Update task (you might want to call onTaskUpdate here)
        };

        const handleMouseUp = () => {
            setDraggingTask(null);
        };

        if (draggingTask) {
            document.addEventListener('mousemove', handleMouseMove);
            document.addEventListener('mouseup', handleMouseUp);
            return () => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
            };
        }
    }, [draggingTask, dateRange, dates]);

    // Get today's date (normalized to start of day, local timezone)
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    // Helper function to compare dates
    const isSameDate = (d1: Date, d2: Date): boolean => {
        const d1Norm = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
        const d2Norm = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
        return d1Norm.getTime() === d2Norm.getTime();
    };
    
    const todayIndex = dates.findIndex(d => {
        const dNorm = new Date(d.getFullYear(), d.getMonth(), d.getDate());
        return dNorm.getTime() === today.getTime();
    });

    return (
        <div className="flex-1 flex flex-col bg-white">
            {/* Header */}
            <div className="border-b border-gray-200 p-4">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-gray-800">Timeline</h2>
                    <div className="flex items-center gap-2">
                        <select
                            value={filterProject}
                            onChange={(e) => setFilterProject(e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                            <option value="">Tất cả dự án</option>
                            {projects.map(project => (
                                <option key={project} value={project}>{project}</option>
                            ))}
                        </select>
                        <select
                            value={filterAssignee}
                            onChange={(e) => setFilterAssignee(e.target.value)}
                            className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        >
                            <option value="">Tất cả nhân sự</option>
                            {assignees.map(assignee => (
                                <option key={assignee} value={assignee}>{assignee}</option>
                            ))}
                        </select>
                        <button
                            onClick={() => {
                                const now = new Date();
                                const start = new Date(now);
                                start.setDate(start.getDate() - 7);
                                const end = new Date(now);
                                end.setDate(end.getDate() + 14);
                                setDateRange({ start, end });
                            }}
                            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded text-sm transition-colors"
                        >
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            {/* Timeline */}
            <div className="flex-1 overflow-auto p-6">
                <div className="relative" ref={timelineRef}>
                    {/* Date Header */}
                    <div className="sticky top-0 bg-white z-20 border-b border-gray-200 mb-4">
                        <div className="flex">
                            <div className="w-64 flex-shrink-0"></div>
                            <div className="flex-1 flex relative">
                                {dates.map((date, idx) => {
                                    const dateNormalized = new Date(date.getFullYear(), date.getMonth(), date.getDate());
                                    const isToday = dateNormalized.getTime() === today.getTime();
                                    return (
                                        <div
                                            key={idx}
                                            className="flex-1 border-r border-gray-200 px-2 py-2 text-center"
                                            style={{ minWidth: '80px' }}
                                        >
                                            <div className={`text-xs font-medium ${isToday ? 'text-blue-600' : 'text-gray-600'}`}>
                                                {date.toLocaleDateString('vi-VN', { weekday: 'short' })}
                                            </div>
                                            <div className={`text-sm font-bold ${isToday ? 'text-blue-600' : 'text-gray-800'}`}>
                                                {date.getDate()}/{date.getMonth() + 1}
                                            </div>
                                            {isToday && (
                                                <div className="text-[10px] text-blue-600 font-semibold">TODAY</div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Task Rows */}
                    <div className="space-y-2">
                        {timelineTasks.map((timelineTask, idx) => {
                            const assignees = timelineTask.task.assignee ? [timelineTask.task.assignee] : [];
                            return (
                                <div
                                    key={timelineTask.task.id || idx}
                                    className="flex items-center h-12 relative"
                                >
                                    {/* Task Info */}
                                    <div className="w-64 flex-shrink-0 pr-4">
                                        <div
                                            className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                                            onClick={() => onTaskClick(timelineTask.task)}
                                        >
                                            {assignees.length > 0 && (
                                                <div className="flex -space-x-2">
                                                    {assignees.slice(0, 2).map((assignee, i) => (
                                                        <div
                                                            key={i}
                                                            className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-xs font-semibold text-indigo-700 border-2 border-white"
                                                        >
                                                            {getInitials(assignee)}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <div className="text-sm font-medium text-gray-800 truncate">
                                                    {timelineTask.task.title}
                                                </div>
                                                {timelineTask.task.category && (
                                                    <div className="text-xs text-gray-500">{timelineTask.task.category}</div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Timeline Bar */}
                                    <div className="flex-1 relative h-full">
                                        <div className="absolute inset-0 flex">
                                            {dates.map((date, dateIdx) => (
                                                <div
                                                    key={dateIdx}
                                                    className="flex-1 border-r border-gray-100"
                                                    style={{ minWidth: '80px' }}
                                                />
                                            ))}
                                        </div>
                                        
                                        {/* Task Bar */}
                                        <div
                                            className={`absolute ${timelineTask.color} rounded px-2 py-1 text-white text-xs font-medium cursor-move hover:opacity-90 transition-opacity flex items-center gap-1 h-8 top-2`}
                                            style={{
                                                left: `${timelineTask.left}%`,
                                                width: `${Math.max(timelineTask.width, 2)}%`,
                                            }}
                                            onMouseDown={(e) => handleMouseDown(e, timelineTask.task)}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onTaskClick(timelineTask.task);
                                            }}
                                        >
                                            <span className="truncate">{timelineTask.task.title}</span>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {timelineTasks.length === 0 && (
                            <div className="text-center py-12 text-gray-500">
                                Không có task nào trong khoảng thời gian này.
                            </div>
                        )}
                    </div>

                    {/* Today Indicator Line - Vertical line marking today's date */}
                    {todayIndex >= 0 && (
                        <div
                            className="absolute top-0 bottom-0 w-0.5 bg-blue-500 z-10 pointer-events-none"
                            style={{
                                left: `${(todayIndex / dates.length) * 100}%`,
                                marginLeft: '256px', // Offset for task info column (w-64 = 256px)
                            }}
                            title={`Hôm nay: ${today.toLocaleDateString('vi-VN')}`}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

