# Upcode Quản trị - Cấu trúc dự án

## Cấu trúc thư mục

```
Upcode_Quản trị/
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
├── vercel.json
├── DEPLOY_VERCEL.md
├── PROJECT_STRUCTURE.md
│
├── components/                    # React Components
│   ├── ImageCard.tsx              # Hiển thị task card (list/grid)
│   ├── ProjectCard.tsx            # Hiển thị project card
│   ├── CategoryCard.tsx          # Hiển thị category card
│   ├── ImageDetailModal.tsx      # Modal chi tiết task với annotations
│   ├── PersonnelManager.tsx      # Quản lý nhân sự & skills
│   ├── Sidebar.tsx               # Sidebar navigation (Slack-style)
│   ├── KanbanBoard.tsx           # Bảng Kanban với drag & drop
│   ├── TimelineView.tsx          # Timeline/Gantt chart view
│   ├── SkillsManager.tsx         # Quản lý skills
│   ├── WorkloadView.tsx          # Phân bổ công việc theo nhân sự
│   ├── Login.tsx                 # Màn hình đăng nhập
│   ├── LoadingSpinner.tsx        # Loading component
│   └── ErrorBoundary.tsx         # Error boundary
│
├── services/                      # Services & API
│   ├── firebaseService.ts        # Firebase Realtime Database operations
│   └── geminiService.ts          # Google Gemini AI analysis
│
├── types.ts                       # TypeScript type definitions
│
├── App.tsx                        # Main application component
│
└── dist/                          # Build output (generated)
```

## Mô tả các thành phần chính

### Components

#### **ImageCard.tsx**
- Hiển thị task dạng list hoặc grid
- Hiển thị thumbnail, title, category, deadline
- Click để mở ImageDetailModal

#### **ImageDetailModal.tsx**
- Modal full-screen để xem/sửa task
- Canvas để vẽ annotations (paths, rectangles, text, markers)
- Note editor với contentEditable (hỗ trợ paste ảnh, links)
- Timeline info (assignedDate, deadline, duration)
- Drag & drop notes trên canvas

#### **PersonnelManager.tsx**
- Quản lý nhân sự (thêm, sửa, xóa)
- Bảng đánh giá Rank & Skills
- Modal quản lý skills cho từng nhân sự
- Modal sửa thông tin nhân sự

#### **KanbanBoard.tsx**
- Bảng Kanban với 5 cột: Huỷ, Chờ, Cần thực hiện, Đang tiến hành, Hoàn thành
- Drag & drop tasks giữa các cột
- Filter theo ngày, deadline, nhân sự, dự án
- Header với color tabs
- Right sidebar hiển thị avatars nhân sự

#### **TimelineView.tsx**
- Timeline/Gantt chart view
- Task bars với màu theo trạng thái
- Chiều dài task bar theo số ngày (assignedDate → deadline)
- Filter theo dự án và nhân sự
- Drag để thay đổi thời gian task

#### **Sidebar.tsx**
- Sidebar navigation kiểu Slack
- Danh sách dự án
- Navigation links (Bảng công việc, Timeline, Skills, Nhân sự)

### Services

#### **firebaseService.ts**
- `fetchImages()` - Lấy danh sách tasks
- `saveImage()` - Tạo task mới
- `updateImage()` - Cập nhật task
- `deleteImage()` - Xóa task
- `fetchUsers()` - Lấy danh sách users
- `saveUser()` - Tạo user mới
- `updateUser()` - Cập nhật user
- `deleteUser()` - Xóa user

#### **geminiService.ts**
- `analyzeImage()` - Phân tích ảnh bằng Google Gemini AI
- Tự động điền title, category, description

### Types

#### **types.ts**
- `ImageRecord` - Task/Image record
- `User` - User account
- `Skill` - Skill definition
- `UserSkill` - User's skill progress
- `DrawAction` - Annotation action
- `ThreadComment` - Comment/thread
- `Reaction` - Emoji reaction

## Tính năng chính

### 1. Quản lý Tasks
- Upload ảnh và tự động phân tích bằng AI
- Gán nhân sự, dự án, deadline
- Vẽ annotations trên ảnh
- Thêm notes với ảnh và links
- Drag & drop notes trên canvas

### 2. Kanban Board
- 5 trạng thái: Huỷ, Chờ, Cần thực hiện, Đang tiến hành, Hoàn thành
- Drag & drop giữa các cột
- Filter đa tiêu chí
- Group theo category

### 3. Timeline View
- Gantt chart hiển thị tasks theo thời gian
- Màu sắc theo trạng thái
- Chiều dài task bar = số ngày từ assignedDate đến deadline
- Filter theo dự án và nhân sự

### 4. Quản lý Nhân sự
- Thêm/sửa/xóa nhân sự
- Đánh giá Rank & Rating
- Quản lý Skills cho từng nhân sự
- Theo dõi tiến độ hoàn thành skills

### 5. Quản lý Skills
- Định nghĩa skills (name, description, category, required level)
- Lưu trong localStorage

### 6. Workload View
- Phân bổ công việc theo nhân sự
- Biểu đồ workload
- Cards hiển thị task counts, progress, time estimates

## Tech Stack

- **Frontend**: React + TypeScript
- **Styling**: Tailwind CSS
- **Backend**: Firebase Realtime Database
- **AI**: Google Gemini API
- **Build**: Vite
- **Deployment**: Vercel

## Scripts

```bash
npm install      # Cài đặt dependencies
npm run dev      # Chạy development server
npm run build    # Build production
npm run preview  # Preview production build
```

## Cấu hình

- `vite.config.ts` - Vite configuration
- `tsconfig.json` - TypeScript configuration
- `vercel.json` - Vercel deployment configuration
- `.env` - Environment variables (Firebase, Gemini API keys)



