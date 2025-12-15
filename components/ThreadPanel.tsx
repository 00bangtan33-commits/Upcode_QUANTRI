import React, { useState } from 'react';
import { ThreadComment, Reaction, User } from '../types';

interface ThreadPanelProps {
  threads: ThreadComment[];
  reactions: Reaction[];
  currentUser: User;
  users: User[];
  onAddComment: (text: string) => void;
  onAddReaction: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
}

const COMMON_EMOJIS = ['👍', '❤️', '😄', '🎉', '👏', '🔥', '💯', '✅'];

export const ThreadPanel: React.FC<ThreadPanelProps> = ({
  threads,
  reactions,
  currentUser,
  users,
  onAddComment,
  onAddReaction,
  onRemoveReaction
}) => {
  const [commentText, setCommentText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (commentText.trim()) {
      onAddComment(commentText.trim());
      setCommentText('');
    }
  };

  const getUserName = (userId: string) => {
    const user = users.find(u => u.id === userId);
    return user?.name || userId;
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'vừa xong';
    if (minutes < 60) return `${minutes} phút trước`;
    if (hours < 24) return `${hours} giờ trước`;
    if (days < 7) return `${days} ngày trước`;
    return date.toLocaleDateString('vi-VN');
  };

  const hasUserReacted = (reaction: Reaction) => {
    return reaction.users.includes(currentUser.id || '');
  };

  return (
    <div className="w-80 bg-white border-l border-gray-200 flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h3 className="font-semibold text-gray-800 mb-2">Threads & Reactions</h3>
        
        {/* Reactions */}
        {reactions.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {reactions.map((reaction, idx) => {
              const userReacted = hasUserReacted(reaction);
              return (
                <button
                  key={idx}
                  onClick={() => userReacted ? onRemoveReaction(reaction.emoji) : onAddReaction(reaction.emoji)}
                  className={`px-2 py-1 rounded border text-sm flex items-center gap-1 transition-colors ${
                    userReacted 
                      ? 'bg-blue-50 border-blue-300 text-blue-700' 
                      : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <span>{reaction.emoji}</span>
                  <span className="text-xs">{reaction.users.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Add Reaction Button */}
        <div className="relative">
          <button
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
          >
            <span>😀</span>
            <span>Thêm reaction</span>
          </button>
          {showEmojiPicker && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg p-2 z-10">
              <div className="grid grid-cols-4 gap-2">
                {COMMON_EMOJIS.map(emoji => (
                  <button
                    key={emoji}
                    onClick={() => {
                      onAddReaction(emoji);
                      setShowEmojiPicker(false);
                    }}
                    className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded text-lg"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Threads List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {threads.length === 0 ? (
          <div className="text-center text-gray-400 text-sm py-8">
            Chưa có bình luận nào
          </div>
        ) : (
          threads.map(thread => (
            <div key={thread.id} className="flex gap-3">
              <div className="w-8 h-8 rounded-full bg-[#611F69] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                {getUserName(thread.userId).charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-semibold text-sm text-gray-800">{getUserName(thread.userId)}</span>
                  <span className="text-xs text-gray-400">{formatTime(thread.timestamp)}</span>
                </div>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{thread.text}</p>
                {thread.reactions && thread.reactions.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {thread.reactions.map((reaction, idx) => (
                      <button
                        key={idx}
                        className="px-1.5 py-0.5 rounded border border-gray-200 bg-gray-50 text-xs flex items-center gap-1 hover:bg-gray-100"
                      >
                        <span>{reaction.emoji}</span>
                        <span>{reaction.users.length}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Comment Input */}
      <div className="p-4 border-t border-gray-200">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Thêm bình luận..."
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#1164A3] focus:border-transparent"
          />
          <button
            type="submit"
            disabled={!commentText.trim()}
            className="px-4 py-2 bg-[#1164A3] text-white rounded-lg text-sm font-medium hover:bg-[#0F4C81] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            Gửi
          </button>
        </form>
      </div>
    </div>
  );
};




