import React, { useEffect, useState, useRef } from 'react';
import { User, Skill, UserSkill } from '../types';
import { fetchUsers, saveUser, deleteUser, updateUser } from '../services/firebaseService';

// Fetch skills from localStorage (same as SkillsManager)
const fetchSkills = async (): Promise<Skill[]> => {
    const stored = localStorage.getItem('skills');
    return stored ? JSON.parse(stored) : [];
};

export const PersonnelManager: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [skills, setSkills] = useState<Skill[]>([]);
    const [loading, setLoading] = useState(true);
    const [newName, setNewName] = useState('');
    const [newEmail, setNewEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newRole, setNewRole] = useState<string>('user');
    const [showRoleSuggestions, setShowRoleSuggestions] = useState(false);
    const [isAdding, setIsAdding] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [editingUserInfo, setEditingUserInfo] = useState<User | null>(null);
    const [editName, setEditName] = useState('');
    const [editEmail, setEditEmail] = useState('');
    const [editPassword, setEditPassword] = useState('');
    const [editRole, setEditRole] = useState<string>('user');
    const [showAddSkillDropdown, setShowAddSkillDropdown] = useState(false);
    const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
    const [editSkillLevel, setEditSkillLevel] = useState<number>(0);
    const [editSkillCompleted, setEditSkillCompleted] = useState<boolean>(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    
    const roleSuggestions = ['user', 'admin', 'Nhân viên', 'Quản trị viên (Admin)'];
    const rankOptions = ['Junior', 'Middle', 'Senior', 'Lead', 'Expert'];
    
    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowAddSkillDropdown(false);
            }
        };
        
        if (showAddSkillDropdown) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [showAddSkillDropdown]);

    const loadUsers = async () => {
        try {
            const data = await fetchUsers();
            // Remove duplicates by id or email
            const uniqueUsers = data.reduce((acc: User[], user: User) => {
                const exists = acc.find(u => 
                    (u.id && user.id && u.id === user.id) || 
                    u.email === user.email
                );
                if (!exists) {
                    acc.push(user);
                }
                return acc;
            }, []);
            setUsers(uniqueUsers);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const loadSkills = async () => {
        try {
            const data = await fetchSkills();
            setSkills(data);
        } catch (e) {
            console.error(e);
        }
    };

    useEffect(() => {
        loadUsers();
        loadSkills();
    }, []);

    const handleAddUser = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsAdding(true);
        try {
            const newUser: User = {
                name: newName,
                email: newEmail,
                password: newPassword,
                role: newRole
            };
            await saveUser(newUser);
            await loadUsers();
            setNewName('');
            setNewEmail('');
            setNewPassword('');
            setNewRole('user');
            setShowRoleSuggestions(false);
        } catch (e) {
            alert("Lỗi khi thêm người dùng");
        } finally {
            setIsAdding(false);
        }
    };

    const handleDeleteUser = async (id: string) => {
        if (!window.confirm("Bạn có chắc muốn xóa nhân sự này không?")) return;
        try {
            await deleteUser(id);
            setUsers(prev => prev.filter(u => u.id !== id));
        } catch (e) {
            alert("Lỗi khi xóa người dùng");
        }
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Quản lý Nhân sự</h2>
                    <p className="text-sm text-gray-500">Thêm và quản lý tài khoản truy cập</p>
                </div>
                <div className="bg-indigo-100 text-primary px-3 py-1 rounded-full text-xs font-bold">
                    {users.length} Thành viên
                </div>
            </div>

            {/* Add User Form */}
            <div className="p-6 bg-white border-b border-gray-100">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">Thêm nhân sự mới</h3>
                <form onSubmit={handleAddUser} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Họ tên</label>
                        <input 
                            type="text" required 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                            placeholder="Nhập tên..."
                            value={newName} onChange={e => setNewName(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                        <input 
                            type="email" required 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                            placeholder="email@company.com"
                            value={newEmail} onChange={e => setNewEmail(e.target.value)}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
                        <input 
                            type="text" required 
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none font-mono"
                            placeholder="Mật khẩu..."
                            value={newPassword} onChange={e => setNewPassword(e.target.value)}
                        />
                    </div>
                    <div className="relative">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Chức vụ</label>
                        <div className="relative">
                            <input
                                type="text"
                                list="role-options"
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none bg-white pr-8"
                                placeholder="Nhập hoặc chọn chức vụ..."
                            value={newRole}
                                onChange={(e) => {
                                    setNewRole(e.target.value);
                                    setShowRoleSuggestions(true);
                                }}
                                onFocus={() => setShowRoleSuggestions(true)}
                                onBlur={() => setTimeout(() => setShowRoleSuggestions(false), 200)}
                            />
                            <svg 
                                xmlns="http://www.w3.org/2000/svg" 
                                className="h-4 w-4 absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"
                                fill="none" 
                                viewBox="0 0 24 24" 
                                stroke="currentColor"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                            {showRoleSuggestions && (
                                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-40 overflow-y-auto">
                                    {roleSuggestions
                                        .filter(role => role.toLowerCase().includes(newRole.toLowerCase()) || newRole === '')
                                        .map((role, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => {
                                                    setNewRole(role);
                                                    setShowRoleSuggestions(false);
                                                }}
                                                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 transition-colors first:rounded-t-lg last:rounded-b-lg"
                                            >
                                                {role === 'user' ? 'Nhân viên' : role === 'admin' ? 'Quản trị viên (Admin)' : role}
                                            </button>
                                        ))}
                                </div>
                            )}
                        </div>
                        <datalist id="role-options">
                            <option value="user">Nhân viên</option>
                            <option value="admin">Quản trị viên (Admin)</option>
                        </datalist>
                    </div>
                    <button 
                        type="submit" 
                        disabled={isAdding}
                        className="bg-secondary hover:bg-emerald-600 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                        {isAdding ? "Đang thêm..." : (
                            <>
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                                </svg>
                                Thêm
                            </>
                        )}
                    </button>
                </form>
            </div>

            {/* Evaluation Table with Rank and Skills */}
            <div className="p-6 border-b border-gray-200 bg-gray-50">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Đánh giá năng lực</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse bg-white rounded-lg shadow-sm">
                        <thead>
                            <tr className="bg-gray-50 text-gray-600 text-xs uppercase tracking-wider border-b border-gray-200">
                                <th className="px-4 py-3 font-semibold">Thành viên</th>
                                <th className="px-4 py-3 font-semibold">Email</th>
                                <th className="px-4 py-3 font-semibold">Chức vụ</th>
                                <th className="px-4 py-3 font-semibold">Rank</th>
                                <th className="px-4 py-3 font-semibold">Rating</th>
                                <th className="px-4 py-3 font-semibold">Skills hoàn thành</th>
                                <th className="px-4 py-3 font-semibold text-right">Thao tác</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr><td colSpan={7} className="text-center py-8 text-gray-500">Đang tải...</td></tr>
                            ) : users.length === 0 ? (
                                <tr><td colSpan={7} className="text-center py-8 text-gray-500">Chưa có nhân sự nào.</td></tr>
                            ) : (
                                users
                                    .filter((user, index, self) => 
                                        index === self.findIndex(u => 
                                            (u.id && user.id && u.id === user.id) || 
                                            (!u.id && !user.id && u.email === user.email)
                                        )
                                    )
                                    .map(user => {
                                    const completedSkills = user.skills?.filter(s => s.completed) || [];
                                    const totalSkills = user.skills?.length || 0;
                                    const avgRating = user.rating || 0;
                                    
                                    return (
                                        <tr key={user.id || user.email || `user-${user.name}`} className="hover:bg-gray-50 transition-colors">
                                            <td className="px-4 py-3">
                                                <div 
                                                    className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
                                                    onClick={() => setEditingUser(user)}
                                                >
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${user.role === 'admin' ? 'bg-indigo-100 text-primary' : 'bg-gray-200 text-gray-600'}`}>
                                                        {user.name.charAt(0)}
                                                    </div>
                                                    <span className="font-medium text-gray-900 text-sm">{user.name}</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600 font-mono">{user.email}</td>
                                            <td className="px-4 py-3 text-sm">
                                                {user.role === 'admin' ? (
                                                    <span className="bg-indigo-100 text-indigo-700 px-2 py-1 rounded-full text-xs font-bold border border-indigo-200">Admin</span>
                                                ) : user.role === 'user' ? (
                                                    <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-medium border border-gray-200">Nhân viên</span>
                                                ) : (
                                                    <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-xs font-medium border border-blue-200">{user.role}</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <select
                                                    value={user.rank || ''}
                                                    onChange={async (e) => {
                                                        if (!user.id) {
                                                            alert('Không thể cập nhật: User chưa có ID');
                                                            return;
                                                        }
                                                        try {
                                                            await updateUser(user.id, { rank: e.target.value });
                                                            await loadUsers();
                                                        } catch (err) {
                                                            alert('Lỗi khi cập nhật rank');
                                                        }
                                                    }}
                                                    className="text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-primary outline-none"
                                                >
                                                    <option value="">Chưa đánh giá</option>
                                                    {rankOptions.map(rank => (
                                                        <option key={rank} value={rank}>{rank}</option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="number"
                                                        min="0"
                                                        max="10"
                                                        step="0.1"
                                                        value={avgRating}
                                                        onChange={async (e) => {
                                                            if (!user.id) {
                                                                alert('Không thể cập nhật: User chưa có ID');
                                                                return;
                                                            }
                                                            try {
                                                                await updateUser(user.id, { rating: parseFloat(e.target.value) || 0 });
                                                                await loadUsers();
                                                            } catch (err) {
                                                                alert('Lỗi khi cập nhật rating');
                                                            }
                                                        }}
                                                        className="w-16 text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-primary outline-none"
                                                    />
                                                    <span className="text-xs text-gray-500">/10</span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="text-sm font-semibold text-gray-700">
                                                    {completedSkills.length}/{totalSkills}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setEditingUserInfo(user);
                                                            setEditName(user.name || '');
                                                            setEditEmail(user.email || '');
                                                            setEditPassword(user.password || '');
                                                            setEditRole(user.role || 'user');
                                                        }}
                                                        className="text-blue-500 hover:text-blue-700 text-sm font-medium hover:bg-blue-50 px-3 py-1 rounded transition-colors"
                                                    >
                                                        Sửa
                                                    </button>
                                                    <button 
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (user.id) handleDeleteUser(user.id);
                                                        }}
                                                        className="text-red-500 hover:text-red-700 text-sm font-medium hover:bg-red-50 px-3 py-1 rounded transition-colors"
                                                    >
                                                        Xóa
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>


            {/* Edit User Skills Modal */}
            {editingUser && (
                <div 
                    className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            setEditingUser(null);
                            setShowAddSkillDropdown(false);
                        }
                    }}
                >
                    <div className="bg-white rounded-xl shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gradient-to-r from-indigo-50 to-blue-50">
                            <div>
                                <h3 className="text-xl font-bold text-gray-800">Quản lý Skills - {editingUser.name}</h3>
                                <p className="text-sm text-gray-600 mt-1">
                                    {editingUser.skills?.filter(s => s.completed).length || 0} skill hoàn thành / {editingUser.skills?.length || 0} skill đã thêm
                                </p>
                            </div>
                            <button
                                onClick={() => setEditingUser(null)}
                                className="text-gray-400 hover:text-gray-600 transition-colors"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wider">Skills</h4>
                                <div className="relative" ref={dropdownRef}>
                                    <button
                                        onClick={() => setShowAddSkillDropdown(!showAddSkillDropdown)}
                                        className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-lg transition-colors"
                                    >
                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                        </svg>
                                        Thêm Skill
                                    </button>
                                    
                                    {showAddSkillDropdown && (
                                        <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-lg shadow-lg z-10 max-h-60 overflow-y-auto">
                                            {skills
                                                .filter(skill => !editingUser.skills?.find(s => s.skillId === skill.id))
                                                .map(skill => (
                                                    <button
                                                        key={skill.id}
                                                        onClick={async () => {
                                                            if (!editingUser.id) {
                                                                alert('Không thể thêm: User chưa có ID');
                                                                return;
                                                            }
                                                            const updatedSkills = editingUser.skills || [];
                                                            updatedSkills.push({
                                                                skillId: skill.id!,
                                                                skillName: skill.name,
                                                                level: 0,
                                                                completed: false
                                                            });
                                                            try {
                                                                await updateUser(editingUser.id, { skills: updatedSkills });
                                                                await loadUsers();
                                                                setEditingUser({ ...editingUser, skills: updatedSkills });
                                                                setShowAddSkillDropdown(false);
                                                            } catch (err) {
                                                                alert('Lỗi khi thêm skill');
                                                            }
                                                        }}
                                                        className="w-full text-left px-4 py-2 hover:bg-gray-100 transition-colors border-b border-gray-100 last:border-b-0"
                                                    >
                                                        <div className="font-medium text-sm text-gray-800">{skill.name}</div>
                                                        {skill.category && (
                                                            <div className="text-xs text-gray-500">{skill.category}</div>
                                                        )}
                                                    </button>
                                                ))}
                                            {skills.filter(skill => !editingUser.skills?.find(s => s.skillId === skill.id)).length === 0 && (
                                                <div className="px-4 py-3 text-sm text-gray-500 text-center">
                                                    Đã thêm tất cả skills
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                            
                            {editingUser.skills && editingUser.skills.length === 0 ? (
                                <div className="text-center py-8 text-gray-500 border-2 border-dashed border-gray-200 rounded-lg">
                                    Chưa có skill nào. Click nút "Thêm Skill" để thêm.
                                </div>
                            ) : (
                                editingUser.skills?.map((userSkill, idx) => {
                                    const skill = skills.find(s => s.id === userSkill.skillId);
                                    if (!skill) return null;
                                    
                                    const isCompleted = userSkill.completed || false;
                                    const currentLevel = userSkill.level || 0;
                                    
                                    return (
                                        <div key={idx} className="border-2 rounded-lg p-4 transition-all border-blue-300 bg-blue-50">
                                            <div className="flex justify-between items-start mb-3">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h4 className="font-semibold text-gray-800">{skill.name}</h4>
                                                        {skill.category && (
                                                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{skill.category}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 ml-4">
                                                    <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={isCompleted}
                                                        onChange={async () => {
                                                            const updatedSkills = editingUser.skills || [];
                                                            const existingIndex = updatedSkills.findIndex(s => s.skillId === skill.id);
                                                            
                                                            if (existingIndex >= 0) {
                                                                updatedSkills[existingIndex] = {
                                                                    ...updatedSkills[existingIndex],
                                                                    completed: !isCompleted,
                                                                    completedDate: !isCompleted ? Date.now() : undefined
                                                                };
                                                            }
                                                            
                                                            if (!editingUser.id) {
                                                                alert('Không thể cập nhật: User chưa có ID');
                                                                return;
                                                            }
                                                            try {
                                                                await updateUser(editingUser.id, { skills: updatedSkills });
                                                                await loadUsers();
                                                                setEditingUser({ ...editingUser, skills: updatedSkills });
                                                            } catch (err) {
                                                                alert('Lỗi khi cập nhật skill');
                                                            }
                                                        }}
                                                        className="w-4 h-4 text-primary focus:ring-primary"
                                                    />
                                                    <span className="text-sm text-gray-700">Hoàn thành</span>
                                                </label>
                                                    <button
                                                        onClick={async (e) => {
                                                            e.stopPropagation();
                                                            if (!window.confirm(`Bạn có chắc muốn xóa skill "${skill.name}"?`)) {
                                                                return;
                                                            }
                                                            if (!editingUser.id) {
                                                                alert('Không thể xóa: User chưa có ID');
                                                                return;
                                                            }
                                                            const updatedSkills = editingUser.skills?.filter(s => s.skillId !== skill.id) || [];
                                                            try {
                                                                await updateUser(editingUser.id, { skills: updatedSkills });
                                                                await loadUsers();
                                                                setEditingUser({ ...editingUser, skills: updatedSkills });
                                                            } catch (err) {
                                                                alert('Lỗi khi xóa skill');
                                                            }
                                                        }}
                                                        className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded transition-colors"
                                                        title="Xóa skill"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            </div>
                                            {editingSkillId === skill.id ? (
                                                <div className="mt-3 pt-3 border-t border-gray-200 space-y-3 bg-yellow-50 p-3 rounded-lg">
                                                    <div>
                                                        <label className="block text-xs font-medium text-gray-700 mb-2">Mức độ hiện tại (0-10)</label>
                                                        <div className="flex items-center gap-3">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="10"
                                                                value={editSkillLevel}
                                                                onChange={(e) => setEditSkillLevel(parseInt(e.target.value) || 0)}
                                                                className="w-20 text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-primary outline-none"
                                                            />
                                                            <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                                                                <div
                                                                    className={`h-2.5 rounded-full transition-all ${
                                                                        editSkillLevel >= (skill.requiredLevel || 5) ? 'bg-green-500' : 'bg-primary'
                                                                    }`}
                                                                    style={{ width: `${(editSkillLevel / 10) * 100}%` }}
                                                                />
                                                            </div>
                                                            <div className="flex items-center gap-2 text-xs">
                                                                <span className="font-semibold text-gray-700">{editSkillLevel}/10</span>
                                                                <span className="text-gray-500">/</span>
                                                                <span className="text-gray-500">Yêu cầu: {skill.requiredLevel || 5}/10</span>
                                                            </div>
                                                        </div>
                                                        {editSkillLevel >= (skill.requiredLevel || 5) && (
                                                            <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                                </svg>
                                                                Đạt yêu cầu
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <label className="flex items-center gap-2 cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={editSkillCompleted}
                                                                onChange={(e) => setEditSkillCompleted(e.target.checked)}
                                                                className="w-4 h-4 text-primary focus:ring-primary"
                                                            />
                                                            <span className="text-sm text-gray-700">Đánh dấu hoàn thành</span>
                                                        </label>
                                                    </div>
                                                    <div className="flex gap-2 pt-2">
                                                        <button
                                                            onClick={async () => {
                                                                if (!editingUser.id) {
                                                                    alert('Không thể cập nhật: User chưa có ID');
                                                                    return;
                                                                }
                                                                const updatedSkills = editingUser.skills || [];
                                                                const existingIndex = updatedSkills.findIndex(s => s.skillId === skill.id);
                                                                
                                                                if (existingIndex >= 0) {
                                                                    updatedSkills[existingIndex] = {
                                                                        ...updatedSkills[existingIndex],
                                                                        level: editSkillLevel,
                                                                        completed: editSkillCompleted,
                                                                        completedDate: editSkillCompleted && !isCompleted ? Date.now() : updatedSkills[existingIndex].completedDate
                                                                    };
                                                                }
                                                                
                                                                try {
                                                                    await updateUser(editingUser.id, { skills: updatedSkills });
                                                                    await loadUsers();
                                                                    setEditingUser({ ...editingUser, skills: updatedSkills });
                                                                    setEditingSkillId(null);
                                                                } catch (err) {
                                                                    alert('Lỗi khi cập nhật skill');
                                                                }
                                                            }}
                                                            className="flex-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors font-medium"
                                                        >
                                                            Lưu
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setEditingSkillId(null);
                                                                setEditSkillLevel(currentLevel);
                                                                setEditSkillCompleted(isCompleted);
                                                            }}
                                                            className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors font-medium"
                                                        >
                                                            Hủy
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="mt-3 pt-3 border-t border-gray-200">
                                                    <label className="block text-xs font-medium text-gray-700 mb-2">Mức độ hiện tại (1-10)</label>
                                                    <div className="flex items-center gap-3">
                                                        <input
                                                            type="number"
                                                            min="0"
                                                            max="10"
                                                            value={currentLevel}
                                                            onChange={async (e) => {
                                                                const level = parseInt(e.target.value) || 0;
                                                                const updatedSkills = editingUser.skills || [];
                                                                const existingIndex = updatedSkills.findIndex(s => s.skillId === skill.id);
                                                                
                                                                if (existingIndex >= 0) {
                                                                    updatedSkills[existingIndex].level = level;
                                                                }
                                                                
                                                                if (!editingUser.id) {
                                                                    alert('Không thể cập nhật: User chưa có ID');
                                                                    return;
                                                                }
                                                                try {
                                                                    await updateUser(editingUser.id, { skills: updatedSkills });
                                                                    await loadUsers();
                                                                    setEditingUser({ ...editingUser, skills: updatedSkills });
                                                                } catch (err) {
                                                                    alert('Lỗi khi cập nhật level');
                                                                }
                                                            }}
                                                            className="w-20 text-sm border border-gray-300 rounded px-2 py-1 focus:ring-2 focus:ring-primary outline-none"
                                                        />
                                                        <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                                                            <div
                                                                className={`h-2.5 rounded-full transition-all ${
                                                                    currentLevel >= (skill.requiredLevel || 5) ? 'bg-green-500' : 'bg-primary'
                                                                }`}
                                                                style={{ width: `${(currentLevel / 10) * 100}%` }}
                                                            />
                                                        </div>
                                                        <div className="flex items-center gap-2 text-xs">
                                                            <span className="font-semibold text-gray-700">{currentLevel}/10</span>
                                                            <span className="text-gray-500">/</span>
                                                            <span className="text-gray-500">Yêu cầu: {skill.requiredLevel || 5}/10</span>
                                                        </div>
                                                    </div>
                                                    {currentLevel >= (skill.requiredLevel || 5) && (
                                                        <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                                                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                            </svg>
                                                            Đạt yêu cầu
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Edit User Info Modal */}
            {editingUserInfo && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full">
                        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                            <h3 className="text-xl font-bold text-gray-800">Sửa thông tin nhân sự</h3>
                            <button
                                onClick={() => {
                                    setEditingUserInfo(null);
                                    setEditName('');
                                    setEditEmail('');
                                    setEditPassword('');
                                    setEditRole('user');
                                }}
                                className="text-gray-400 hover:text-gray-600"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>
                        <form
                            onSubmit={async (e) => {
                                e.preventDefault();
                                if (!editingUserInfo.id) {
                                    alert('Không thể cập nhật: User chưa có ID');
                                    return;
                                }
                                try {
                                    await updateUser(editingUserInfo.id, {
                                        name: editName,
                                        email: editEmail,
                                        password: editPassword,
                                        role: editRole
                                    });
                                    await loadUsers();
                                    setEditingUserInfo(null);
                                    setEditName('');
                                    setEditEmail('');
                                    setEditPassword('');
                                    setEditRole('user');
                                } catch (err) {
                                    alert('Lỗi khi cập nhật thông tin');
                                }
                            }}
                            className="p-6 space-y-4"
                        >
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Họ tên</label>
                                <input
                                    type="text"
                                    required
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                                <input
                                    type="email"
                                    required
                                    value={editEmail}
                                    onChange={(e) => setEditEmail(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu</label>
                                <input
                                    type="text"
                                    required
                                    value={editPassword}
                                    onChange={(e) => setEditPassword(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none font-mono"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Chức vụ</label>
                                <input
                                    type="text"
                                    list="edit-role-options"
                                    value={editRole}
                                    onChange={(e) => setEditRole(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                />
                                <datalist id="edit-role-options">
                                    {roleSuggestions.map(role => (
                                        <option key={role} value={role} />
                                    ))}
                                </datalist>
                            </div>
                            <div className="flex gap-2 pt-4">
                                <button
                                    type="submit"
                                    className="flex-1 bg-primary text-white py-2 px-4 rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors"
                                >
                                    Cập nhật
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingUserInfo(null);
                                        setEditName('');
                                        setEditEmail('');
                                        setEditPassword('');
                                        setEditRole('user');
                                    }}
                                    className="flex-1 bg-gray-200 text-gray-700 py-2 px-4 rounded-lg text-sm font-semibold hover:bg-gray-300 transition-colors"
                                >
                                    Hủy
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};