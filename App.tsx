import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { ImageRecord, User } from './types';
import { saveImage, fetchImages, deleteImage, updateImage, fetchUsers } from './services/firebaseService';
import { analyzeImage } from './services/geminiService';
import { ImageCard } from './components/ImageCard';
import { ProjectCard } from './components/ProjectCard';
import { CategoryCard } from './components/CategoryCard';
import { LoadingSpinner } from './components/LoadingSpinner';
import { ImageDetailModal } from './components/ImageDetailModal';
import { Login } from './components/Login';
import { PersonnelManager } from './components/PersonnelManager';
import { Sidebar } from './components/Sidebar';
import { KanbanBoard } from './components/KanbanBoard';
import { SkillsManager } from './components/SkillsManager';
import { TimelineView } from './components/TimelineView';

const MAX_IMAGE_WIDTH = 800;

const toDateTimeLocal = (date: Date) => {
    const ten = (i: number) => (i < 10 ? '0' : '') + i;
    const YYYY = date.getFullYear();
    const MM = ten(date.getMonth() + 1);
    const DD = ten(date.getDate());
    const HH = ten(date.getHours());
    const II = ten(date.getMinutes());
    return `${YYYY}-${MM}-${DD}T${HH}:${II}`;
};

// Interface for Local Structure (Empty Folders)
interface LocalStructure {
    projects: string[];
    categories: Record<string, string[]>; // Key: ProjectName, Value: CategoryNames[]
}

const App: React.FC = () => {
  // Auth State
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // App Navigation State
  const [currentView, setCurrentView] = useState<'projects_grid' | 'project_categories' | 'category_tasks' | 'personnel' | 'kanban' | 'skills' | 'timeline'>('projects_grid');
  
  // Selected Context
  const [activeProject, setActiveProject] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const [images, setImages] = useState<ImageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  
  // Local Structure State (For empty folders)
  const [localStructure, setLocalStructure] = useState<LocalStructure>({ projects: [], categories: {} });

  // Inline Creation State
  const [isCreatingProject, setIsCreatingProject] = useState(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');

  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  // New Image State (The Upload/Edit Modal)
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [pendingData, setPendingData] = useState<Partial<ImageRecord>>({ title: '', category: 'General', description: '', assignee: '', project: '' });
  
  // Task Management State for New Upload
  const [assignedDateStr, setAssignedDateStr] = useState(toDateTimeLocal(new Date()));
  const [deadlineStr, setDeadlineStr] = useState('');
  
  // Duration Calculation State
  const [durationVal, setDurationVal] = useState<string>('1');
  const [durationUnit, setDurationUnit] = useState<'hours' | 'days'>('days');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [autoSaveToDrive, setAutoSaveToDrive] = useState(true);

  // Detail View State
  const [selectedImage, setSelectedImage] = useState<ImageRecord | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check LocalStorage for User & Structure
  useEffect(() => {
      const storedUser = localStorage.getItem('imageVaultUser');
      if (storedUser) {
          try {
              setCurrentUser(JSON.parse(storedUser));
          } catch (e) {
              localStorage.removeItem('imageVaultUser');
          }
      }

      const storedStructure = localStorage.getItem('imageVaultStructure');
      if (storedStructure) {
          try {
              setLocalStructure(JSON.parse(storedStructure));
          } catch (e) {
              console.error("Failed to load local structure");
          }
      }
  }, []);

  // Save structure when it changes
  useEffect(() => {
      localStorage.setItem('imageVaultStructure', JSON.stringify(localStructure));
  }, [localStructure]);

  const handleLogin = (user: User) => {
      setCurrentUser(user);
      localStorage.setItem('imageVaultUser', JSON.stringify(user));
  };

  const handleLogout = () => {
      setCurrentUser(null);
      localStorage.removeItem('imageVaultUser');
      setCurrentView('projects_grid');
      setActiveProject(null);
      setActiveCategory(null);
  };

  const loadData = useCallback(async () => {
    if (!currentUser) return;
    setLoading(true);
    try {
      const data = await fetchImages();
      setImages(data);
    } catch (err) {
      showToast("Lỗi tải dữ liệu từ server", "error");
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
        loadData();
        loadUsers();
    }
  }, [currentUser]);

  const loadUsers = useCallback(async () => {
    try {
      const data = await fetchUsers();
      setUsers(data);
    } catch (err) {
      console.error("Lỗi tải danh sách nhân sự", err);
    }
  }, []);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Helper to resize image
  const resizeImage = (base64Str: string): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > MAX_IMAGE_WIDTH) {
          height = (MAX_IMAGE_WIDTH / width) * height;
          width = MAX_IMAGE_WIDTH;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
    });
  };

  const handlePaste = useCallback(async (e: ClipboardEvent) => {
    if (!currentUser) return;
    
    // Ignore paste if user is typing in an input
    const activeTag = document.activeElement?.tagName.toLowerCase();
    if (activeTag === 'input' || activeTag === 'textarea') return;

    if (currentView === 'personnel') return;

    const items = e.clipboardData?.items;
    if (!items) return;

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        e.preventDefault();
        const blob = items[i].getAsFile();
        if (blob) {
            handleFileProcess(blob);
        }
        break;
      }
    }
  }, [currentUser, currentView, activeProject, activeCategory]); 

  useEffect(() => {
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [handlePaste]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileProcess(e.target.files[0]);
    }
  };

  const handleFileProcess = (file: File) => {
    const reader = new FileReader();
    reader.onload = async (event) => {
      if (event.target?.result) {
        setPendingImage(event.target.result as string);
        
        // Reset dates
        const now = new Date();
        const nowStr = toDateTimeLocal(now);
        setAssignedDateStr(nowStr);
        setDurationVal('1');
        setDurationUnit('days');
        calculateDeadline(nowStr, '1', 'days');
        
        // Auto-fill context based on where we are
        const initialProject = activeProject || '';
        const initialCategory = (currentView === 'category_tasks' && activeCategory) ? activeCategory : 'General';
        
        setPendingData({ 
            title: '', 
            category: initialCategory, 
            description: '', 
            assignee: '', 
            project: initialProject 
        });

        await runAnalysis(event.target.result as string, initialProject, initialCategory);
      }
    };
    reader.readAsDataURL(file);
  };

  // Logic to Submit New Project
  const submitNewProject = () => {
      if (newItemName && newItemName.trim()) {
          const cleanName = newItemName.trim();
          setLocalStructure(prev => {
              if (prev.projects.includes(cleanName)) return prev;
              return { ...prev, projects: [cleanName, ...prev.projects] };
          });
          showToast(`Đã tạo dự án: ${cleanName}`, 'success');
          setIsCreatingProject(false);
          setNewItemName('');
      }
  };

  // Logic to Delete Project
  const handleDeleteProject = async (projectName: string) => {
      // Check if project has tasks
      const projectTasks = images.filter(img => (img.project || "Chung") === projectName);
      const hasTasks = projectTasks.length > 0;
      
      if (hasTasks) {
          if (!window.confirm(`Dự án "${projectName}" có ${projectTasks.length} task. Bạn có chắc muốn xóa dự án này? Tất cả task sẽ được chuyển về "Chung".`)) {
              return;
          }
          // Move all tasks to "Chung" first
          try {
              await Promise.all(
                  projectTasks
                      .filter(img => img.id)
                      .map(img => updateImage(img.id!, { project: "Chung" }))
              );
              // Update images state immediately to reflect changes
              setImages(prev => prev.map(img => 
                  (img.project || "Chung") === projectName 
                      ? { ...img, project: "Chung" }
                      : img
              ));
          } catch (error) {
              showToast("Lỗi khi chuyển task về Chung", "error");
              return;
          }
      } else {
          if (!window.confirm(`Bạn có chắc muốn xóa dự án "${projectName}"?`)) {
              return;
          }
      }
      
      // Remove from local structure
      setLocalStructure(prev => ({
          ...prev,
          projects: prev.projects.filter(p => p !== projectName),
          categories: Object.fromEntries(
              Object.entries(prev.categories).filter(([key]) => key !== projectName)
          )
      }));
      
      // If currently viewing this project, go back to projects grid
      if (activeProject === projectName) {
          setActiveProject(null);
          setActiveCategory(null);
          setCurrentView('projects_grid');
      }
      
      // Reload data to refresh the list
      await loadData();
      
      showToast(`Đã xóa dự án: ${projectName}`, 'success');
  };

  // Logic to Submit New Category
  const submitNewCategory = () => {
      if (activeProject && newItemName && newItemName.trim()) {
          const cleanName = newItemName.trim();
          setLocalStructure(prev => {
              const currentCats = prev.categories[activeProject] || [];
              if (currentCats.includes(cleanName)) return prev;
              return {
                  ...prev,
                  categories: {
                      ...prev.categories,
                      [activeProject]: [cleanName, ...currentCats]
                  }
              };
          });
          showToast(`Đã tạo hạng mục: ${cleanName}`, 'success');
          setIsCreatingCategory(false);
          setNewItemName('');
      }
  };

  // Logic to Edit Category
  const handleEditCategory = (oldName: string) => {
      if (!activeProject) return;
      setEditingCategory(oldName);
      setEditingCategoryName(oldName);
  };

  const handleSaveCategoryEdit = () => {
      if (!activeProject || !editingCategory || !editingCategoryName.trim()) return;
      
      const newName = editingCategoryName.trim();
      if (newName === editingCategory) {
          setEditingCategory(null);
          setEditingCategoryName('');
          return;
      }

      // Check if new name already exists
      const currentCats = localStructure.categories[activeProject] || [];
      if (currentCats.includes(newName) && newName !== editingCategory) {
          showToast("Hạng mục này đã tồn tại", "error");
          return;
      }

      // Update category name in local structure
      setLocalStructure(prev => {
          const cats = prev.categories[activeProject] || [];
          const updatedCats = cats.map(cat => cat === editingCategory ? newName : cat);
          return {
              ...prev,
              categories: {
                  ...prev.categories,
                  [activeProject]: updatedCats
              }
          };
      });

      // Update all images with this category
      const categoryImages = images.filter(img => 
          (img.project || "Chung") === activeProject && 
          (img.category || "General") === editingCategory
      );

      if (categoryImages.length > 0) {
          Promise.all(
              categoryImages
                  .filter(img => img.id)
                  .map(img => updateImage(img.id!, { category: newName }))
          ).then(() => {
              loadData();
          });
      }

      showToast(`Đã đổi tên hạng mục: ${editingCategory} → ${newName}`, 'success');
      setEditingCategory(null);
      setEditingCategoryName('');
  };

  // Logic to Delete Category
  const handleDeleteCategory = async (categoryName: string) => {
      if (!activeProject) return;

      const categoryTasks = images.filter(img => 
          (img.project || "Chung") === activeProject && 
          (img.category || "General") === categoryName
      );
      const hasTasks = categoryTasks.length > 0;

      if (hasTasks) {
          if (!window.confirm(`Hạng mục "${categoryName}" có ${categoryTasks.length} task. Bạn có chắc muốn xóa? Tất cả task sẽ được chuyển về "General".`)) {
              return;
          }
          // Move all tasks to "General"
          try {
              await Promise.all(
                  categoryTasks
                      .filter(img => img.id)
                      .map(img => updateImage(img.id!, { category: "General" }))
              );
              setImages(prev => prev.map(img => 
                  (img.project || "Chung") === activeProject && 
                  (img.category || "General") === categoryName
                      ? { ...img, category: "General" }
                      : img
              ));
          } catch (error) {
              showToast("Lỗi khi chuyển task về General", "error");
              return;
          }
      } else {
          if (!window.confirm(`Bạn có chắc muốn xóa hạng mục "${categoryName}"?`)) {
              return;
          }
      }

      // Remove from local structure
      setLocalStructure(prev => {
          const cats = prev.categories[activeProject] || [];
          return {
              ...prev,
              categories: {
                  ...prev.categories,
                  [activeProject]: cats.filter(cat => cat !== categoryName)
              }
          };
      });

      // If currently viewing this category, go back to categories view
      if (activeCategory === categoryName) {
          setActiveCategory(null);
          setCurrentView('project_categories');
      }

      await loadData();
      showToast(`Đã xóa hạng mục: ${categoryName}`, 'success');
  };

  const calculateDeadline = (startStr: string, val: string, unit: 'hours' | 'days') => {
      if (!startStr || !val) return;
      const num = parseFloat(val);
      if (isNaN(num)) return;
      const startDate = new Date(startStr);
      const msToAdd = num * (unit === 'hours' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000);
      const endDate = new Date(startDate.getTime() + msToAdd);
      setDeadlineStr(toDateTimeLocal(endDate));
  };

  const handleDurationChange = (val: string) => {
      setDurationVal(val);
      calculateDeadline(assignedDateStr, val, durationUnit);
  };

  const handleUnitChange = (unit: 'hours' | 'days') => {
      setDurationUnit(unit);
      calculateDeadline(assignedDateStr, durationVal, unit);
  };

  const handleAssignedDateChange = (val: string) => {
      setAssignedDateStr(val);
      if (durationVal) {
          calculateDeadline(val, durationVal, durationUnit);
      }
  };

  const handleManualDeadlineChange = (val: string) => {
      setDeadlineStr(val);
      setDurationVal(''); 
  };

  const runAnalysis = async (rawBase64: string, currentProjectName: string, currentCategoryName: string) => {
    setIsAnalyzing(true);
    // Keep the current project name if set, otherwise empty
    setPendingData(prev => ({ 
        ...prev, 
        title: 'Đang phân tích...', 
        description: 'Gemini đang xem ảnh...', 
        project: currentProjectName,
        category: currentCategoryName // Keep our forced category initially
    }));
    
    try {
      const resized = await resizeImage(rawBase64);
      setPendingImage(resized); 
      
      const analysis = await analyzeImage(resized);
      
      const finalCategory = (currentView === 'category_tasks' && activeCategory) 
        ? activeCategory 
        : analysis.category;

      setPendingData(prev => ({ 
          ...prev, 
          title: analysis.title, 
          description: analysis.description, 
          category: finalCategory 
      }));
    } catch (e) {
      console.error(e);
      showToast("AI phân tích thất bại, hãy nhập thủ công", "error");
      setPendingData(prev => ({ ...prev, title: 'Ảnh mới', description: '' }));
    } finally {
      setIsAnalyzing(false);
    }
  };

  const triggerDownload = (base64: string, filename: string) => {
      const link = document.createElement('a');
      link.href = base64;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const handleSave = async () => {
    if (!pendingImage) return;

    setIsProcessing(true);
    try {
      const title = pendingData.title || "Chưa đặt tên";
      const record: ImageRecord = {
        base64: pendingImage,
        title: title,
        category: pendingData.category || "General",
        description: pendingData.description || "",
        timestamp: Date.now(),
        assignedDate: assignedDateStr ? new Date(assignedDateStr).getTime() : Date.now(),
        deadline: deadlineStr ? new Date(deadlineStr).getTime() : undefined,
        status: 'pending',
        duration: durationVal ? parseFloat(durationVal) : undefined,
        durationUnit: durationUnit,
        assignee: pendingData.assignee || "Chưa giao",
        project: pendingData.project || "Chung"
      };

      await saveImage(record);
      
      if (autoSaveToDrive) {
          triggerDownload(pendingImage, `${title.replace(/\s+/g, '_')}.jpg`);
      }

      await loadData();
      showToast("Lưu thành công!", "success");
      handleCancel(); 
    } catch (e) {
      showToast("Lỗi khi lưu vào Firebase", "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCancel = () => {
    setPendingImage(null);
    setPendingData({ title: '', category: 'General', description: '', assignee: '', project: '' });
  };

  const handleDelete = async (id: string) => {
    try {
        await deleteImage(id);
        setImages(prev => prev.filter(img => img.id !== id));
        showToast("Đã xóa ảnh", "success");
    } catch (error) {
        showToast("Lỗi xóa ảnh", "error");
    }
  }

  const handleUpdate = async (id: string, updates: Partial<ImageRecord>) => {
    try {
        await updateImage(id, updates);
        setImages(prev => prev.map(img => img.id === id ? { ...img, ...updates } : img));
        if (selectedImage && selectedImage.id === id) {
            setSelectedImage(prev => prev ? ({ ...prev, ...updates }) : null);
        }
        showToast("Cập nhật thành công", "success");
    } catch (error) {
        showToast("Lỗi cập nhật", "error");
    }
  }

  const handleCardDelete = (id: string) => {
      if (window.confirm("Bạn có chắc muốn xóa ảnh này không?")) {
          handleDelete(id);
      }
  }

  // --- DATA PROCESSING FOR VIEWS ---

  // Level 1: Projects List (Merged with Local Structure)
  const projectsData = useMemo(() => {
      const map = new Map<string, { count: number, completed: number, thumbnail: string | undefined, assignees: Set<string> }>();
      
      // 1. Add projects from Image Records
      images.forEach(img => {
          const pName = img.project || "Chung";
          if (!map.has(pName)) {
              map.set(pName, { count: 0, completed: 0, thumbnail: undefined, assignees: new Set() });
          }
          const entry = map.get(pName)!;
          entry.count++;
          if (img.status === 'completed') entry.completed++;
          if (!entry.thumbnail) entry.thumbnail = img.base64; 
          if (img.assignee) entry.assignees.add(img.assignee);
      });

      // 2. Add Empty Projects from Local Structure (only if they exist in localStructure)
      localStructure.projects.forEach(pName => {
          if (!map.has(pName)) {
              map.set(pName, { count: 0, completed: 0, thumbnail: undefined, assignees: new Set() });
          }
      });

      // 3. Filter out projects that are not in localStructure and have no tasks (except "Chung")
      return Array.from(map.entries())
          .filter(([name]) => {
              // Always include "Chung"
              if (name === "Chung") return true;
              // Include if in localStructure or has tasks
              const hasTasks = map.get(name)?.count > 0;
              const inLocalStructure = localStructure.projects.includes(name);
              return hasTasks || inLocalStructure;
          })
          .map(([name, data]) => ({
              name,
              count: data.count,
              completedCount: data.completed,
              thumbnail: data.thumbnail,
              assignees: Array.from(data.assignees)
          })).sort((a, b) => {
              return 0; 
          });
  }, [images, localStructure.projects]);

  // Level 2: Categories within Active Project (Merged with Local Structure)
  const categoriesData = useMemo(() => {
      if (!activeProject) return [];
      
      const map = new Map<string, { count: number, completed: number, thumbnail: string | undefined }>();

      // 1. Add categories from Images
      const projectImages = images.filter(img => (img.project || "Chung") === activeProject);
      projectImages.forEach(img => {
          const catName = img.category || "General";
          if (!map.has(catName)) {
              map.set(catName, { count: 0, completed: 0, thumbnail: undefined });
          }
          const entry = map.get(catName)!;
          entry.count++;
          if (img.status === 'completed') entry.completed++;
          if (!entry.thumbnail) entry.thumbnail = img.base64;
      });

      // 2. Add Empty Categories from Local Structure
      const localCats = localStructure.categories[activeProject] || [];
      localCats.forEach(catName => {
           if (!map.has(catName)) {
               map.set(catName, { count: 0, completed: 0, thumbnail: undefined });
           }
      });

      return Array.from(map.entries()).map(([name, data]) => ({
          name,
          count: data.count,
          completedCount: data.completed,
          thumbnail: data.thumbnail
      })).sort((a, b) => b.count - a.count); // Sort by task count
  }, [images, activeProject, localStructure.categories]);

  // Level 3: Tasks within Active Category (and Project)
  const categoryTasks = useMemo(() => {
      if (!activeProject || !activeCategory) return [];
      return images.filter(img => 
          (img.project || "Chung") === activeProject && 
          (img.category || "General") === activeCategory
      );
  }, [images, activeProject, activeCategory]);

  // Prepare projects list for sidebar
  const sidebarProjects = useMemo(() => {
    if (!projectsData || projectsData.length === 0) return [];
    return projectsData.map(p => ({
      name: p.name || 'Unnamed',
      count: p.count || 0,
      completedCount: p.completedCount || 0
    }));
  }, [projectsData]);

  const handleProjectClick = useCallback((projectName: string) => {
    setActiveProject(projectName);
    setCurrentView('project_categories');
    setActiveCategory(null);
  }, []);

  const handleNavigate = useCallback((view: string, project?: string | null) => {
    setCurrentView(view as any);
    if (project !== undefined) {
      setActiveProject(project);
    } else {
      setActiveProject(null);
      setActiveCategory(null);
    }
  }, []);

  // --- RENDER LOGIN IF NO USER ---
  if (!currentUser) {
      return <Login onLogin={handleLogin} />;
  }

  return (
    <div className="h-screen bg-[#F8F9FA] flex overflow-hidden">
      {/* Slack-style Sidebar */}
      <Sidebar
        currentUser={currentUser}
        currentView={currentView}
        activeProject={activeProject}
        projects={sidebarProjects}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onProjectClick={handleProjectClick}
        onCreateProject={() => {
          setCurrentView('projects_grid');
          setActiveProject(null);
          setActiveCategory(null);
          setIsCreatingProject(true);
          setNewItemName('');
        }}
      />

      {/* Main Content Area - Slack Style */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <div className="h-12 bg-white border-b border-gray-200 flex items-center px-4 flex-shrink-0">
          <div className="flex-1 flex items-center gap-4">
            {/* Breadcrumb */}
            {activeProject && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-gray-500">#</span>
                <span className="font-semibold text-gray-800">{activeProject}</span>
                {activeCategory && (
                  <>
                    <span className="text-gray-300">/</span>
                    <span className="text-gray-600">{activeCategory}</span>
                  </>
                )}
              </div>
            )}
            {!activeProject && currentView === 'projects_grid' && (
              <h2 className="text-sm font-semibold text-gray-800">Tất cả dự án</h2>
            )}
            {currentView === 'personnel' && (
              <h2 className="text-sm font-semibold text-gray-800">Quản lý nhân sự</h2>
            )}
            {currentView === 'kanban' && (
              <h2 className="text-sm font-semibold text-gray-800">Bảng công việc</h2>
            )}
          </div>
          
          {/* Search Bar */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <input
                type="text"
                placeholder="Tìm kiếm..."
                className="w-64 h-8 px-3 pl-8 bg-gray-100 border border-gray-200 rounded text-sm focus:outline-none focus:ring-2 focus:ring-[#1164A3] focus:border-transparent"
              />
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 absolute left-2 top-2 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto bg-white">
          <div className="p-6">

        {/* VIEW 1: PERSONNEL MANAGER (ADMIN) */}
        {currentView === 'personnel' && (
            <PersonnelManager />
        )}

        {/* VIEW: SKILLS MANAGER */}
        {currentView === 'skills' && (
            <SkillsManager />
        )}

        {/* VIEW 2: PROJECTS GRID (DASHBOARD) */}
        {currentView === 'projects_grid' && (
            <div>

                {loading ? (
                    <div className="flex justify-center items-center h-40">
                        <LoadingSpinner />
                    </div>
                ) : (
                    <div className="space-y-2">
                        {/* Card to add new project (Inline Input) */}
                         {!isCreatingProject ? (
                             <div 
                                onClick={() => { setIsCreatingProject(true); setNewItemName(''); }}
                                className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center p-4 text-gray-400 hover:border-primary hover:text-primary hover:bg-primary/5 cursor-pointer transition-all"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span className="font-bold text-sm">Thêm Dự án mới</span>
                            </div>
                         ) : (
                             <div className="bg-white border-2 border-primary rounded-lg flex items-center gap-3 p-3 shadow-lg animate-[fadeIn_0.2s_ease-out]">
                                <input 
                                    autoFocus
                                    type="text" 
                                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                    placeholder="Nhập tên dự án..."
                                    value={newItemName}
                                    onChange={(e) => setNewItemName(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') submitNewProject();
                                        if (e.key === 'Escape') setIsCreatingProject(false);
                                    }}
                                />
                                <button onClick={submitNewProject} className="bg-primary text-white rounded-lg px-4 py-2 text-xs font-bold hover:bg-primary/90">Tạo</button>
                                <button onClick={() => setIsCreatingProject(false)} className="bg-gray-100 text-gray-600 rounded-lg px-4 py-2 text-xs font-bold hover:bg-gray-200">Hủy</button>
                             </div>
                         )}

                        {projectsData.map((proj) => (
                            <ProjectCard 
                                key={proj.name}
                                name={proj.name}
                                count={proj.count}
                                completedCount={proj.completedCount}
                                thumbnail={proj.thumbnail}
                                assignees={proj.assignees}
                                onClick={() => {
                                    setActiveProject(proj.name);
                                    setCurrentView('project_categories');
                                }}
                                onDelete={handleDeleteProject}
                            />
                        ))}
                    </div>
                )}
            </div>
        )}

        {/* VIEW 3: PROJECT CATEGORIES (LEVEL 2) */}
        {currentView === 'project_categories' && activeProject && (
            <div>

                 <div className="space-y-2">
                     {/* Create Category Card (Inline Input) */}
                    {!isCreatingCategory ? (
                        <div 
                            onClick={() => { setIsCreatingCategory(true); setNewItemName(''); }}
                            className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center p-4 text-gray-400 hover:border-primary hover:text-primary hover:bg-primary/5 cursor-pointer transition-all"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            <span className="font-bold text-sm">THÊM HẠNG MỤC</span>
                        </div>
                    ) : (
                        <div className="bg-white border-2 border-primary rounded-lg flex items-center gap-3 p-3 shadow-lg animate-[fadeIn_0.2s_ease-out]">
                            <input 
                                autoFocus
                                type="text" 
                                className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                placeholder="Nhập tên hạng mục..."
                                value={newItemName}
                                onChange={(e) => setNewItemName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') submitNewCategory();
                                    if (e.key === 'Escape') setIsCreatingCategory(false);
                                }}
                            />
                            <button onClick={submitNewCategory} className="bg-primary text-white rounded-lg px-4 py-2 text-xs font-bold hover:bg-primary/90">Tạo</button>
                            <button onClick={() => setIsCreatingCategory(false)} className="bg-gray-100 text-gray-600 rounded-lg px-4 py-2 text-xs font-bold hover:bg-gray-200">Hủy</button>
                        </div>
                    )}

                    {categoriesData.map((cat) => (
                        editingCategory === cat.name ? (
                            <div key={cat.name} className="bg-white border-2 border-primary rounded-lg flex items-center gap-3 p-3 shadow-lg animate-[fadeIn_0.2s_ease-out]">
                                <input 
                                    autoFocus
                                    type="text" 
                                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                    placeholder="Nhập tên..."
                                    value={editingCategoryName}
                                    onChange={(e) => setEditingCategoryName(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveCategoryEdit();
                                        if (e.key === 'Escape') {
                                            setEditingCategory(null);
                                            setEditingCategoryName('');
                                        }
                                    }}
                                />
                                <button onClick={handleSaveCategoryEdit} className="bg-primary text-white rounded-lg px-4 py-2 text-xs font-bold hover:bg-primary/90">Lưu</button>
                                <button onClick={() => { setEditingCategory(null); setEditingCategoryName(''); }} className="bg-gray-100 text-gray-600 rounded-lg px-4 py-2 text-xs font-bold hover:bg-gray-200">Hủy</button>
                            </div>
                        ) : (
                            <CategoryCard 
                                key={cat.name}
                                name={cat.name}
                                count={cat.count}
                                completedCount={cat.completedCount}
                                thumbnail={cat.thumbnail}
                                onClick={() => {
                                    setActiveCategory(cat.name);
                                    setCurrentView('category_tasks');
                                }}
                                onEdit={handleEditCategory}
                                onDelete={handleDeleteCategory}
                            />
                        )
                    ))}
                 </div>
            </div>
        )}

        {/* VIEW 4: CATEGORY TASKS (LEVEL 3) */}
        {currentView === 'category_tasks' && activeProject && activeCategory && (
            <div>
                {/* Paste / Upload Zone (Specific to this Category) */}
                <div className="mb-8">
                    <div 
                        onClick={() => fileInputRef.current?.click()}
                        className="relative group border-2 border-dashed border-gray-300 rounded-2xl p-6 text-center hover:border-primary hover:bg-primary/5 transition-all cursor-pointer bg-white"
                    >
                        <div className="flex items-center justify-center gap-3">
                            <div className="bg-blue-50 text-blue-500 p-2 rounded-full">
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                            </div>
                            <div className="text-left">
                                <h3 className="text-sm font-semibold text-gray-800">Thêm Task vào hạng mục này</h3>
                                <p className="text-xs text-gray-500">Click hoặc Dán ảnh (Ctrl+V)</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Task List */}
                <div className="space-y-4">
                    {categoryTasks.map((img) => (
                        <ImageCard 
                            key={img.id} 
                            record={img} 
                            onDelete={handleCardDelete} 
                            onClick={setSelectedImage}
                            variant="list"
                        />
                    ))}
                    {categoryTasks.length === 0 && (
                        <div className="text-center py-10 text-gray-500 italic">
                            Hạng mục này chưa có task nào. Hãy tải ảnh lên để lưu hạng mục này.
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* VIEW 5: KANBAN BOARD */}
        {currentView === 'kanban' && (
            <KanbanBoard
                tasks={images}
                onTaskClick={setSelectedImage}
                onTaskUpdate={(updatedTask) => {
                    setImages(prev => prev.map(img => 
                        img.id === updatedTask.id ? updatedTask : img
                    ));
                }}
                users={users}
            />
        )}

        {/* VIEW 6: TIMELINE */}
        {currentView === 'timeline' && (
            <TimelineView
                tasks={images}
                users={users}
                onTaskClick={setSelectedImage}
            />
        )}

        {/* Hidden Input for Uploads */}
        <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*" 
            onChange={handleFileSelect}
        />
          </div>
        </div>
      </main>

      {/* Full Screen Save/Edit Modal */}
      {pendingImage && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center animate-[fadeIn_0.2s_ease-out]">
            
            {/* Ambient Background */}
            <div className="absolute inset-0 z-0 overflow-hidden">
                <img 
                src={pendingImage} 
                className="w-full h-full object-cover blur-3xl opacity-50 scale-110" 
                alt=""
                />
                <div className="absolute inset-0 bg-black/30" />
            </div>

            {/* Image Layer - Full Screen */}
            <div className="absolute inset-0 flex items-center justify-center z-10">
                 <img 
                    src={pendingImage} 
                    alt="Preview" 
                    className="w-full h-full object-contain shadow-2xl" 
                 />
                 {isAnalyzing && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center flex-col text-white backdrop-blur-sm z-10">
                        <LoadingSpinner />
                        <span className="mt-3 text-lg font-medium">Gemini đang phân tích ảnh...</span>
                    </div>
                )}
            </div>

             {/* UI Layer - Left Side Actions */}
             <div className="absolute top-4 left-4 z-50">
                <button 
                  onClick={handleCancel} 
                  className="bg-black/50 hover:bg-white/20 text-white rounded-full px-4 py-2 backdrop-blur-md transition-all flex items-center gap-2 border border-white/10"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                 </svg>
                 <span>Hủy</span>
                </button>
             </div>

            {/* UI Layer - Right Panel (Form) */}
            <div className="absolute top-0 right-0 bottom-0 w-full md:w-[400px] bg-gray-900/95 backdrop-blur-xl border-t md:border-l border-white/10 p-6 md:p-8 shadow-2xl overflow-y-auto z-50 flex flex-col h-[60vh] md:h-full mt-auto md:mt-0 rounded-t-2xl md:rounded-none">
                <h3 className="text-2xl font-bold text-white mb-6">Lưu & Giao việc</h3>
                
                <div className="space-y-6 flex-1">
                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Tiêu đề</label>
                        <input 
                            type="text" 
                            value={pendingData.title}
                            onChange={(e) => setPendingData({...pendingData, title: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all placeholder-gray-500"
                            placeholder="Nhập tiêu đề..."
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Dự án</label>
                        <input 
                            type="text" 
                            value={pendingData.project}
                            onChange={(e) => setPendingData({...pendingData, project: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all placeholder-gray-500"
                            placeholder="Tên dự án..."
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Hạng mục (Category)</label>
                        <input 
                            type="text" 
                            value={pendingData.category}
                            onChange={(e) => setPendingData({...pendingData, category: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all placeholder-gray-500"
                            placeholder="Nhập hạng mục..."
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2">Người phụ trách</label>
                        <select 
                            value={pendingData.assignee}
                            onChange={(e) => setPendingData({...pendingData, assignee: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-4 py-3 focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                        >
                            <option value="">Chọn nhân sự...</option>
                            {users.map((user) => (
                                <option key={user.id} value={user.name}>
                                    {user.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-4 pt-2 border-t border-gray-700/50">
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-1">Ngày bắt đầu</label>
                            <input 
                                type="datetime-local" 
                                value={assignedDateStr}
                                onChange={(e) => handleAssignedDateChange(e.target.value)}
                                className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-3 py-3 text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                            />
                        </div>

                        <div className="flex gap-3">
                            <div className="w-1/3">
                                <label className="block text-sm font-medium text-gray-400 mb-1">Số ngày</label>
                                <div className="flex bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
                                    <input 
                                        type="number" 
                                        min="0" 
                                        step="0.5"
                                        value={durationVal}
                                        onChange={(e) => handleDurationChange(e.target.value)}
                                        placeholder="1"
                                        className="w-full bg-transparent text-white pl-3 py-3 outline-none text-sm text-center"
                                    />
                                    <select 
                                        value={durationUnit}
                                        onChange={(e) => handleUnitChange(e.target.value as any)}
                                        className="bg-gray-700 text-white text-xs font-medium px-1 outline-none border-l border-gray-600 cursor-pointer hover:bg-gray-600 transition-colors"
                                    >
                                        <option value="days">Ngày</option>
                                        <option value="hours">Giờ</option>
                                    </select>
                                </div>
                            </div>
                            
                            <div className="w-2/3">
                                <label className="block text-sm font-medium text-gray-400 mb-1">Hạn chót</label>
                                <input 
                                    type="datetime-local" 
                                    value={deadlineStr}
                                    onChange={(e) => handleManualDeadlineChange(e.target.value)}
                                    className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-3 py-3 text-sm focus:ring-2 focus:ring-primary focus:border-primary outline-none"
                                />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-400 mb-2 mt-4">Mô tả / Ghi chú</label>
                        <textarea 
                            value={pendingData.description}
                            onChange={(e) => setPendingData({...pendingData, description: e.target.value})}
                            className="w-full bg-gray-800 border border-gray-700 text-white rounded-xl px-4 py-3 h-24 resize-none focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all placeholder-gray-500"
                            placeholder="Thêm mô tả..."
                        />
                    </div>

                     <div className="flex items-center gap-3 pt-2 bg-gray-800/50 p-3 rounded-xl border border-white/5">
                        <input 
                            type="checkbox" 
                            id="autoSave"
                            checked={autoSaveToDrive}
                            onChange={(e) => setAutoSaveToDrive(e.target.checked)}
                            className="w-5 h-5 text-primary bg-gray-700 border-gray-600 rounded focus:ring-primary focus:ring-offset-gray-900"
                        />
                        <label htmlFor="autoSave" className="text-sm text-gray-300 cursor-pointer select-none">
                            Lưu bản sao vào máy
                        </label>
                    </div>
                </div>

                {/* Actions */}
                <div className="pt-6 mt-6 border-t border-white/10 flex flex-col gap-3">
                    <button 
                        onClick={handleSave}
                        disabled={isProcessing || isAnalyzing}
                        className="w-full py-4 rounded-xl bg-primary text-white font-bold hover:bg-primary/90 transition-all flex items-center justify-center shadow-lg shadow-primary/20 disabled:opacity-50 disabled:cursor-not-allowed text-lg"
                    >
                        {isProcessing ? (
                            <>
                            <LoadingSpinner />
                            <span className="ml-2">Đang lưu...</span>
                            </>
                        ) : (
                            "Lưu Ảnh"
                        )}
                    </button>
                    <button 
                        onClick={handleCancel}
                        className="w-full py-3 rounded-xl text-gray-400 font-medium hover:text-white hover:bg-white/5 transition-colors"
                        disabled={isProcessing}
                    >
                        Hủy bỏ
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Detail View Modal */}
      {selectedImage && (
        <ImageDetailModal 
          record={selectedImage} 
          onClose={() => setSelectedImage(null)} 
          onDelete={handleDelete} 
          onUpdate={handleUpdate}
          users={users}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-4 right-4 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium z-50 animate-bounce ${toast.type === 'success' ? 'bg-secondary' : 'bg-red-500'}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default App;