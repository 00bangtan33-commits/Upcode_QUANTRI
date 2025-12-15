import React, { useEffect, useState } from 'react';
import { Skill } from '../types';
import { fetchUsers, saveUser } from '../services/firebaseService';

// Mock Firebase service for skills - you'll need to implement this
const fetchSkills = async (): Promise<Skill[]> => {
    // TODO: Implement Firebase fetch
    const stored = localStorage.getItem('skills');
    return stored ? JSON.parse(stored) : [];
};

const saveSkill = async (skill: Skill): Promise<void> => {
    // TODO: Implement Firebase save
    const skills = await fetchSkills();
    if (skill.id) {
        const index = skills.findIndex(s => s.id === skill.id);
        if (index >= 0) {
            skills[index] = skill;
        }
    } else {
        skill.id = Date.now().toString();
        skills.push(skill);
    }
    localStorage.setItem('skills', JSON.stringify(skills));
};

const deleteSkill = async (id: string): Promise<void> => {
    // TODO: Implement Firebase delete
    const skills = await fetchSkills();
    const filtered = skills.filter(s => s.id !== id);
    localStorage.setItem('skills', JSON.stringify(filtered));
};

export const SkillsManager: React.FC = () => {
    const [skills, setSkills] = useState<Skill[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAdding, setIsAdding] = useState(false);
    const [editingSkill, setEditingSkill] = useState<Skill | null>(null);
    
    const [newSkillName, setNewSkillName] = useState('');
    const [newSkillDescription, setNewSkillDescription] = useState('');
    const [newSkillCategory, setNewSkillCategory] = useState('');
    const [newSkillLevel, setNewSkillLevel] = useState<string>('5');

    const categories = ['Frontend', 'Backend', 'Fullstack', 'DevOps', 'Design', 'Testing', 'Management', 'Other'];

    const loadSkills = async () => {
        try {
            const data = await fetchSkills();
            setSkills(data);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSkills();
    }, []);

    const handleAddSkill = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsAdding(true);
        try {
            const newSkill: Skill = {
                name: newSkillName,
                description: newSkillDescription,
                category: newSkillCategory || undefined,
                requiredLevel: parseInt(newSkillLevel) || 5
            };
            await saveSkill(newSkill);
            await loadSkills();
            setNewSkillName('');
            setNewSkillDescription('');
            setNewSkillCategory('');
            setNewSkillLevel('5');
        } catch (e) {
            alert("Lỗi khi thêm skill");
        } finally {
            setIsAdding(false);
        }
    };

    const handleEditSkill = (skill: Skill) => {
        setEditingSkill(skill);
        setNewSkillName(skill.name);
        setNewSkillDescription(skill.description || '');
        setNewSkillCategory(skill.category || '');
        setNewSkillLevel((skill.requiredLevel || 5).toString());
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingSkill) return;
        setIsAdding(true);
        try {
            const updatedSkill: Skill = {
                ...editingSkill,
                name: newSkillName,
                description: newSkillDescription,
                category: newSkillCategory || undefined,
                requiredLevel: parseInt(newSkillLevel) || 5
            };
            await saveSkill(updatedSkill);
            await loadSkills();
            setEditingSkill(null);
            setNewSkillName('');
            setNewSkillDescription('');
            setNewSkillCategory('');
            setNewSkillLevel('5');
        } catch (e) {
            alert("Lỗi khi cập nhật skill");
        } finally {
            setIsAdding(false);
        }
    };

    const handleCancelEdit = () => {
        setEditingSkill(null);
        setNewSkillName('');
        setNewSkillDescription('');
        setNewSkillCategory('');
        setNewSkillLevel('5');
    };

    const handleDeleteSkill = async (id: string) => {
        if (!window.confirm("Bạn có chắc muốn xóa skill này không?")) return;
        try {
            await deleteSkill(id);
            await loadSkills();
        } catch (e) {
            alert("Lỗi khi xóa skill");
        }
    };

    if (loading) {
        return <div className="p-6 text-center">Đang tải...</div>;
    }

    return (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Quản lý Skills</h2>
                    <p className="text-sm text-gray-500">Thêm và quản lý các kỹ năng cần thiết</p>
                </div>
                <div className="bg-indigo-100 text-primary px-3 py-1 rounded-full text-xs font-bold">
                    {skills.length} Skills
                </div>
            </div>

            {/* Add/Edit Skill Form */}
            <div className="p-6 bg-white border-b border-gray-100">
                <form onSubmit={editingSkill ? handleSaveEdit : handleAddSkill} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Tên Skill</label>
                            <input
                                type="text"
                                value={newSkillName}
                                onChange={(e) => setNewSkillName(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                placeholder="Ví dụ: React, Node.js, Python..."
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Danh mục</label>
                            <select
                                value={newSkillCategory}
                                onChange={(e) => setNewSkillCategory(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                            >
                                <option value="">Chọn danh mục</option>
                                {categories.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Mô tả</label>
                        <textarea
                            value={newSkillDescription}
                            onChange={(e) => setNewSkillDescription(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                            placeholder="Mô tả về skill này..."
                            rows={2}
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Mức độ yêu cầu (1-10)</label>
                        <input
                            type="number"
                            min="1"
                            max="10"
                            value={newSkillLevel}
                            onChange={(e) => setNewSkillLevel(e.target.value)}
                            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                        />
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            disabled={isAdding}
                            className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
                        >
                            {editingSkill ? 'Cập nhật' : 'Thêm Skill'}
                        </button>
                        {editingSkill && (
                            <button
                                type="button"
                                onClick={handleCancelEdit}
                                className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-300"
                            >
                                Hủy
                            </button>
                        )}
                    </div>
                </form>
            </div>

            {/* Skills List */}
            <div className="p-6">
                {skills.length === 0 ? (
                    <div className="text-center py-10 text-gray-500">
                        Chưa có skill nào. Hãy thêm skill đầu tiên!
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {skills.map((skill) => (
                            <div
                                key={skill.id}
                                className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <div className="flex-1">
                                        <h3 className="font-semibold text-gray-800">{skill.name}</h3>
                                        {skill.category && (
                                            <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded mt-1 inline-block">
                                                {skill.category}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => handleEditSkill(skill)}
                                            className="text-blue-600 hover:text-blue-800 text-sm"
                                        >
                                            Sửa
                                        </button>
                                        <button
                                            onClick={() => skill.id && handleDeleteSkill(skill.id)}
                                            className="text-red-600 hover:text-red-800 text-sm"
                                        >
                                            Xóa
                                        </button>
                                    </div>
                                </div>
                                {skill.description && (
                                    <p className="text-sm text-gray-600 mb-2">{skill.description}</p>
                                )}
                                <div className="flex items-center gap-2">
                                    <span className="text-xs text-gray-500">Mức độ yêu cầu:</span>
                                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                                        <div
                                            className="bg-primary h-2 rounded-full"
                                            style={{ width: `${(skill.requiredLevel || 5) * 10}%` }}
                                        />
                                    </div>
                                    <span className="text-xs font-semibold text-gray-700">{skill.requiredLevel || 5}/10</span>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};



