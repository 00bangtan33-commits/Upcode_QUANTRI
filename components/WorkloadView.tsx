import React, { useMemo, useState } from 'react';
import { ImageRecord, User } from '../types';

interface WorkloadViewProps {
    tasks: ImageRecord[];
    users: User[];
}

interface UserWorkload {
    user: User;
    notDone: number;
    done: number;
    totalHours: number;
    notDoneHours: number;
    doneHours: number;
    tasksWithoutEstimate: number;
    ready: ImageRecord[];
    inProgress: ImageRecord[];
    review: ImageRecord[];
}

const statusMap: Record<string, string> = {
    'waiting': 'READY',
    'todo': 'READY',
    'in_progress': 'IN PROGRESS',
    'completed': 'DONE',
    'backlog': 'READY',
    'pending': 'READY'
};

export const WorkloadView: React.FC<WorkloadViewProps> = ({ tasks, users }) => {
    const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
    const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());

    const userWorkloads = useMemo(() => {
        const workloads: UserWorkload[] = users.map(user => {
            const userTasks = tasks.filter(task => task.assignee === user.name || task.assignee === user.email);
            
            const notDone = userTasks.filter(t => t.status !== 'completed').length;
            const done = userTasks.filter(t => t.status === 'completed').length;
            
            let totalHours = 0;
            let notDoneHours = 0;
            let doneHours = 0;
            let tasksWithoutEstimate = 0;

            userTasks.forEach(task => {
                const hours = task.duration 
                    ? (task.durationUnit === 'days' ? task.duration * 8 : task.duration)
                    : 0;
                
                if (!task.duration) {
                    tasksWithoutEstimate++;
                } else {
                    totalHours += hours;
                    if (task.status === 'completed') {
                        doneHours += hours;
                    } else {
                        notDoneHours += hours;
                    }
                }
            });

            const ready = userTasks.filter(t => 
                t.status === 'waiting' || t.status === 'todo' || t.status === 'backlog' || t.status === 'pending' || !t.status
            );
            const inProgress = userTasks.filter(t => t.status === 'in_progress');
            const review = userTasks.filter(t => t.status === 'waiting' && t.description?.includes('review'));

            return {
                user,
                notDone,
                done,
                totalHours,
                notDoneHours,
                doneHours,
                tasksWithoutEstimate,
                ready,
                inProgress,
                review
            };
        }).filter(w => w.notDone > 0 || w.done > 0);

        return workloads.sort((a, b) => (b.notDone + b.done) - (a.notDone + a.done));
    }, [tasks, users]);

    const maxWorkload = useMemo(() => {
        return Math.max(...userWorkloads.map(w => w.totalHours), 1);
    }, [userWorkloads]);

    const toggleUser = (userId: string) => {
        const newExpanded = new Set(expandedUsers);
        if (newExpanded.has(userId)) {
            newExpanded.delete(userId);
        } else {
            newExpanded.add(userId);
        }
        setExpandedUsers(newExpanded);
    };

    const toggleSection = (key: string) => {
        const newExpanded = new Set(expandedSections);
        if (newExpanded.has(key)) {
            newExpanded.delete(key);
        } else {
            newExpanded.add(key);
        }
        setExpandedSections(newExpanded);
    };

    const formatHours = (hours: number): string => {
        const days = Math.floor(hours / 8);
        const remainingHours = Math.floor(hours % 8);
        if (days > 0) {
            return `${days}d ${remainingHours}h`;
        }
        return `${remainingHours}h`;
    };

    const getInitials = (name: string): string => {
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    };

    const getProgressPercentage = (notDone: number, done: number): number => {
        const total = notDone + done;
        return total > 0 ? Math.round((done / total) * 100) : 0;
    };

    return (
        <div className="p-6 space-y-6">
            <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-800">Workload</h2>
            </div>

            {/* Workload Chart */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                <h3 className="text-lg font-semibold text-gray-800 mb-4">Workload</h3>
                <div className="flex items-end gap-3 h-48 mb-4">
                    {userWorkloads.map((workload, idx) => {
                        const height = (workload.totalHours / maxWorkload) * 100;
                        return (
                            <div key={workload.user.id || workload.user.email} className="flex-1 flex flex-col items-center">
                                <div className="relative w-full h-full flex items-end">
                                    <div 
                                        className="w-full bg-green-500 rounded-t transition-all hover:bg-green-600"
                                        style={{ height: `${Math.max(height, 5)}%` }}
                                        title={`${workload.user.name}: ${formatHours(workload.totalHours)}`}
                                    />
                                    <div 
                                        className="absolute top-0 left-0 right-0 h-1 bg-gray-400"
                                        style={{ top: '80%' }}
                                    />
                                </div>
                                <div className="mt-2 w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-xs font-semibold text-gray-600">
                                    {getInitials(workload.user.name)}
                                </div>
                            </div>
                        );
                    })}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    {userWorkloads.map(workload => (
                        <div key={workload.user.id || workload.user.email} className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-semibold text-gray-600">
                                {getInitials(workload.user.name)}
                            </div>
                            <span className="text-sm text-gray-600">{workload.user.name}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* User Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {userWorkloads.map(workload => {
                    const userId = workload.user.id || workload.user.email || '';
                    const isExpanded = expandedUsers.has(userId);
                    const progress = getProgressPercentage(workload.notDone, workload.done);
                    const totalTasks = workload.notDone + workload.done;

                    return (
                        <div key={userId} className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                            {/* User Header */}
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center font-semibold text-indigo-700">
                                    {getInitials(workload.user.name)}
                                </div>
                                <div className="flex-1">
                                    <h4 className="font-semibold text-gray-800">{workload.user.name}</h4>
                                </div>
                            </div>

                            {/* Task Summary */}
                            <div className="mb-3">
                                <div className="text-sm text-gray-600 mb-1">
                                    <span className="font-semibold">{workload.notDone}</span> Not done,{' '}
                                    <span className="font-semibold">{workload.done}</span> Done
                                </div>
                                
                                {/* Circular Progress */}
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="relative w-12 h-12">
                                        <svg className="transform -rotate-90 w-12 h-12">
                                            <circle
                                                cx="24"
                                                cy="24"
                                                r="20"
                                                stroke="currentColor"
                                                strokeWidth="4"
                                                fill="none"
                                                className="text-gray-200"
                                            />
                                            <circle
                                                cx="24"
                                                cy="24"
                                                r="20"
                                                stroke="currentColor"
                                                strokeWidth="4"
                                                fill="none"
                                                strokeDasharray={`${2 * Math.PI * 20}`}
                                                strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
                                                className="text-green-500"
                                            />
                                        </svg>
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <span className="text-xs font-semibold text-gray-700">{progress}%</span>
                                        </div>
                                    </div>
                                    
                                    {/* Horizontal Progress Bar */}
                                    <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                                        <div className="h-full flex">
                                            <div 
                                                className="bg-purple-500"
                                                style={{ width: `${(workload.notDone / totalTasks) * 100}%` }}
                                            />
                                            <div 
                                                className="bg-yellow-500"
                                                style={{ width: `${(workload.done / totalTasks) * 100}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Time Estimates */}
                            <div className="mb-3 text-sm">
                                <div className="text-gray-600">
                                    <span className="font-semibold">{formatHours(workload.notDoneHours)}</span> Not done,{' '}
                                    <span className="font-semibold">{formatHours(workload.doneHours)}</span> Done
                                </div>
                                <div className="mt-1 inline-flex items-center gap-1 bg-indigo-100 text-indigo-700 px-2 py-1 rounded text-xs font-semibold">
                                    {Math.round(workload.totalHours)}H
                                </div>
                            </div>

                            {/* Warning for tasks without estimate */}
                            {workload.tasksWithoutEstimate > 0 && (
                                <div className="mb-3 flex items-center gap-1 text-amber-600 text-xs">
                                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                                    </svg>
                                    <span>{workload.tasksWithoutEstimate} tasks without estimate</span>
                                </div>
                            )}

                            {/* Expandable Sections */}
                            <div className="space-y-1">
                                {workload.ready.length > 0 && (
                                    <div>
                                        <button
                                            onClick={() => toggleSection(`${userId}-ready`)}
                                            className="w-full flex items-center justify-between text-left text-sm font-medium text-gray-700 hover:bg-gray-50 p-2 rounded"
                                        >
                                            <span>
                                                {expandedSections.has(`${userId}-ready`) ? '✓' : '▲'} READY ({workload.ready.length})
                                            </span>
                                            <svg 
                                                className={`w-4 h-4 transition-transform ${expandedSections.has(`${userId}-ready`) ? 'rotate-180' : ''}`}
                                                fill="none" 
                                                viewBox="0 0 24 24" 
                                                stroke="currentColor"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {expandedSections.has(`${userId}-ready`) && (
                                            <div className="pl-4 space-y-1 mt-1">
                                                {workload.ready.slice(0, 5).map(task => (
                                                    <div key={task.id} className="text-xs text-gray-600 py-1">
                                                        {task.title} {task.duration ? `${task.duration}${task.durationUnit === 'days' ? 'd' : 'h'}` : ''}
                                                    </div>
                                                ))}
                                                {workload.ready.length > 5 && (
                                                    <div className="text-xs text-gray-400">+{workload.ready.length - 5} more</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {workload.inProgress.length > 0 && (
                                    <div>
                                        <button
                                            onClick={() => toggleSection(`${userId}-inprogress`)}
                                            className="w-full flex items-center justify-between text-left text-sm font-medium text-gray-700 hover:bg-gray-50 p-2 rounded"
                                        >
                                            <span>
                                                {expandedSections.has(`${userId}-inprogress`) ? '✓' : '▲'} IN PROGRESS ({workload.inProgress.length})
                                            </span>
                                            <svg 
                                                className={`w-4 h-4 transition-transform ${expandedSections.has(`${userId}-inprogress`) ? 'rotate-180' : ''}`}
                                                fill="none" 
                                                viewBox="0 0 24 24" 
                                                stroke="currentColor"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {expandedSections.has(`${userId}-inprogress`) && (
                                            <div className="pl-4 space-y-1 mt-1">
                                                {workload.inProgress.slice(0, 5).map(task => (
                                                    <div key={task.id} className="text-xs text-gray-600 py-1">
                                                        {task.title} {task.duration ? `${task.duration}${task.durationUnit === 'days' ? 'd' : 'h'}` : ''}
                                                    </div>
                                                ))}
                                                {workload.inProgress.length > 5 && (
                                                    <div className="text-xs text-gray-400">+{workload.inProgress.length - 5} more</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {workload.review.length > 0 && (
                                    <div>
                                        <button
                                            onClick={() => toggleSection(`${userId}-review`)}
                                            className="w-full flex items-center justify-between text-left text-sm font-medium text-gray-700 hover:bg-gray-50 p-2 rounded"
                                        >
                                            <span>
                                                {expandedSections.has(`${userId}-review`) ? '✓' : '▲'} REVIEW ({workload.review.length})
                                            </span>
                                            <svg 
                                                className={`w-4 h-4 transition-transform ${expandedSections.has(`${userId}-review`) ? 'rotate-180' : ''}`}
                                                fill="none" 
                                                viewBox="0 0 24 24" 
                                                stroke="currentColor"
                                            >
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </button>
                                        {expandedSections.has(`${userId}-review`) && (
                                            <div className="pl-4 space-y-1 mt-1">
                                                {workload.review.slice(0, 5).map(task => (
                                                    <div key={task.id} className="text-xs text-gray-600 py-1">
                                                        {task.title} {task.duration ? `${task.duration}${task.durationUnit === 'days' ? 'd' : 'h'}` : ''}
                                                    </div>
                                                ))}
                                                {workload.review.length > 5 && (
                                                    <div className="text-xs text-gray-400">+{workload.review.length - 5} more</div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {userWorkloads.length === 0 && (
                <div className="text-center py-12 text-gray-500">
                    Chưa có công việc nào được phân bổ cho nhân sự.
                </div>
            )}
        </div>
    );
};



