# 多维磁盘文件夹结构管理系统 - 初始开发文档

## 项目概述

**产品名称**：FolderMatrix

**定位**：面向注重文件管理规范性的用户（如设计师、工程师、研究者），打造一款**多维可视化、支持分类标签体系、严格管控操作**的桌面级磁盘目录管理器。它不仅是一个文件浏览器，更是一套可落地的**文件夹结构规范管理框架**。

**核心亮点**：
- **多维度视图体系**：打破单一列表局限，提供树状、表格、空间占比图等多种观察视角
- **规范化分类系统**：可为目录/文件打标签、分类型，将"项目框架"与"物理文件"解耦管理
- **安全管控**：所有不可逆操作（删、改、移）均内置二次确认与回收站机制
- **实时监控**：路径感知、文件变更皆实时反应，所见即所得

---

## 技术栈

| 层级 | 技术选型 |
|------|----------|
| 桌面壳 | Electron 33 |
| 界面框架 | React 18 + TypeScript |
| UI组件库 | Ant Design 5.x |
| 图标库 | @ant-design/icons |
| 图表库 | ECharts 5.x (echarts-for-react) |
| 状态管理 | Zustand 5.x |
| 数据库 | better-sqlite3 (WAL模式) |
| 文件监控 | chokidar |
| 文件操作 | fs-extra |
| 构建工具 | Vite 6 |
| 打包工具 | electron-builder |

---

## 项目结构

```
FolderMatrix/
├── scripts/
│   ├── dev.js              # 开发启动脚本
│   └── build.js            # 构建打包脚本
├── src/
│   ├── main/               # Electron 主进程
│   │   ├── main.ts         # 主进程入口，窗口/菜单/IPC注册
│   │   ├── preload.ts      # 预加载脚本，暴露安全API
│   │   ├── file-service.ts # 文件操作服务
│   │   ├── database.ts     # SQLite数据库服务
│   │   ├── scanner-service.ts # 后台磁盘扫描服务
│   │   └── file-watcher.ts # 文件变更监听服务
│   ├── renderer/           # 渲染进程（React前端）
│   │   ├── index.html      # HTML入口
│   │   └── src/
│   │       ├── main.tsx    # React入口
│   │       ├── App.tsx     # 应用根组件
│   │       ├── App.css     # 全局样式
│   │       ├── components/
│   │       │   ├── Layout/       # 布局组件
│   │       │   ├── FileList/     # 文件列表视图
│   │       │   ├── FileTree/     # 目录树视图
│   │       │   ├── Toolbar/      # 工具栏组件
│   │       │   ├── Breadcrumb/   # 面包屑导航
│   │       │   ├── TreemapView/  # 空间占比图视图
│   │       │   └── TagView/      # 分类标签视图
│   │       ├── store/
│   │       │   └── index.ts      # Zustand状态管理
│   │       ├── utils/
│   │       │   └── index.ts      # 工具函数
│   │       └── types/
│   │           └── electron.d.ts # Electron API类型声明
│   └── shared/
│       └── types.ts        # 共享类型定义
├── package.json
├── tsconfig.json           # 前端TypeScript配置
├── tsconfig.main.json      # 主进程TypeScript配置
├── tsconfig.preload.json   # 预加载脚本配置
├── vite.config.ts          # Vite构建配置
└── .gitignore
```

---

## 核心功能模块

### 1. 多维化视图与导航系统
- 经典列表/树状视图（类资源管理器）
- 空间占比示意图（Treemap矩形树图）
- 分类标签视图（虚拟分类树）
- 面包屑路径导航与手动路径输入

### 2. 完整的增删改查与确认机制
- 新建文件夹/文件
- 删除（移入回收站/彻底删除）+ 二次确认对话框
- 重命名/移动 + 同名冲突处理
- 搜索与筛选（关键字/标签/文件类型/日期范围）

### 3. 分类与规范性框架
- 自定义多级分类体系
- 文件/文件夹标签标记
- 预设目录结构模板
- 结构快照与对比

### 4. 磁盘扫描与实时监控
- 后台磁盘大小扫描
- chokidar文件系统实时监控

---

## 实施路线图

### V1.0 核心框架（当前阶段）
- [x] 搭建 Electron + React + TypeScript + Vite 开发环境
- [x] 实现双面板经典视图（目录树 + 文件列表）
- [x] 实现完整的文件增删改查与确认机制
- [x] 实现路径导航与面包屑控件
- [x] 实现 Treemap 空间占比图
- [x] 实现 SQLite 数据库层（标签/书签/模板/快照）
- [ ] 集成 chokidar 文件实时监控
- [ ] 实现标签分类视图的完整交互

### V1.5 监控与统计（规划中）
- [ ] 集成 chokidar，实现实时目录监控
- [ ] 后台扫描与空间统计逻辑
- [ ] Sunburst 旭日图视图
- [ ] 优化 Treemap 交互体验

### V2.0 规范管理（规划中）
- [ ] 自定义分类标签系统完整功能
- [ ] 目录结构模板保存与生成
- [ ] 结构快照与对比
- [ ] 全局搜索功能

### V2.5 体验优化与拓展（规划中）
- [ ] 多标签页浏览
- [ ] 深色模式与自定义主题
- [ ] 快捷键体系完善
- [ ] 性能优化

---

## 开发规范

1. **代码风格**：使用 TypeScript 严格模式，遵循 ESLint 规则
2. **状态管理**：优先使用 Zustand store，避免 prop drilling
3. **IPC通信**：所有 Electron 主进程与渲染进程通信通过 preload.ts 中定义的安全API
4. **文件操作**：所有不可逆操作必须经过二次确认
5. **错误处理**：所有异步操作必须包含 try-catch 错误处理
6. **文档同步**：每次开发操作完成后，必须更新相关文档

---

## 构建与运行

```bash
# 开发模式（前端开发）
npm run dev

# 开发模式（Electron完整应用）
npm run dev:electron

# 类型检查
npm run typecheck

# 构建Electron应用
npm run electron:build
```
