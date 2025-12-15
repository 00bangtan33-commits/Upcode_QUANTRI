export interface DrawAction {
  type: 'path' | 'rect' | 'text' | 'marker' | 'image';
  color: string;
  width: number;
  // Path specific
  points?: { x: number; y: number }[];
  // Rect specific
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  // Text & Marker specific
  text?: string;
  // Checklist status
  isChecked?: boolean;
  // Attachment
  image?: string;
}

export interface ThreadComment {
  id: string;
  userId: string;
  userName: string;
  text: string;
  timestamp: number;
  reactions?: { emoji: string; users: string[] }[];
}

export interface Reaction {
  emoji: string;
  users: string[];
}

export interface ImageRecord {
  id?: string;
  base64: string;
  title: string;
  category: string;
  description: string;
  timestamp: number;
  annotations?: DrawAction[]; 
  // Note Attachments
  noteImages?: string[]; 
  // New Task Fields
  assignedDate?: number; // Timestamp
  deadline?: number;     // Timestamp
  status?: 'backlog' | 'waiting' | 'todo' | 'in_progress' | 'completed' | 'pending'; // 'pending' kept for backward compatibility
  duration?: number;
  durationUnit?: 'hours' | 'days';
  // Personnel
  assignee?: string;
  // Project
  project?: string;
  // Slack-like Features
  threads?: ThreadComment[];
  reactions?: Reaction[];
  mentions?: string[]; // Array of user IDs mentioned in description
}

export interface Skill {
    id?: string;
    name: string;
    description?: string;
    category?: string;
    requiredLevel?: number; // 1-5 or 1-10
}

export interface UserSkill {
    skillId: string;
    skillName: string;
    level: number; // Current level 1-5 or 1-10
    completed: boolean;
    completedDate?: number; // Timestamp
}

export interface User {
    id?: string;
    name: string;
    email: string;
    password: string; // Storing plain text as requested for the view, but not recommended for prod
    role: 'admin' | 'user' | string; // Allow custom roles
    rank?: string; // e.g., "Junior", "Middle", "Senior", "Lead"
    rating?: number; // Overall rating/score
    skills?: UserSkill[]; // Array of user's skills
}

export interface AnalysisResult {
  title: string;
  category: string;
  description: string;
}

export const CATEGORIES = [
  "General",
  "Work/Office",
  "Design/UI",
  "Receipts/Invoices",
  "Personal",
  "Screenshots",
  "Memes"
];