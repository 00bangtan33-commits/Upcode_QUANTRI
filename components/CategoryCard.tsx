import React from 'react';

interface CategoryCardProps {
  name: string;
  count: number;
  completedCount: number;
  thumbnail?: string;
  onClick: () => void;
  onEdit?: (name: string) => void;
  onDelete?: (name: string) => void;
}

export const CategoryCard: React.FC<CategoryCardProps> = ({ name, count, completedCount, thumbnail, onClick, onEdit, onDelete }) => {
  const percent = count > 0 ? Math.round((completedCount / count) * 100) : 0;

  return (
    <div 
      onClick={onClick}
      className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-row items-center gap-4 p-3"
    >
      {/* Thumbnail - Small on left */}
      <div className="w-16 h-16 bg-indigo-50 rounded-lg flex-shrink-0 relative overflow-hidden">
        {thumbnail ? (
           <>
            <img src={thumbnail} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
           </>
        ) : (
            <div className="w-full h-full flex items-center justify-center text-indigo-300">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
            </div>
        )}
      </div>

      {/* Content - Right side */}
      <div className="flex-1 min-w-0 flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
                <h3 className="font-bold text-gray-800 text-base truncate group-hover:text-primary transition-colors">{name}</h3>
                {count > 0 && percent === 100 && (
                    <span className="text-green-500 flex-shrink-0">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                    </span>
                )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500">
                <span>{count} tasks</span>
                <span>•</span>
                <span>Tiến độ: {percent}%</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-1.5 mt-2 max-w-[200px]">
                <div className={`h-1.5 rounded-full transition-all duration-500 ${percent === 100 ? 'bg-green-500' : 'bg-primary'}`} style={{ width: `${percent}%` }}></div>
            </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
            {/* Edit and Delete Buttons */}
            {(onEdit || onDelete) && (
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {onEdit && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onEdit(name);
                            }}
                            className="bg-blue-500 hover:bg-blue-600 text-white p-1.5 rounded-lg shadow-sm transition-colors"
                            title="Sửa hạng mục"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                        </button>
                    )}
                    {onDelete && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(name);
                            }}
                            className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-lg shadow-sm transition-colors"
                            title="Xóa hạng mục"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </button>
                    )}
                </div>
            )}
        </div>
      </div>
    </div>
  );
};