import React, { useEffect, useState, useRef, useCallback } from 'react';
import { ImageRecord, DrawAction, User } from '../types';

interface ImageDetailModalProps {
  record: ImageRecord;
  onClose: () => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<ImageRecord>) => Promise<void>;
  users: User[];
}

type Tool = 'none' | 'pen' | 'rect' | 'text' | 'marker';

// Helper to format date for input type="datetime-local"
const toDateTimeLocal = (ts: number | undefined) => {
    if (!ts) return '';
    const date = new Date(ts);
    const ten = (i: number) => (i < 10 ? '0' : '') + i;
    const YYYY = date.getFullYear();
    const MM = ten(date.getMonth() + 1);
    const DD = ten(date.getDate());
    const HH = ten(date.getHours());
    const II = ten(date.getMinutes());
    return `${YYYY}-${MM}-${DD}T${HH}:${II}`;
};

export const ImageDetailModal: React.FC<ImageDetailModalProps> = ({ record, onClose, onDelete, onUpdate, users }) => {
  const [showDetails, setShowDetails] = useState(false);
  const [showUI, setShowUI] = useState(true);
  const [tool, setTool] = useState<Tool>('none');
  const [isSaving, setIsSaving] = useState(false);
  
  // Note Editing State (Description & Images)
  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteContent, setNoteContent] = useState(record.description || "");
  const [noteImages, setNoteImages] = useState<string[]>(record.noteImages || []);
  const [viewingNoteImage, setViewingNoteImage] = useState<string | null>(null);

  // Timeline & Metadata Editing State
  const [isEditingTimeline, setIsEditingTimeline] = useState(false);
  const [editAssignedStr, setEditAssignedStr] = useState('');
  const [editDeadlineStr, setEditDeadlineStr] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editDurationUnit, setEditDurationUnit] = useState<'hours' | 'days'>('days');
  const [editAssignee, setEditAssignee] = useState('');
  const [editProject, setEditProject] = useState('');

  // Drawing State
  const [isDrawing, setIsDrawing] = useState(false);
  const [history, setHistory] = useState<DrawAction[]>(record.annotations || []);
  const [currentPath, setCurrentPath] = useState<{ x: number; y: number }[]>([]);
  const [rectStart, setRectStart] = useState<{ x: number; y: number } | null>(null);
  
  // Input State (Text & Marker)
  const [inputModal, setInputModal] = useState<{x: number, y: number, type: 'text' | 'marker', value: string, image?: string} | null>(null);
  
  // Active Marker View
  const [activeMarker, setActiveMarker] = useState<{x: number, y: number, text: string, image?: string} | null>(null);

  // Drag and Drop State for Notes
  const [draggedAnnotation, setDraggedAnnotation] = useState<{index: number, offsetX: number, offsetY: number} | null>(null);

  // Warning State
  const [isUrgent, setIsUrgent] = useState(false);

  // Refs
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const noteEditorRef = useRef<HTMLDivElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const inputTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // Cache for pasted images to avoid reloading on every redraw
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());

  // Image Upload State
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [imageLink, setImageLink] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  // Check deadline status
  useEffect(() => {
    if (record.deadline && record.status !== 'completed') {
        const timeLeft = record.deadline - Date.now();
        const sixHours = 6 * 60 * 60 * 1000;
        // Urgent if overdue or less than 6 hours left
        if (timeLeft < sixHours) {
            setIsUrgent(true);
        } else {
            setIsUrgent(false);
        }
    } else {
        setIsUrgent(false);
    }
  }, [record.deadline, record.status]);

  // Sync state when record changes or edit mode opens
  useEffect(() => {
    setNoteContent(record.description || "");
    // Don't load noteImages if task is completed
    if (record.status === 'completed') {
      setNoteImages([]);
    } else {
      setNoteImages(record.noteImages || []);
    }
    // Initialize editing values
    setEditAssignedStr(toDateTimeLocal(record.assignedDate || record.timestamp));
    setEditDeadlineStr(toDateTimeLocal(record.deadline));
    setEditDuration(record.duration?.toString() || '');
    setEditDurationUnit(record.durationUnit || 'days');
    setEditAssignee(record.assignee || '');
    setEditProject(record.project || '');
    setHistory(record.annotations || []);
  }, [record]);

  // Close on Escape key
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
          if (viewingNoteImage) {
              setViewingNoteImage(null);
          } else {
              onClose();
          }
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onClose, viewingNoteImage]);

  // Global Paste Handler for Canvas
  useEffect(() => {
      const handleGlobalPaste = (e: ClipboardEvent) => {
          // If user is typing in a textarea/input, ignore (let default behavior or specific handler work)
          const activeTag = document.activeElement?.tagName.toLowerCase();
          if (activeTag === 'textarea' || activeTag === 'input') return;

          const items = e.clipboardData?.items;
          if (!items) return;

          for (let i = 0; i < items.length; i++) {
              if (items[i].type.indexOf('image') !== -1) {
                  e.preventDefault();
                  const blob = items[i].getAsFile();
                  if (blob) {
                      const reader = new FileReader();
                      reader.onload = (event) => {
                          if (event.target?.result) {
                              const base64 = event.target.result as string;
                              // Create an image to get dimensions
                              const img = new Image();
                              img.onload = () => {
                                  // limit max size to say 300px width/height while maintaining aspect
                                  let w = img.width;
                                  let h = img.height;
                                  const maxSize = 300;
                                  if (w > h && w > maxSize) {
                                      h = (maxSize / w) * h;
                                      w = maxSize;
                                  } else if (h > maxSize) {
                                      w = (maxSize / h) * w;
                                      h = maxSize;
                                  }

                                  setHistory(prev => [...prev, {
                                      type: 'image',
                                      x: 50, // Default position
                                      y: 50,
                                      w: w,
                                      h: h,
                                      color: '', 
                                      width: 0,
                                      image: base64
                                  }]);
                              };
                              img.src = base64;
                          }
                      };
                      reader.readAsDataURL(blob);
                  }
                  break;
              }
          }
      };

      window.addEventListener('paste', handleGlobalPaste);
      return () => window.removeEventListener('paste', handleGlobalPaste);
  }, []);

  // Lock Body Scroll
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  // Helper: Draw Pin Icon
  const drawPin = (ctx: CanvasRenderingContext2D, x: number, y: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    
    // Pin Head
    ctx.beginPath();
    ctx.arc(0, -25, 12, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pin Needle
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Shadow
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 1.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fill();

    // "i" symbol inside
    ctx.fillStyle = 'white';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -20);

    ctx.restore();
  };

  // Redraw logic
  const redraw = useCallback((actions: DrawAction[]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    actions.forEach(action => {
      if (action.type === 'path' && action.points) {
        ctx.strokeStyle = action.color;
        ctx.lineWidth = action.width;
        ctx.beginPath();
        action.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      } else if (action.type === 'rect' && action.x !== undefined) {
        ctx.strokeStyle = action.color;
        ctx.lineWidth = action.width;
        ctx.strokeRect(action.x, action.y!, action.w!, action.h!);
      } else if (action.type === 'text' && action.text) {
        ctx.font = 'bold 20px sans-serif';
        const metrics = ctx.measureText(action.text);
        const padding = 8;
        const textHeight = 20;
        
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.3)';
        ctx.shadowBlur = 4;
        ctx.fillStyle = action.isChecked ? '#d1d5db' : '#ffeb3b'; // Dim if checked
        ctx.fillRect(
            action.x! - padding, 
            action.y! - textHeight - padding + 4, 
            metrics.width + padding * 2, 
            textHeight + padding * 2
        );
        ctx.restore();
        ctx.fillStyle = action.isChecked ? '#6b7280' : '#000000'; // Gray text if checked
        ctx.fillText(action.text, action.x!, action.y!);
        
        // Strikethrough if checked
        if (action.isChecked) {
             ctx.beginPath();
             ctx.strokeStyle = '#6b7280';
             ctx.lineWidth = 2;
             ctx.moveTo(action.x!, action.y! - textHeight / 3);
             ctx.lineTo(action.x! + metrics.width, action.y! - textHeight / 3);
             ctx.stroke();
        }

      } else if (action.type === 'marker' && action.x !== undefined) {
          drawPin(ctx, action.x, action.y!, action.isChecked ? '#9ca3af' : '#ef4444'); // Gray pin if checked
      } else if (action.type === 'image' && action.image && action.x !== undefined) {
          let img = imageCache.current.get(action.image);
          if (img) {
              if (img.complete) {
                  ctx.drawImage(img, action.x, action.y!, action.w!, action.h!);
                  
                  // Optional: Draw border to indicate it's an overlay
                  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                  ctx.lineWidth = 2;
                  ctx.strokeRect(action.x, action.y!, action.w!, action.h!);
              }
          } else {
              img = new Image();
              img.src = action.image;
              imageCache.current.set(action.image, img);
              img.onload = () => {
                   redraw(actions);
              };
          }
      }
    });
  }, []);

  // Sync Canvas Size and Layout Logic
  const updateLayout = useCallback(() => {
    const img = imgRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;

    // Calculate aspect ratios to force upscale/fit
    const screenRatio = window.innerWidth / window.innerHeight;
    const imgRatio = img.naturalWidth / img.naturalHeight;

    // Force image to touch edges
    if (imgRatio > screenRatio) {
        // Image is wider relative to screen -> Fit width to 100vw, let height auto
        img.style.width = '100vw';
        img.style.height = 'auto';
    } else {
        // Image is taller relative to screen -> Fit height to 100vh, let width auto
        img.style.height = '100vh';
        img.style.width = 'auto';
    }

    // Sync canvas to new rendered image size
    canvas.width = img.width;
    canvas.height = img.height;
    
    redraw(history);
  }, [history, redraw]);

  useEffect(() => {
    window.addEventListener('resize', updateLayout);
    return () => window.removeEventListener('resize', updateLayout);
  }, [updateLayout]);

  useEffect(() => {
    redraw(history);
  }, [history, redraw]);

  // --- Logic for Timeline Editing ---
  const calculateDeadline = (startStr: string, val: string, unit: 'hours' | 'days') => {
      if (!startStr || !val) return;
      const num = parseFloat(val);
      if (isNaN(num)) return;
      const startDate = new Date(startStr);
      const msToAdd = num * (unit === 'hours' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000);
      const endDate = new Date(startDate.getTime() + msToAdd);
      setEditDeadlineStr(toDateTimeLocal(endDate.getTime()));
  };

  const handleEditAssignedDateChange = (val: string) => {
      setEditAssignedStr(val);
      if (editDuration) calculateDeadline(val, editDuration, editDurationUnit);
  };

  const handleEditDurationChange = (val: string) => {
      setEditDuration(val);
      calculateDeadline(editAssignedStr, val, editDurationUnit);
  };

  const handleEditUnitChange = (val: 'hours' | 'days') => {
      setEditDurationUnit(val);
      calculateDeadline(editAssignedStr, editDuration, val);
  };

  const handleManualDeadlineChange = (val: string) => {
      setEditDeadlineStr(val);
      setEditDuration(''); // Clear duration on manual override
  };

  const handleSaveTimeline = async () => {
    setIsSaving(true);
    try {
        await onUpdate(record.id!, { 
            assignedDate: editAssignedStr ? new Date(editAssignedStr).getTime() : undefined,
            deadline: editDeadlineStr ? new Date(editDeadlineStr).getTime() : undefined,
            duration: editDuration ? parseFloat(editDuration) : undefined,
            durationUnit: editDurationUnit,
            assignee: editAssignee,
            project: editProject
        });
        setIsEditingTimeline(false);
    } catch (e) {
        alert("Failed to save info");
    } finally {
        setIsSaving(false);
    }
  };

  const handleCancelTimeline = () => {
      setIsEditingTimeline(false);
      // Reset to record values
      setEditAssignedStr(toDateTimeLocal(record.assignedDate || record.timestamp));
      setEditDeadlineStr(toDateTimeLocal(record.deadline));
      setEditDuration(record.duration?.toString() || '');
      setEditDurationUnit(record.durationUnit || 'days');
      setEditAssignee(record.assignee || '');
      setEditProject(record.project || '');
  };

  // --- Note Image Pasting Logic ---
  const handleNotePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
      const items = e.clipboardData.items;
      let hasImage = false;
      
      for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
              e.preventDefault();
              hasImage = true;
              const blob = items[i].getAsFile();
              if (blob) {
                  const reader = new FileReader();
                  reader.onload = (event) => {
                      if (event.target?.result) {
                          const imageIndex = noteImages.length + 1;
                          setNoteImages(prev => [...prev, event.target!.result as string]);
                          // Insert image link at cursor
                          insertImageLink(imageIndex);
                      }
                  };
                  reader.readAsDataURL(blob);
              }
          }
      }
      
      // If pasting text, clean up any div/p elements after paste
      if (!hasImage && noteEditorRef.current) {
          setTimeout(() => {
              if (noteEditorRef.current) {
                  const divs = noteEditorRef.current.querySelectorAll('div, p');
                  divs.forEach(el => {
                      const htmlEl = el as HTMLElement;
                      htmlEl.style.background = 'transparent';
                      htmlEl.style.backgroundColor = 'transparent';
                      htmlEl.style.margin = '0';
                      htmlEl.style.padding = '0';
                  });
              }
          }, 0);
      }
  };

  // Handle click on image links in editor
  const handleEditorClick = (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      if (target.classList.contains('image-link')) {
          e.preventDefault();
          const imageIndex = parseInt(target.getAttribute('data-image-index') || '0') - 1;
          if (imageIndex >= 0 && imageIndex < noteImages.length) {
              setViewingNoteImage(noteImages[imageIndex]);
          }
      }
      // Let regular links (<a> tags) work normally - they will open in new tab
  };

  // Handle key events in editor
  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      // Let Enter work completely naturally - no interference
      if (e.key === 'Tab') {
          e.preventDefault();
          // Insert tab as spaces
          document.execCommand('insertText', false, '    ');
      }
      // Clean up any div/p styles after any key press (including Enter)
      if (noteEditorRef.current) {
          setTimeout(() => {
              if (noteEditorRef.current) {
                  const divs = noteEditorRef.current.querySelectorAll('div, p');
                  divs.forEach(el => {
                      const htmlEl = el as HTMLElement;
                      htmlEl.style.background = 'transparent';
                      htmlEl.style.backgroundColor = 'transparent';
                      htmlEl.style.margin = '0';
                      htmlEl.style.padding = '0';
                      htmlEl.style.color = 'inherit';
                      htmlEl.style.fontSize = 'inherit';
                      htmlEl.style.fontFamily = 'inherit';
                      htmlEl.style.lineHeight = 'inherit';
                      htmlEl.style.fontWeight = 'inherit';
                  });
              }
          }, 0);
      }
  };

  // Handle content change in editor - simplified to not interfere with typing
  const handleEditorInput = (e: React.FormEvent<HTMLDivElement>) => {
      if (noteEditorRef.current) {
          // Just update text content state
          const textContent = noteEditorRef.current.innerText;
          setNoteContent(textContent);
      }
  };

  // Reset link input when form closes
  useEffect(() => {
      if (!showLinkInput && linkInputRef.current) {
          linkInputRef.current.value = '';
          linkInputRef.current.blur();
      }
  }, [showLinkInput]);

  // Initialize editor content when editing starts
  useEffect(() => {
      if (isEditingNote && noteEditorRef.current) {
          // Load HTML from record if available, otherwise use plain text
          const htmlContent = record.description || '';
          // Check if it's HTML (contains tags) or plain text
          if (htmlContent && (htmlContent.includes('<') || htmlContent.includes('&lt;'))) {
              // It's HTML, use it directly
              noteEditorRef.current.innerHTML = htmlContent;
              // Clean up any div/p elements that might have background
              setTimeout(() => {
                  if (noteEditorRef.current) {
                      const divs = noteEditorRef.current.querySelectorAll('div, p');
                      divs.forEach(el => {
                          (el as HTMLElement).style.background = 'transparent';
                          (el as HTMLElement).style.backgroundColor = 'transparent';
                          (el as HTMLElement).style.margin = '0';
                          (el as HTMLElement).style.padding = '0';
                      });
                  }
              }, 0);
          } else if (noteContent) {
              // It's plain text, parse and create clickable spans for image links
              const parts = noteContent.split(/(Ảnh \d+)/g);
              const fragment = document.createDocumentFragment();
              
              parts.forEach((part) => {
                  const match = part.match(/Ảnh (\d+)/);
                  if (match) {
                      const imageIndex = parseInt(match[1]);
                      const span = document.createElement('span');
                      span.className = 'text-primary font-medium cursor-pointer hover:underline image-link';
                      span.setAttribute('data-image-index', imageIndex.toString());
                      span.textContent = part;
                      span.contentEditable = 'false';
                      span.style.userSelect = 'none';
                      fragment.appendChild(span);
                  } else if (part) {
                      const textNode = document.createTextNode(part);
                      fragment.appendChild(textNode);
                  }
              });
              
              noteEditorRef.current.innerHTML = '';
              noteEditorRef.current.appendChild(fragment);
          }
      }
  }, [isEditingNote, record.description]); // Run when entering edit mode or description changes

  const handleRemoveNoteImage = (index: number) => {
      if (window.confirm("Xóa ảnh này khỏi ghi chú?")) {
          // Remove "Ảnh X" text from note content first
          const imageTextToRemove = ` Ảnh ${index + 1}`;
          let newContent = noteContent.replace(new RegExp(imageTextToRemove.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '');
          
          // Re-number remaining images in text (Ảnh 2 -> Ảnh 1, Ảnh 3 -> Ảnh 2, etc.)
          for (let i = index + 1; i < noteImages.length; i++) {
              const oldText = ` Ảnh ${i + 1}`;
              const newText = ` Ảnh ${i}`;
              newContent = newContent.replace(new RegExp(oldText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), newText);
          }
          
          setNoteContent(newContent);
          setNoteImages(prev => prev.filter((_, i) => i !== index));
      }
  };

  // Helper to insert image link at cursor position
  const insertImageLink = (imageIndex: number) => {
      if (!noteEditorRef.current) return;
      
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.deleteContents(); // Remove any selected text
          
          const imageSpan = document.createElement('span');
          imageSpan.className = 'text-primary font-medium cursor-pointer hover:underline image-link';
          imageSpan.setAttribute('data-image-index', imageIndex.toString());
          imageSpan.textContent = ` Ảnh ${imageIndex}`;
          imageSpan.contentEditable = 'false';
          imageSpan.style.userSelect = 'none';
          
          range.insertNode(imageSpan);
          
          // Move cursor after the inserted span
          range.setStartAfter(imageSpan);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
          
          // Update content state
          setNoteContent(noteEditorRef.current.innerText);
      } else {
          // No selection, append to end
          const imageSpan = document.createElement('span');
          imageSpan.className = 'text-primary font-medium cursor-pointer hover:underline image-link';
          imageSpan.setAttribute('data-image-index', imageIndex.toString());
          imageSpan.textContent = ` Ảnh ${imageIndex}`;
          imageSpan.contentEditable = 'false';
          imageSpan.style.userSelect = 'none';
          
          noteEditorRef.current.appendChild(imageSpan);
          
          // Move cursor after
          const range = document.createRange();
          range.setStartAfter(imageSpan);
          range.collapse(true);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
          
          setNoteContent(noteEditorRef.current.innerText);
      }
  };

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      if (!file.type.startsWith('image/')) {
          alert('Vui lòng chọn file ảnh');
          return;
      }
      
      const reader = new FileReader();
      reader.onload = (event) => {
          if (event.target?.result) {
              const imageIndex = noteImages.length + 1;
              setNoteImages(prev => [...prev, event.target.result as string]);
              // Insert image link at cursor
              insertImageLink(imageIndex);
          }
      };
      reader.readAsDataURL(file);
      
      // Reset input
      if (fileInputRef.current) {
          fileInputRef.current.value = '';
      }
  };

  // Helper to insert regular link at cursor position
  const insertLink = (url: string) => {
      if (!noteEditorRef.current) return;
      
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.deleteContents();
          
          // Add space before link if needed
          const textBefore = range.startContainer.textContent || '';
          if (textBefore && !textBefore.endsWith(' ') && !textBefore.endsWith('\n')) {
              const spaceNode = document.createTextNode(' ');
              range.insertNode(spaceNode);
              range.setStartAfter(spaceNode);
          }
          
          const linkElement = document.createElement('a');
          linkElement.href = url;
          linkElement.target = '_blank';
          linkElement.rel = 'noopener noreferrer';
          linkElement.className = 'text-blue-400 hover:text-blue-300 underline cursor-pointer';
          linkElement.textContent = url;
          linkElement.contentEditable = 'false';
          linkElement.style.userSelect = 'none';
          
          range.insertNode(linkElement);
          
          // Add space after link
          const spaceAfter = document.createTextNode(' ');
          range.setStartAfter(linkElement);
          range.insertNode(spaceAfter);
          
          // Move cursor after the space
          range.setStartAfter(spaceAfter);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
          
          // Update content state (both text and HTML)
          setNoteContent(noteEditorRef.current.innerText);
      } else {
          // No selection, append to end
          // Add space before if needed
          const lastChild = noteEditorRef.current.lastChild;
          if (lastChild && lastChild.nodeType === Node.TEXT_NODE && !lastChild.textContent?.endsWith(' ')) {
              noteEditorRef.current.appendChild(document.createTextNode(' '));
          } else if (lastChild && lastChild.nodeType !== Node.TEXT_NODE) {
              noteEditorRef.current.appendChild(document.createTextNode(' '));
          }
          
          const linkElement = document.createElement('a');
          linkElement.href = url;
          linkElement.target = '_blank';
          linkElement.rel = 'noopener noreferrer';
          linkElement.className = 'text-blue-400 hover:text-blue-300 underline cursor-pointer';
          linkElement.textContent = url;
          linkElement.contentEditable = 'false';
          linkElement.style.userSelect = 'none';
          
          noteEditorRef.current.appendChild(linkElement);
          noteEditorRef.current.appendChild(document.createTextNode(' '));
          
          // Move cursor after
          const range = document.createRange();
          range.setStartAfter(noteEditorRef.current.lastChild!);
          range.collapse(true);
          const sel = window.getSelection();
          sel?.removeAllRanges();
          sel?.addRange(range);
          
          setNoteContent(noteEditorRef.current.innerText);
      }
  };

  // Handle image link (for images)
  const handleAddImageLink = () => {
      if (!imageLink.trim()) {
          alert('Vui lòng nhập link ảnh');
          return;
      }
      
      // Validate URL
      try {
          new URL(imageLink);
      } catch {
          alert('Link không hợp lệ. Vui lòng nhập URL đầy đủ (ví dụ: https://example.com/image.jpg)');
          return;
      }
      
      // Test if image loads
      const img = new Image();
      img.onload = () => {
          const imageIndex = noteImages.length + 1;
          setNoteImages(prev => [...prev, imageLink]);
          // Insert image link at cursor
          insertImageLink(imageIndex);
          setImageLink('');
          setShowLinkInput(false);
      };
      img.onerror = () => {
          alert('Không thể tải ảnh từ link này. Vui lòng kiểm tra lại link.');
      };
      img.src = imageLink;
  };

  // Handle regular link (any URL)
  const handleAddLink = () => {
      const urlToAdd = linkUrl.trim();
      if (!urlToAdd) {
          // Close form even if empty
          setLinkUrl('');
          setShowLinkInput(false);
          if (linkInputRef.current) {
              linkInputRef.current.blur();
          }
          return;
      }
      
      // Close form and blur input FIRST, before processing
      setShowLinkInput(false);
      setLinkUrl('');
      if (linkInputRef.current) {
          linkInputRef.current.value = '';
          linkInputRef.current.blur();
      }
      
      // Validate URL
      let url = urlToAdd;
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
          url = 'https://' + url;
      }
      
      try {
          new URL(url);
          // Insert link at cursor
          insertLink(url);
      } catch {
          alert('Link không hợp lệ. Vui lòng nhập URL đầy đủ (ví dụ: https://example.com)');
      }
  };
  
  // --- Marker Input Paste Logic ---
  const handleMarkerInputPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const items = e.clipboardData.items;
      for (let i = 0; i < items.length; i++) {
          if (items[i].type.indexOf('image') !== -1) {
              e.preventDefault();
              const blob = items[i].getAsFile();
              if (blob) {
                  const reader = new FileReader();
                  reader.onload = (event) => {
                      if (event.target?.result && inputModal) {
                          setInputModal({ ...inputModal, image: event.target.result as string });
                      }
                  };
                  reader.readAsDataURL(blob);
              }
          }
      }
  };


  // --- Mouse Handlers ---

  const getCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : (e as React.MouseEvent).clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  // Helper to check if point is inside text annotation
  const isPointInText = (x: number, y: number, action: DrawAction, ctx: CanvasRenderingContext2D): boolean => {
      if (action.type !== 'text' || action.x === undefined || action.y === undefined || !action.text) return false;
      
      ctx.font = 'bold 20px sans-serif';
      const metrics = ctx.measureText(action.text);
      const padding = 8;
      const textHeight = 20;
      
      const textX = action.x - padding;
      const textY = action.y - textHeight - padding + 4;
      const textW = metrics.width + padding * 2;
      const textH = textHeight + padding * 2;
      
      return x >= textX && x <= textX + textW && y >= textY && y <= textY + textH;
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const { x, y } = getCoords(e);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    // Hit Detection for Dragging Notes (Priority over everything when tool is 'none')
    if (tool === 'none') {
        // Check all annotations in reverse order (newest first)
        let hitIndex = -1;
        let hitAction: DrawAction | null = null;
        
        for (let i = history.length - 1; i >= 0; i--) {
            const action = history[i];
            
            // Check Text annotation
            if (action.type === 'text' && isPointInText(x, y, action, ctx)) {
                hitIndex = i;
                hitAction = action;
                break;
            }
            
            // Check Marker
            if (action.type === 'marker' && action.x !== undefined && 
                Math.abs(action.x - x) < 20 && Math.abs(action.y! - y - (-12)) < 25) {
                hitIndex = i;
                hitAction = action;
                break;
            }
            
            // Check Image Sticker
            if (action.type === 'image' && action.x !== undefined && action.y !== undefined && 
                action.w !== undefined && action.h !== undefined) {
                if (x >= action.x && x <= action.x + action.w && y >= action.y && y <= action.y + action.h) {
                    hitIndex = i;
                    hitAction = action;
                    break;
                }
            }
        }

        if (hitAction && hitIndex >= 0) {
            // Start dragging
            if (hitAction.type === 'text' || hitAction.type === 'marker') {
                const offsetX = hitAction.x !== undefined ? x - hitAction.x : 0;
                const offsetY = hitAction.y !== undefined ? y - hitAction.y : 0;
                setDraggedAnnotation({ index: hitIndex, offsetX, offsetY });
                setIsDrawing(true); // Use isDrawing state to track dragging
                return;
            } else if (hitAction.type === 'marker') {
                setActiveMarker({ x: hitAction.x!, y: hitAction.y!, text: hitAction.text || '', image: hitAction.image });
                return;
            } else if (hitAction.type === 'image' && hitAction.image) {
                // Click on pasted image -> View Large
                setViewingNoteImage(hitAction.image);
                return;
            }
        } else {
            setActiveMarker(null);
        }
    }

    // Hit Detection for Markers (when tool is 'marker')
    if (tool === 'marker') {
        const hit = [...history].reverse().find(h => {
             // Check Marker
             if (h.type === 'marker' && h.x !== undefined && 
                Math.abs(h.x - x) < 20 && Math.abs(h.y! - y - (-12)) < 25) {
                 return true;
             }
             return false;
        });

        if (hit) {
            setActiveMarker({ x: hit.x!, y: hit.y!, text: hit.text || '', image: hit.image });
            return; 
        } else {
            setActiveMarker(null);
        }
    }

    if (tool === 'none') {
        // Toggle Logic: 
        // If UI is visible -> Hide UI AND Hide Details (Full Screen)
        // If UI is hidden -> Show UI
        if (!(e.target as HTMLElement).closest('.tool-prevent-click')) {
             if (showUI) {
                 setShowUI(false);
                 setShowDetails(false);
             } else {
                 setShowUI(true);
             }
        }
        return;
    }
    
    // Start Tool Action
    if (tool === 'text') {
      setInputModal({ x, y, type: 'text', value: '' });
      return;
    }
    if (tool === 'marker') {
      setInputModal({ x, y, type: 'marker', value: '' });
      return;
    }

    setIsDrawing(true);
    if (tool === 'pen') {
      setCurrentPath([{ x, y }]);
    } else if (tool === 'rect') {
      setRectStart({ x, y });
    }
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const { x, y } = getCoords(e);
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;

    // Handle dragging annotations
    if (draggedAnnotation !== null) {
        const newHistory = [...history];
        const action = newHistory[draggedAnnotation.index];
        if (action && (action.type === 'text' || action.type === 'marker')) {
            // Update position based on current mouse position minus offset
            const newX = x - draggedAnnotation.offsetX;
            const newY = y - draggedAnnotation.offsetY;
            newHistory[draggedAnnotation.index] = {
                ...action,
                x: newX,
                y: newY
            };
            setHistory(newHistory);
        }
        // Redraw with updated position
        redraw(newHistory);
        return;
    }

    // Original drawing logic
    redraw(history);

    ctx.strokeStyle = '#ef4444'; 
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    if (tool === 'pen') {
      const newPath = [...currentPath, { x, y }];
      setCurrentPath(newPath);
      ctx.beginPath();
      newPath.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    } else if (tool === 'rect' && rectStart) {
      const w = x - rectStart.x;
      const h = y - rectStart.y;
      ctx.strokeRect(rectStart.x, rectStart.y, w, h);
    }
  };

  const stopDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    
    // Handle drag end
    if (draggedAnnotation !== null) {
        setDraggedAnnotation(null);
        setIsDrawing(false);
        return;
    }
    
    setIsDrawing(false);

    const { x, y } = getCoords(e);

    if (tool === 'pen') {
      setHistory([...history, { type: 'path', color: '#ef4444', width: 4, points: currentPath }]);
      setCurrentPath([]);
    } else if (tool === 'rect' && rectStart) {
      const w = x - rectStart.x;
      const h = y - rectStart.y;
      if (Math.abs(w) > 5 || Math.abs(h) > 5) {
        setHistory([...history, { type: 'rect', color: '#ef4444', width: 4, x: rectStart.x, y: rectStart.y, w, h }]);
      }
      setRectStart(null);
    }
  };

  const handleInputSubmit = () => {
    if (inputModal && (inputModal.value.trim() || inputModal.image)) {
      setHistory([...history, { 
        type: inputModal.type, 
        color: inputModal.type === 'marker' ? '#ef4444' : '#000000', 
        width: 1, 
        x: inputModal.x, 
        y: inputModal.y, 
        text: inputModal.value,
        image: inputModal.image, // Save the pasted image
        isChecked: false // Initialize unchecked
      }]);
    }
    setInputModal(null);
    setTool('none'); 
  };

  const toggleCheck = (index: number) => {
      const newHistory = [...history];
      if (newHistory[index]) {
          newHistory[index] = { 
              ...newHistory[index], 
              isChecked: !newHistory[index].isChecked 
          };
          setHistory(newHistory);
      }
  };

  const undo = () => {
    setHistory(prev => prev.slice(0, -1));
  };

  const clear = () => {
    if(window.confirm("Clear all drawings and markers?")) {
        setHistory([]);
    }
  };

  const toggleStatus = async () => {
      const newStatus = record.status === 'completed' ? 'pending' : 'completed';
      try {
          await onUpdate(record.id!, { status: newStatus });
          const btn = document.getElementById('status-btn');
          // Optimistic UI update handled by parent prop update usually, but forcing simple feedback here
      } catch (e) {
          alert("Failed to update status");
      }
  }

  // --- Saving Logic ---
  
  const handleSaveOnline = async () => {
      if (!record.id) return;
      setIsSaving(true);
      try {
          // Save HTML content if available, otherwise save text
          const htmlContent = noteEditorRef.current?.innerHTML || noteContent;
          await onUpdate(record.id, { 
              description: htmlContent, // Save HTML to preserve links and formatting
              annotations: history,
              noteImages: noteImages
          });
          // Close edit mode if open
          setIsEditingNote(false);
          // Close modal and return to main screen
          setTimeout(() => {
              onClose();
          }, 300); // Small delay to show save feedback
      } catch (e) {
          alert("Failed to save online");
      } finally {
          setIsSaving(false);
      }
  };

  const handleDownload = () => {
    const img = imgRef.current;
    if (!img) return;

    const canvas = document.createElement('canvas');
    const naturalWidth = img.naturalWidth;
    const naturalHeight = img.naturalHeight;
    const displayWidth = img.width;
    const scale = naturalWidth / displayWidth; 

    canvas.width = naturalWidth;
    canvas.height = naturalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(img, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawActions = async () => {
        for (const action of history) {
            const scaledWidth = action.width * scale;
            if (action.type === 'path' && action.points) {
                ctx.strokeStyle = action.color;
                ctx.lineWidth = scaledWidth;
                ctx.beginPath();
                action.points.forEach((p, i) => {
                const sx = p.x * scale;
                const sy = p.y * scale;
                if (i === 0) ctx.moveTo(sx, sy);
                else ctx.lineTo(sx, sy);
                });
                ctx.stroke();
            } else if (action.type === 'rect' && action.x !== undefined) {
                ctx.strokeStyle = action.color;
                ctx.lineWidth = scaledWidth;
                ctx.strokeRect(action.x * scale, action.y! * scale, action.w! * scale, action.h! * scale);
            } else if (action.type === 'text' && action.text) {
                const baseFontSize = 20;
                const scaledFontSize = baseFontSize * scale;
                ctx.font = `bold ${scaledFontSize}px sans-serif`;
                const x = action.x! * scale;
                const y = action.y! * scale;
                const metrics = ctx.measureText(action.text);
                const padding = 8 * scale;
                const textHeight = scaledFontSize; 
                const baselineOffset = 4 * scale;
                ctx.save();
                ctx.fillStyle = action.isChecked ? '#d1d5db' : '#ffeb3b';
                ctx.fillRect(x - padding, y - textHeight - padding + baselineOffset, metrics.width + (padding * 2), textHeight + (padding * 2));
                ctx.restore();
                ctx.fillStyle = action.isChecked ? '#6b7280' : '#000000';
                ctx.fillText(action.text, x, y);
            } else if (action.type === 'marker' && action.x !== undefined) {
                const x = action.x * scale;
                const y = action.y! * scale;
                ctx.save();
                ctx.translate(x, y);
                ctx.scale(scale, scale);
                ctx.translate(-x, -y);
                drawPin(ctx, x, y, action.isChecked ? '#9ca3af' : '#ef4444');
                ctx.restore();
            } else if (action.type === 'image' && action.image && action.x !== undefined) {
                const x = action.x * scale;
                const y = action.y! * scale;
                const w = action.w! * scale;
                const h = action.h! * scale;
                
                // Helper to load image for download
                await new Promise<void>((resolve) => {
                    const tempImg = new Image();
                    tempImg.onload = () => {
                        ctx.drawImage(tempImg, x, y, w, h);
                        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                        ctx.lineWidth = 2 * scale;
                        ctx.strokeRect(x, y, w, h);
                        resolve();
                    }
                    tempImg.src = action.image!;
                });
            }
        }
        
        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/jpeg', 0.9);
        link.download = `${record.title.replace(/\s+/g, '_') || 'image'}_edited.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    drawActions();
  };

  const formatDate = (ts?: number) => {
      if (!ts) return "N/A";
      return new Date(ts).toLocaleString('vi-VN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center animate-[fadeIn_0.2s_ease-out] w-screen h-screen overflow-y-auto">
      
      {/* Note Image Lightbox Viewer */}
      {viewingNoteImage && (
          <div className="fixed inset-0 z-[60] bg-black/95 flex flex-col items-center justify-center" onClick={() => setViewingNoteImage(null)}>
              <button 
                  className="absolute top-4 right-4 text-white hover:text-gray-300 p-2"
                  onClick={() => setViewingNoteImage(null)}
              >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
              </button>
              <img 
                  src={viewingNoteImage} 
                  className="max-w-[95vw] max-h-[95vh] object-contain rounded-md shadow-2xl" 
                  alt="Full size note" 
                  onClick={(e) => e.stopPropagation()} // Prevent clicking image from closing
              />
          </div>
      )}

      {/* Ambient Background (Blurred) */}
      <div className={`absolute inset-0 z-0 overflow-hidden pointer-events-none transition-colors duration-500 ${isUrgent ? 'bg-red-900/30' : ''}`}>
        <img 
          src={record.base64} 
          className="w-full h-full object-cover blur-3xl opacity-50 scale-110" 
          alt=""
        />
        <div className={`absolute inset-0 ${isUrgent ? 'bg-red-900/20 mix-blend-overlay' : 'bg-black/30'}`} />
      </div>

      {/* Warning Overlay Border */}
      {isUrgent && (
          <div className="absolute inset-0 border-[6px] border-red-600/50 pointer-events-none z-[60] animate-pulse"></div>
      )}

      {/* Top Controls Bar */}
      <div 
        className={`absolute top-0 left-0 right-0 z-40 p-4 flex flex-col md:flex-row justify-between items-start md:items-center bg-gradient-to-b from-black/80 via-black/40 to-transparent pointer-events-none transition-opacity duration-300 ${showUI ? 'opacity-100' : 'opacity-0'}`}
      >
        <button 
          onClick={onClose}
          className="text-white/80 hover:text-white flex items-center gap-2 px-4 py-2 rounded-full bg-black/40 backdrop-blur-md hover:bg-white/20 transition-all pointer-events-auto mb-4 md:mb-0 tool-prevent-click"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          <span className="font-medium hidden sm:inline">Trở về</span>
        </button>

        {/* Tools */}
        <div className="pointer-events-auto flex items-center gap-2 bg-gray-900/80 backdrop-blur-md p-1.5 rounded-xl border border-white/10 shadow-xl mx-auto md:absolute md:left-1/2 md:transform md:-translate-x-1/2 tool-prevent-click">
            <button onClick={() => setTool('none')} className={`p-2 rounded-lg transition-all ${tool === 'none' ? 'bg-primary text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" /></svg>
            </button>
            <div className="w-px h-6 bg-gray-700 mx-1"></div>
            <button onClick={() => setTool('marker')} className={`p-2 rounded-lg transition-all ${tool === 'marker' ? 'bg-red-500 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/10'}`} title="Pin Note">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path fillRule="evenodd" d="M12 2.25c-5.385 0-9.75 4.365-9.75 9.75s4.365 9.75 9.75 9.75 9.75-4.365 9.75-9.75S17.385 2.25 12 2.25zM12.75 9a.75.75 0 00-1.5 0v2.25H9a.75.75 0 000 1.5h2.25V15a.75.75 0 001.5 0v-2.25H15a.75.75 0 000-1.5h-2.25V9z" clipRule="evenodd" /><path d="M12 2.25a.75.75 0 01.75.75v2.25a.75.75 0 01-1.5 0V3a.75.75 0 01.75-.75zM12 21a.75.75 0 01.75.75v.75a.75.75 0 01-1.5 0v-.75a.75.75 0 01.75-.75zM3.75 12a.75.75 0 01-.75.75h-.75a.75.75 0 010-1.5h.75a.75.75 0 01.75.75zM21.75 12a.75.75 0 01-.75.75h-.75a.75.75 0 010-1.5h.75a.75.75 0 01.75.75z" /></svg>
            </button>
            <button onClick={() => setTool('rect')} className={`p-2 rounded-lg transition-all ${tool === 'rect' ? 'bg-red-500 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4h16v16H4z" /></svg>
            </button>
            <button onClick={() => setTool('pen')} className={`p-2 rounded-lg transition-all ${tool === 'pen' ? 'bg-red-500 text-white shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
            </button>
            <button onClick={() => setTool('text')} className={`p-2 rounded-lg transition-all ${tool === 'text' ? 'bg-yellow-400 text-black shadow-lg' : 'text-gray-400 hover:text-white hover:bg-white/10'}`}>
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
            </button>
             <div className="w-px h-6 bg-gray-700 mx-1"></div>
             <button onClick={undo} disabled={history.length === 0} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
            </button>
            <button onClick={clear} disabled={history.length === 0} className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
            </button>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-3 pointer-events-auto mt-4 md:mt-0 tool-prevent-click">
          
          {/* Online Save Button */}
          <button 
            id="save-btn"
            onClick={handleSaveOnline}
            disabled={isSaving}
            className="text-white bg-blue-600 hover:bg-blue-500 backdrop-blur-md px-4 py-2 rounded-full font-medium flex items-center gap-2 transition-all border border-blue-400 shadow-lg shadow-blue-500/20 whitespace-nowrap disabled:opacity-50"
          >
            {isSaving ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
            ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
            )}
            <span className="hidden sm:inline">Lưu Online</span>
          </button>

          <button 
            onClick={handleDownload}
            className="text-gray-300 hover:text-white bg-white/10 hover:bg-white/20 backdrop-blur-md px-3 py-2 rounded-full transition-all border border-white/10"
            title="Download Image with Annotations"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          </button>
          
          <button 
            onClick={() => {
                setShowDetails(!showDetails);
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-full backdrop-blur-md transition-all border ${showDetails ? 'bg-primary/90 border-primary text-white' : 'bg-black/40 border-white/20 text-white hover:bg-white/20'}`}
          >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
             </svg>
          </button>

        </div>
      </div>

      {/* Main Image Area with Canvas Overlay */}
      <div 
        ref={containerRef}
        className={`w-full h-full flex items-center justify-center relative select-none z-10 ${tool === 'none' ? 'cursor-default' : 'cursor-crosshair'}`}
      >
        <div className="relative inline-block shadow-2xl">
            <img 
              ref={imgRef}
              src={record.base64} 
              alt={record.title} 
              onLoad={updateLayout}
              className="block object-contain" 
              draggable={false}
              // Style is handled dynamically by updateLayout for max size
            />
            {/* Canvas overlay */}
            <canvas 
              ref={canvasRef}
              className="absolute top-0 left-0 touch-none"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
            />
            
            {/* Text/Marker Input Overlay */}
            {inputModal && (
              <div 
                className="absolute bg-white p-2 rounded-lg shadow-2xl border border-gray-200 flex flex-col gap-2 min-w-[200px]"
                style={{ 
                    top: inputModal.y, 
                    left: inputModal.x,
                    transform: 'translate(-50%, 10px)'
                }}
              >
                  <div className="text-xs font-bold text-gray-500 uppercase">{inputModal.type === 'marker' ? 'Ghi chú' : 'Nhãn dán'}</div>
                  <textarea
                    autoFocus
                    className="w-full border border-gray-300 rounded p-2 text-sm outline-none focus:ring-2 focus:ring-primary h-20"
                    value={inputModal.value}
                    onChange={(e) => setInputModal({ ...inputModal, value: e.target.value })}
                    onPaste={handleMarkerInputPaste}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            handleInputSubmit();
                        }
                        if (e.key === 'Escape') setInputModal(null);
                    }}
                    placeholder={inputModal.type === 'marker' ? "Nhập nội dung và dán ảnh..." : "Nhập nội dung..."}
                  />
                  {inputModal.image && (
                      <div className="relative aspect-video bg-gray-100 rounded border border-gray-200 overflow-hidden">
                          <img src={inputModal.image} className="w-full h-full object-contain" alt="Pasted" />
                          <button 
                            onClick={() => setInputModal({...inputModal, image: undefined})}
                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-0.5"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                          </button>
                      </div>
                  )}
                  <div className="flex justify-end gap-2">
                      <button onClick={() => setInputModal(null)} className="text-xs text-gray-500 hover:text-gray-800 px-2">Hủy</button>
                      <button onClick={handleInputSubmit} className="text-xs bg-primary text-white px-3 py-1 rounded hover:bg-primary/90">Thêm</button>
                  </div>
              </div>
            )}

            {/* Active Marker Popover */}
            {activeMarker && (
                <div 
                    className="absolute z-30"
                    style={{ top: activeMarker.y, left: activeMarker.x }}
                >
                    <div className="relative bg-white rounded-lg shadow-xl p-4 min-w-[200px] max-w-xs transform -translate-x-1/2 mt-4 animate-[fadeIn_0.1s_ease-out]">
                         {/* Close X */}
                        <button 
                            onClick={() => setActiveMarker(null)} 
                            className="absolute top-1 right-2 text-gray-400 hover:text-gray-600 text-lg"
                        >&times;</button>
                        
                        <div className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed mt-1">
                            {activeMarker.text}
                        </div>

                        {activeMarker.image && (
                            <div 
                              className="mt-2 rounded border border-gray-200 overflow-hidden cursor-pointer hover:opacity-90"
                              onClick={() => setViewingNoteImage(activeMarker.image!)}
                            >
                                <img src={activeMarker.image} alt="Attachment" className="w-full h-auto max-h-40 object-contain bg-gray-50" />
                            </div>
                        )}
                        
                        {/* Little Triangle Arrow */}
                        <div className="absolute -top-2 left-1/2 transform -translate-x-1/2 w-0 h-0 border-l-8 border-r-8 border-b-8 border-transparent border-b-white"></div>
                    </div>
                </div>
            )}
        </div>
      </div>

      {/* Details Overlay (Bottom Sheet) */}
      <div 
        className={`absolute bottom-0 left-0 right-0 bg-black/80 backdrop-blur-xl border-t border-white/10 p-6 md:p-8 transition-transform duration-300 ease-out z-20 tool-prevent-click max-h-[90vh] overflow-y-auto ${
          showDetails ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="max-w-4xl mx-auto">
            {/* Header in bottom sheet */}
            <div className="flex flex-col md:flex-row justify-between items-start mb-6 gap-4">
                <div>
                    <div className="flex items-center gap-3">
                        <h2 className="text-2xl font-bold text-white">{record.title}</h2>
                        <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${record.status === 'completed' ? 'bg-green-500 text-white' : 'bg-gray-600 text-gray-300'}`}>
                            {record.status === 'completed' ? 'Hoàn thành' : 'Đang chờ'}
                        </span>
                    </div>
                    <div className="text-sm text-gray-400 mt-1 flex flex-wrap items-center gap-3">
                        {record.project && (
                             <span className="bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded text-xs border border-indigo-500/30">
                                {record.project}
                             </span>
                        )}
                        <span className="text-gray-600">•</span>
                        <div className="flex items-center gap-1 text-gray-300">
                           <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                           </svg>
                           <span>{record.assignee || "Chưa giao"}</span>
                        </div>
                    </div>
                </div>

                {/* Timeline Info & Edit */}
                <div className="bg-white/5 p-4 rounded-xl border border-white/5 w-full md:w-auto">
                    {!isEditingTimeline ? (
                        <div className="flex flex-col md:flex-row gap-4 md:items-center justify-between">
                            <div className="flex flex-wrap gap-4 text-sm items-center">
                                <div>
                                    <span className="block text-gray-500 text-xs uppercase">Dự án</span>
                                    <span className="text-white font-medium">{record.project || "---"}</span>
                                </div>
                                <div className="hidden sm:block w-px bg-gray-700 h-8"></div>
                                <div>
                                    <span className="block text-gray-500 text-xs uppercase">Ngày giao</span>
                                    <span className="text-white font-mono">{formatDate(record.assignedDate || record.timestamp)}</span>
                                </div>
                                <div className="hidden sm:block w-px bg-gray-700 h-8"></div>
                                <div>
                                    <span className="block text-gray-500 text-xs uppercase">Hạn chót</span>
                                    <span className={`font-mono font-bold ${isUrgent ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                                        {formatDate(record.deadline)}
                                    </span>
                                </div>
                            </div>
                            
                            <div className="flex items-center gap-3 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-gray-700 md:pl-4">
                                <button 
                                    onClick={() => setIsEditingTimeline(true)}
                                    className="bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-md text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors whitespace-nowrap"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                    </svg>
                                    Sửa thông tin
                                </button>
                                
                                <button 
                                    id="status-btn"
                                    onClick={toggleStatus}
                                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all whitespace-nowrap ${record.status === 'completed' ? 'bg-gray-700 text-gray-300 hover:bg-gray-600' : 'bg-green-600 text-white hover:bg-green-500'}`}
                                >
                                    {record.status === 'completed' ? 'Đánh dấu Chưa xong' : 'Đánh dấu Hoàn thành'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-black/20 p-4 rounded-lg animate-[fadeIn_0.2s_ease-out] border border-white/10">
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                <div>
                                     <label className="block text-gray-400 text-xs uppercase mb-1">Dự án</label>
                                     <input 
                                         type="text" 
                                         value={editProject}
                                         onChange={(e) => setEditProject(e.target.value)}
                                         className="w-full bg-gray-800 border border-gray-600 text-white rounded px-2 py-2 text-sm focus:border-primary outline-none"
                                         placeholder="Tên dự án..."
                                     />
                                </div>
                                <div>
                                     <label className="block text-gray-400 text-xs uppercase mb-1">Người phụ trách</label>
                                     <select 
                                         value={editAssignee}
                                         onChange={(e) => setEditAssignee(e.target.value)}
                                         className="w-full bg-gray-800 border border-gray-600 text-white rounded px-2 py-2 text-sm focus:border-primary outline-none"
                                     >
                                         <option value="">Chọn nhân sự...</option>
                                         {users.map((user) => (
                                             <option key={user.id} value={user.name}>
                                                 {user.name}
                                             </option>
                                         ))}
                                     </select>
                                </div>
                                <div>
                                    <label className="block text-gray-400 text-xs uppercase mb-1">Ngày bắt đầu</label>
                                    <input 
                                        type="datetime-local" 
                                        value={editAssignedStr}
                                        onChange={(e) => handleEditAssignedDateChange(e.target.value)}
                                        className="w-full bg-gray-800 border border-gray-600 text-white rounded px-2 py-2 text-sm focus:border-primary outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-gray-400 text-xs uppercase mb-1">Số ngày hoàn thành</label>
                                    <div className="flex bg-gray-800 rounded border border-gray-600 overflow-hidden">
                                        <input 
                                            type="number" 
                                            min="0" 
                                            step="0.5"
                                            value={editDuration}
                                            onChange={(e) => handleEditDurationChange(e.target.value)}
                                            className="w-full bg-transparent text-white pl-2 py-2 outline-none text-sm"
                                        />
                                        <select 
                                            value={editDurationUnit}
                                            onChange={(e) => handleEditUnitChange(e.target.value as any)}
                                            className="bg-gray-700 text-white text-xs px-2 outline-none border-l border-gray-600"
                                        >
                                            <option value="days">Ngày</option>
                                            <option value="hours">Giờ</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-gray-400 text-xs uppercase mb-1">Hạn chót (Tự động tính)</label>
                                    <input 
                                        type="datetime-local" 
                                        value={editDeadlineStr}
                                        onChange={(e) => handleManualDeadlineChange(e.target.value)}
                                        className="w-full bg-gray-800 border border-gray-600 text-white rounded px-2 py-2 text-sm focus:border-primary outline-none"
                                    />
                                </div>
                             </div>
                             <div className="flex justify-end gap-2">
                                 <button onClick={handleCancelTimeline} className="text-gray-400 hover:text-white text-xs px-3 py-2">Hủy</button>
                                 <button onClick={handleSaveTimeline} className="bg-primary text-white px-4 py-2 rounded text-xs font-bold hover:bg-primary/90">Lưu thay đổi</button>
                             </div>
                        </div>
                    )}
                </div>
            </div>
            
            {/* Checklist Section */}
            <div className="mt-6 mb-6">
                <h3 className="text-white font-bold text-lg mb-3 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    Checklist công việc
                </h3>
                <div className="space-y-2">
                    {history.filter(a => a.type === 'marker' || a.type === 'text' || a.type === 'image').length === 0 && (
                        <p className="text-gray-500 italic text-sm">Chưa có ghi chú nào. Hãy dùng công cụ bút hoặc nhãn để thêm ghi chú trên ảnh.</p>
                    )}
                    {history.map((action, idx) => {
                        if (action.type !== 'marker' && action.type !== 'text' && action.type !== 'image') return null;
                        return (
                            <div key={idx} className="flex items-start gap-3 bg-white/5 p-3 rounded-lg border border-white/5 hover:bg-white/10 transition-colors group">
                                <div className="pt-0.5">
                                    <input 
                                        type="checkbox" 
                                        checked={action.isChecked || false}
                                        onChange={() => toggleCheck(idx)}
                                        className="w-5 h-5 rounded border-gray-500 text-primary focus:ring-primary bg-gray-700 cursor-pointer"
                                    />
                                </div>
                                <div className={`flex-1 ${action.isChecked ? 'opacity-50 line-through text-gray-500' : 'text-gray-200'}`}>
                                    {action.type === 'image' ? (
                                         <div className="text-sm font-medium italic text-gray-300">
                                            [Hình ảnh dán vào]
                                         </div>
                                    ) : (
                                        <div className="text-sm font-medium break-words">{action.text}</div>
                                    )}
                                    <div className="text-xs text-gray-500 flex items-center gap-1 mt-1">
                                        {action.type === 'marker' ? (
                                            <>
                                                <span className="w-2 h-2 rounded-full bg-red-500"></span>
                                                Nhãn dán (Pin)
                                            </>
                                        ) : action.type === 'image' ? (
                                            <>
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                                  <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                                                </svg>
                                                Ảnh dán trực tiếp
                                            </>
                                        ) : (
                                            <>
                                                <span className="w-2 h-2 rounded-sm bg-yellow-400"></span>
                                                Văn bản
                                            </>
                                        )}
                                        {action.image && (
                                            <span 
                                                className="flex items-center gap-1 text-primary cursor-pointer hover:underline ml-2"
                                                onClick={() => setViewingNoteImage(action.image!)}
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                                                </svg>
                                                Xem ảnh
                                            </span>
                                        )}
                                    </div>
                                </div>
                                {(action.image || action.type === 'image') && (
                                    <div 
                                        className="w-10 h-10 rounded border border-gray-600 overflow-hidden cursor-zoom-in flex-shrink-0"
                                        onClick={() => setViewingNoteImage(action.image || (action.type === 'image' ? action.image! : ''))}
                                    >
                                        <img src={action.image || (action.type === 'image' ? action.image! : '')} className="w-full h-full object-cover" alt="Thumb" />
                                    </div>
                                )}
                            </div>
                        )
                    })}
                </div>
            </div>

            <div className="prose prose-invert max-w-none border-t border-white/10 pt-6">
                {isEditingNote ? (
                    <div className="space-y-4">
                        <div className="relative">
                            <div
                                ref={noteEditorRef}
                                contentEditable
                                onInput={handleEditorInput}
                                onClick={handleEditorClick}
                                onKeyDown={handleEditorKeyDown}
                                onPaste={handleNotePaste}
                                className="w-full bg-gray-800 border border-gray-700 rounded-lg p-3 text-white focus:ring-2 focus:ring-primary outline-none min-h-[160px] overflow-y-auto"
                                style={{ whiteSpace: 'pre-wrap', maxHeight: 'none' }}
                                data-placeholder="Thêm ghi chú của bạn... Bạn có thể dán ảnh (Ctrl+V) trực tiếp vào đây."
                                onFocus={(e) => {
                                    if (!e.currentTarget.textContent?.trim()) {
                                        e.currentTarget.textContent = '';
                                    }
                                }}
                                onBlur={(e) => {
                                    if (!e.currentTarget.textContent?.trim()) {
                                        e.currentTarget.textContent = '';
                                    }
                                }}
                            />
                            <style>{`
                                [contenteditable][data-placeholder]:empty:before {
                                    content: attr(data-placeholder);
                                    color: #9ca3af;
                                    pointer-events: none;
                                }
                                [contenteditable] .image-link {
                                    user-select: none;
                                    -webkit-user-select: none;
                                }
                                [contenteditable] * {
                                    background: transparent !important;
                                    color: inherit !important;
                                    font-size: inherit !important;
                                    font-family: inherit !important;
                                    line-height: inherit !important;
                                }
                                [contenteditable] div,
                                [contenteditable] p {
                                    background: transparent !important;
                                    margin: 0 !important;
                                    padding: 0 !important;
                                    font-size: inherit !important;
                                    font-family: inherit !important;
                                    line-height: inherit !important;
                                    font-weight: inherit !important;
                                }
                            `}</style>
                            <div className="text-xs text-gray-400 absolute bottom-3 right-3 pointer-events-none bg-black/50 px-2 py-1 rounded">
                                Hỗ trợ dán ảnh (Ctrl+V)
                            </div>
                        </div>

                        {/* Upload Image Controls */}
                        <div className="flex flex-wrap gap-2 items-center">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                Upload ảnh
                            </button>
                            
                            <button
                                type="button"
                                onClick={() => setShowLinkInput(!showLinkInput)}
                                className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l3-3a4 4 0 00-5.656-5.656l-1.1 1.1" />
                                </svg>
                                Thêm link
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleFileUpload}
                                className="hidden"
                            />
                        </div>

                        {/* Link Input */}
                        {showLinkInput && (
                            <div className="flex gap-2 items-center bg-gray-800/50 p-3 rounded-lg border border-gray-700">
                                <input
                                    ref={linkInputRef}
                                    type="url"
                                    value={linkUrl}
                                    onChange={(e) => setLinkUrl(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault(); // Prevent form submission
                                            e.stopPropagation();
                                            // Blur and close immediately
                                            if (linkInputRef.current) {
                                                linkInputRef.current.blur();
                                            }
                                            handleAddLink();
                                        }
                                        if (e.key === 'Escape') {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setShowLinkInput(false);
                                            setLinkUrl('');
                                            if (linkInputRef.current) {
                                                linkInputRef.current.value = '';
                                                linkInputRef.current.blur();
                                            }
                                        }
                                    }}
                                    placeholder="Nhập link (https://...)"
                                    className="flex-1 bg-gray-700 border border-gray-600 text-white rounded px-3 py-2 text-sm focus:ring-2 focus:ring-primary outline-none"
                                    autoFocus
                                />
                                <button
                                    onClick={handleAddLink}
                                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded text-sm font-medium transition-colors"
                                >
                                    Thêm
                                </button>
                                <button
                                    onClick={() => {
                                        setShowLinkInput(false);
                                        setLinkUrl('');
                                    }}
                                    className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded text-sm transition-colors"
                                >
                                    Hủy
                                </button>
                            </div>
                        )}

                        {/* Image Management List (Edit Mode) - Only show if not completed */}
                        {noteImages.length > 0 && record.status !== 'completed' && (
                            <div className="bg-gray-800/30 border border-gray-700 rounded-lg p-3 mt-2">
                                <div className="text-xs text-gray-400 mb-2 font-medium">Ảnh đã thêm ({noteImages.length}):</div>
                                <div className="flex flex-wrap gap-2">
                                    {noteImages.map((imgStr, idx) => (
                                        <div key={idx} className="flex items-center gap-1.5 bg-gray-800/50 border border-gray-700 rounded px-2 py-1 group">
                                            <button
                                                onClick={() => setViewingNoteImage(imgStr)}
                                                className="text-primary hover:text-white text-sm font-medium transition-colors"
                                            >
                                                Ảnh {idx + 1}
                                            </button>
                                            <button 
                                                onClick={() => handleRemoveNoteImage(idx)}
                                                className="text-red-400 hover:text-red-300 transition-colors"
                                                title="Xóa ảnh"
                                            >
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                                </svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}


                        <div className="flex justify-end gap-3">
                            <button onClick={() => { 
                                setIsEditingNote(false); 
                                setNoteContent(record.description || ""); 
                                setNoteImages(record.noteImages || []);
                                // Reset editor content
                                if (noteEditorRef.current) {
                                    noteEditorRef.current.innerHTML = record.description || '';
                                }
                            }} className="px-4 py-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10">Hủy</button>
                            <button onClick={handleSaveOnline} className="px-4 py-2 rounded-lg bg-primary text-white hover:bg-primary/90">Lưu thay đổi</button>
                        </div>
                    </div>
                ) : (
                    <div>
                        {/* Render note content with clickable image links and regular links */}
                        <div 
                            className="text-gray-300 leading-relaxed text-lg whitespace-pre-wrap prose prose-invert max-w-none"
                            dangerouslySetInnerHTML={{ 
                                __html: (() => {
                                    let html = record.description || noteContent || "Chưa có mô tả.";
                                    // Remove all image-link references from HTML (images are shown separately)
                                    const tempDiv = document.createElement('div');
                                    tempDiv.innerHTML = html;
                                    const imageLinks = tempDiv.querySelectorAll('.image-link');
                                    imageLinks.forEach(link => {
                                        // Remove the image-link but keep surrounding text
                                        const parent = link.parentNode;
                                        if (parent) {
                                            const textBefore = link.previousSibling?.textContent || '';
                                            const textAfter = link.nextSibling?.textContent || '';
                                            // If there's text before or after, keep it, otherwise remove the link
                                            if (textBefore.trim() || textAfter.trim()) {
                                                parent.removeChild(link);
                                            } else {
                                                parent.removeChild(link);
                                            }
                                        }
                                    });
                                    
                                    // Also remove any standalone "Ảnh X" text
                                    const walker = document.createTreeWalker(
                                        tempDiv,
                                        NodeFilter.SHOW_TEXT,
                                        null
                                    );
                                    let node;
                                    while (node = walker.nextNode()) {
                                        if (node.textContent && /Ảnh\s+\d+/.test(node.textContent)) {
                                            const text = node.textContent;
                                            const cleaned = text.replace(/\s*Ảnh\s+\d+\s*/g, ' ').trim();
                                            node.textContent = cleaned || '';
                                        }
                                    }
                                    
                                    html = tempDiv.innerHTML;
                                    return html;
                                })()
                            }}
                            onClick={(e) => {
                                // Regular links (<a> tags) will work normally - let them open in new tab
                            }}
                            style={{
                                wordBreak: 'break-word'
                            }}
                        />
                        <style>{`
                            .prose a {
                                color: #60a5fa !important;
                                text-decoration: underline !important;
                                cursor: pointer !important;
                            }
                            .prose a:hover {
                                color: #93c5fd !important;
                            }
                        `}</style>

                        {/* Note Images Gallery - Separate section */}
                        {noteImages.length > 0 && record.status !== 'completed' && (
                            <div className="mt-6 pt-6 border-t border-white/10">
                                <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                    Ảnh đính kèm ({noteImages.length})
                                </h3>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                    {noteImages.map((imgStr, idx) => (
                                        <div 
                                            key={idx}
                                            onClick={() => setViewingNoteImage(imgStr)}
                                            className="relative aspect-square rounded-lg overflow-hidden border border-gray-700 bg-gray-800 cursor-pointer hover:border-primary transition-colors group"
                                        >
                                            <img 
                                                src={imgStr} 
                                                alt={`Ảnh ${idx + 1}`}
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                                            />
                                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                                                </svg>
                                            </div>
                                            <div className="absolute bottom-1 left-1 bg-black/60 text-white text-xs px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                                                Ảnh {idx + 1}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <button onClick={() => setIsEditingNote(true)} className="mt-4 text-primary hover:text-white text-sm font-bold flex items-center gap-1">Chỉnh sửa mô tả</button>
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
  );
};