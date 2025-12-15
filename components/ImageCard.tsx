import React from 'react';
import { ImageRecord } from '../types';

interface ImageCardProps {
  record: ImageRecord;
  onDelete: (id: string) => void;
  onClick: (record: ImageRecord) => void;
  variant?: 'grid' | 'list';
}

export const ImageCard: React.FC<ImageCardProps> = ({ record, onDelete, onClick, variant = 'list' }) => {
  if (variant === 'list') {
    return (
      <div 
        onClick={() => onClick(record)}
        className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300 flex flex-row group cursor-pointer"
      >
        {/* Image on the left */}
        <div className="relative w-32 h-32 flex-shrink-0 overflow-hidden bg-gray-100">
          <img 
            src={record.base64} 
            alt={record.title} 
            className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500" 
            loading="lazy"
          />
          <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button 
              onClick={(e) => {
                  e.stopPropagation();
                  if (record.id) onDelete(record.id);
              }}
              className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-sm transition-colors"
              title="Delete Image"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </button>
          </div>
          <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
              {record.project && (
                  <span className="bg-indigo-600/80 backdrop-blur-md text-white text-[9px] px-1.5 py-0.5 rounded-md font-bold border border-white/20">
                      {record.project}
                  </span>
              )}
          </div>
        </div>
        
        {/* Content on the right */}
        <div className="p-4 flex flex-col flex-grow min-w-0">
          <div className="flex items-start justify-between gap-3 mb-2">
            <h3 className="font-semibold text-gray-800 line-clamp-1 group-hover:text-primary transition-colors flex-1">{record.title}</h3>
            <div className="flex items-center gap-2 flex-shrink-0">
              {record.status && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onClick(record);
                  }}
                  className={`px-2 py-0.5 rounded text-xs font-bold transition-colors hover:opacity-80 ${record.status === 'completed' ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'}`}
                  title="Click để xem lại nội dung"
                >
                  {record.status === 'completed' ? (
                    <span className="flex items-center gap-1">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      Hoàn thành
                    </span>
                  ) : (
                    'Đang chờ'
                  )}
                </button>
              )}
            </div>
          </div>
          
          <p className="text-gray-500 text-sm mb-3 line-clamp-2 flex-grow">{record.description || 'Không có mô tả'}</p>
          
          <div className="flex items-center gap-4 flex-wrap text-xs text-gray-500">
            {record.assignee && (
              <div className="flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span className="font-medium text-gray-700">{record.assignee}</span>
              </div>
            )}
            
            {record.deadline && (
              <div className="flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>{new Date(record.deadline).toLocaleDateString('vi-VN')}</span>
              </div>
            )}
            
            <div className="flex items-center gap-1.5 ml-auto">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{new Date(record.timestamp).toLocaleDateString('vi-VN')}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Grid variant (original)
  return (
    <div 
      onClick={() => onClick(record)}
      className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-xl hover:translate-y-[-2px] transition-all duration-300 flex flex-col group cursor-pointer"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-gray-100">
        <img 
          src={record.base64} 
          alt={record.title} 
          className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500" 
          loading="lazy"
        />
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={(e) => {
                e.stopPropagation();
                if (record.id) onDelete(record.id);
            }}
            className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full shadow-sm transition-colors"
            title="Delete Image"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
          </button>
        </div>
        <div className="absolute top-2 left-2 flex flex-col gap-1 items-start">
            {record.project && (
                <span className="bg-indigo-600/80 backdrop-blur-md text-white text-[10px] px-2 py-0.5 rounded-md font-bold border border-white/20">
                    {record.project}
                </span>
            )}
            {record.assignee && (
                <span className="bg-blue-600/80 backdrop-blur-md text-white text-[10px] px-2 py-0.5 rounded-md font-bold border border-white/20 flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    {record.assignee}
                </span>
            )}
        </div>
      </div>
      <div className="p-4 flex flex-col flex-grow">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="font-semibold text-gray-800 line-clamp-1 group-hover:text-primary transition-colors flex-1">{record.title}</h3>
          {record.status && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClick(record);
              }}
              className={`px-2 py-0.5 rounded text-xs font-bold transition-colors hover:opacity-80 flex-shrink-0 ${record.status === 'completed' ? 'bg-green-100 text-green-700 hover:bg-green-200' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'}`}
              title="Click để xem lại nội dung"
            >
              {record.status === 'completed' ? (
                <span className="flex items-center gap-1">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Hoàn thành
                </span>
              ) : (
                'Đang chờ'
              )}
            </button>
          )}
        </div>
        <p className="text-gray-500 text-xs mb-3 flex-grow line-clamp-2">{record.description}</p>
        <div className="pt-3 border-t border-gray-50 flex justify-between items-center">
            <span className="text-xs text-gray-400">
                {new Date(record.timestamp).toLocaleDateString()}
            </span>
            <span className="text-xs font-medium text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                Xem chi tiết &rarr;
            </span>
        </div>
      </div>
    </div>
  );
};