---
version: "1.0.0"
name: "accenture — 极简锐紫 (Editorial Electric)"
description: "基于方案 A（极简锐紫）定稿，左上角品牌标识文案统一为 accenture（替换原 Ontexus）。以经典电光紫 (#A100FF) 为核心品牌色，遵循 60-30-10 黄金法则：纯白与极浅冷灰构建高对比度极简编辑式画布，锐利 1px 细线勾勒信息骨架，电光紫克制聚焦于主行动点、激活指示与全局搜索焦点。"

brand:
  wordmark: "accenture"
  accent-mark: ">"
  placement: "左上角侧栏顶部导航品牌区（替换原 Ontexus 文案）"

colors:
  primary:
    6: "#A100FF"
    5: "#B833FF"
    7: "#7500C0"
    1: "#F8EEFF"
  secondary:
    6: "#460073"
    5: "#5F1A91"
    7: "#2E004D"
    1: "#F3E8FA"
  neutral:
    bg-layout: "#F7F7F9"
    bg-container: "#FFFFFF"
    border: "#E4E4E9"
    divider: "#EFEFF3"
    text-primary: "#14141A"
    text-secondary: "#5C5C6E"
    text-disabled: "#9E9EAE"
  status:
    success: { 1: "#DCFCE7", 6: "#15803D", 7: "#166534" }
    warning: { 1: "#FEF3C7", 6: "#B45309", 7: "#92400E" }
    error: { 1: "#FEE2E2", 6: "#DC2626", 7: "#B91C1C" }
    info: { 1: "#EDE9FE", 6: "#6D28D9", 7: "#5B21B6" }

typography:
  font-family: "'Inter', 'PingFang SC', 'Microsoft YaHei', -apple-system, BlinkMacSystemFont, sans-serif"
  h1: { size: "28px", weight: "700", line-height: "36px" }
  h2: { size: "20px", weight: "600", line-height: "28px" }
  h3: { size: "16px", weight: "600", line-height: "24px" }
  body-md: { size: "14px", weight: "400", line-height: "22px" }
  caption: { size: "12px", weight: "400", line-height: "18px" }
  mono: { font-family: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace" }

spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"

rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  full: "9999px"

components:
  basics:
    Button:
      description: "最小可点击触发单元，覆盖主行动、次要操作、幽灵按钮与危险删除。"
      variants:
        primary: { bg: "colors.primary.6", text: "#FFFFFF", hover-bg: "colors.primary.5", active-bg: "colors.primary.7" }
        secondary: { bg: "#FFFFFF", text: "colors.neutral.text-primary", border: "colors.neutral.border", hover-bg: "colors.primary.1", hover-border: "colors.primary.6" }
        ghost: { bg: "transparent", text: "colors.neutral.text-secondary", hover-bg: "colors.neutral.divider", hover-text: "colors.neutral.text-primary" }
        danger: { bg: "colors.status.error.6", text: "#FFFFFF", hover-bg: "colors.status.error.7" }
      sizes:
        sm: { padding: "4px 10px", font-size: "12px" }
        md: { padding: "8px 16px", font-size: "14px" }
        lg: { padding: "10px 20px", font-size: "14px" }
      states:
        disabled: { opacity: "0.45", cursor: "not-allowed" }
      radius: "rounded.sm"
    Input:
      description: "文本、日期、筛选与全局搜索输入控件。"
      variants:
        default: { bg: "#FFFFFF", border: "colors.neutral.border", focus-border: "colors.primary.6", radius: "rounded.sm" }
        search-pill: { bg: "#FFFFFF", border: "2px solid colors.primary.6", radius: "rounded.full" }
      states:
        error: { border: "colors.status.error.6" }
        disabled: { bg: "colors.neutral.bg-layout", text: "colors.neutral.text-disabled" }
    Select:
      description: "下拉选择器（如分页条数、模型选择、领域筛选）。"
      border: "colors.neutral.border"
      focus-border: "colors.primary.6"
      radius: "rounded.sm"
    Badge:
      description: "状态胶囊与模式标签（替代分散的 StatusBadge 样式）。"
      variants:
        draft: { bg: "colors.neutral.divider", text: "colors.neutral.text-secondary" }
        creating: { bg: "colors.status.info.1", text: "colors.status.info.6" }
        created: { bg: "colors.status.success.1", text: "colors.status.success.6" }
        published: { bg: "colors.primary.1", text: "colors.primary.7" }
        archived: { bg: "colors.status.warning.1", text: "colors.status.warning.6" }
      radius: "rounded.full"
    Checkbox:
      description: "表格批量勾选与配置开关基础项。"
      checked-bg: "colors.primary.6"
      border: "colors.neutral.border"
      radius: "rounded.sm"
    Tabs:
      description: "页面内视图切换（本体详情 Tab、智能体分区 Tab、管道子 Tab），采用底部 2px 电光紫指示线。"
      variants:
        underline: { active-border: "colors.primary.6", active-text: "colors.primary.6", inactive-text: "colors.neutral.text-secondary" }
        pill: { active-bg: "colors.primary.1", active-text: "colors.primary.7" }
    Modal:
      description: "就地确认与轻量表单弹窗（含 ConfirmDialog、SourceAccessDialog）。"
      bg: "colors.neutral.bg-container"
      backdrop: "rgba(20, 20, 26, 0.45)"
      radius: "rounded.md"
    Drawer:
      description: "详情侧滑抽屉，践行足不出户原则用于实体/规则/审批详情查看与编辑。"
      bg: "colors.neutral.bg-container"
      border: "colors.neutral.border"
      radius: "0"
    Tooltip:
      description: "长文本截断溢出与图标提示浮层。"
      bg: "colors.neutral.text-primary"
      text: "#FFFFFF"
      radius: "rounded.sm"

  composites:
    AppShell:
      description: "全局左侧可折叠导航栏 + 右侧弹性主工作区框架。纯白导航底 + 左侧 3px 电光紫激活指示条；左上角品牌标识文案统一使用 accenture（搭配电光紫 > 标识，替换原 Ontexus 文案）。"
      variants:
        expanded: { width: "224px", brand-text: "accenture" }
        collapsed: { width: "64px", brand-mark: ">" }
    StatCard:
      description: "总览页核心 KPI 指标卡片，纯白底 + 1px 锐利边框 + 顶部 2px 紫阶色条，数字右对齐等宽呈现。"
      bg: "colors.neutral.bg-container"
      border: "colors.neutral.border"
      radius: "rounded.md"
      padding: "spacing.lg"
    DataTable:
      description: "结构化数据列表容器（本体列表、实体表、审批队列、管道列表），支持批量勾选条与右对齐数值列。"
      header-bg: "colors.neutral.bg-layout"
      row-hover-bg: "colors.primary.1"
      border: "colors.neutral.border"
      radius: "rounded.md"
    FilterBar:
      description: "列表顶部多条件筛选工具栏（ID/名称/日期/清除筛选/结果计数）。"
      gap: "spacing.sm"
    TablePagination:
      description: "统一分页条，激活页码使用 primary.6 填充。"
      active-bg: "colors.primary.6"
    EmptyState:
      description: "空数据占位骨架，包含线性紫色插画、说明文案与引导 CTA。"
      padding: "spacing.xxl"
    ProgressBar:
      description: "置信度条 (ConfidenceBar) 与领域分布横向进度条。"
      variants:
        brand: { fill: "colors.primary.6", track: "colors.neutral.divider" }
        semantic: { high: "colors.status.success.6", medium: "colors.status.warning.6", low: "colors.status.error.6" }

  business:
    OntologyPublicationPanel:
      description: "本体生命周期发布控制条（草稿/脏状态提示/发布新版本/归档操作）。"
      variants:
        clean: { border: "colors.neutral.border", bg: "colors.neutral.bg-container" }
        dirty: { border: "colors.primary.6", bg: "colors.primary.1" }
    OntologyGraphCanvas:
      description: "基于 Cytoscape.js 整体封装的本体知识图谱可视化画布（第三方图形库整体组件，不拆分内部节点元素），节点主色映射 primary.6 / secondary.6。"
    PipelineDagBuilder:
      description: "基于 @xyflow/react (ReactFlow) 整体封装的数据管道 DAG 编排画布（第三方流程库整体组件），连线与选中态映射 primary.6。"
    AgentChatWorkspace:
      description: "智能体流式对话工作区，包含基于 marked 整体封装的 Markdown 渲染区、工具调用轨迹与澄清确认卡片。"
      variants:
        streaming: { indicator: "colors.primary.6" }
        awaiting-approval: { border: "colors.status.warning.6", bg: "colors.status.warning.1" }
    RuntimeGovernancePanel:
      description: "运行时治理与审批流面板（ActionPlan / Sandbox / ApprovalQueue / Reconciliation 共用任务状态与差异对比视图）。"
      variants:
        pending: { accent: "colors.status.warning.6" }
        approved: { accent: "colors.status.success.6" }
        rejected: { accent: "colors.status.error.6" }
---

# accenture Design System — 极简锐紫 (Editorial Electric)

## 1. Overview & Color Palette Strategy
- **品牌标识 (Brand Identity)**: 左上角全局导航栏品牌文案统一为 `accenture`（搭配 `#A100FF` 电光紫 `>` 标识，替换原 `Ontexus` 文案），导航收起态仅展示 `>` 品牌徽记。
- **60% Dominant (中性底色)**: 纯白容器 (`#FFFFFF`) 与极浅冷灰画布 (`#F7F7F9`) 占据约 70% 面积，复刻高净度编辑式视觉。
- **30% Secondary (结构信息)**: 深炭黑文字 (`#14141A`)、冷灰副文本 (`#5C5C6E`)、锐利 1px 细边框 (`#E4E4E9`) 与深梅紫辅助色 (`#460073`) 构成清晰层级。
- **10% Accent (行动与反馈)**: 高饱和电光紫 (`#A100FF`) 严格控制在 10% 以内，仅用于核心 CTA、搜索框胶囊描边、Tab 激活下划线与侧栏左侧 3px 激活指示条。

## 2. Typography & Rhythm Layout
- **对齐秩序**: 表单标签右对齐 + 输入框左对齐；KPI 数字、表格数量列（实体数、关系数、逻辑数）强制等宽字体右对齐。
- **间距节奏**: 严格遵循 8px 步进体系 (`4/8/16/24/32/48px`)，卡片内边距统一 `24px`，模块间距 `24px`。
- **无障碍保障**: 主文字 `#14141A` 在 `#FFFFFF` 上对比度 > 16:1；主按钮白字在 `#A100FF` 及 Hover/Active 态下确保可读性（大字号/加粗或深紫 `#7500C0` 文本态满足 WCAG AA 4.5:1 要求）。

## 3. Interaction Dynamics & Flow Control
- **足不出户 (Stay Here)**: 实体编辑、规则详情、审批确认优先使用 Drawer 与 Modal 就地完成，保持上下文心流不中断。
- **即时反馈**: 按钮、表格行、Tab 在 150ms 内平滑过渡；数据加载统一使用浅灰脉冲骨架屏（Skeleton Screen）。

## 4. Edge Cases & Adaptation Layout
- **宽窄屏响应式 (24-Grid)**: 左侧导航可折叠 (`224px` ↔ `64px`)，右侧主工作区基于 24 栅格弹性伸缩。
- **文本溢出与空状态**: 表格超长名称单行截断 + Hover Tooltip；无数据态提供极简线性紫色插画 + 说明文案 + 引导新建按钮。

## 5. Do's & Don'ts
- **DO**: 坚持 1px 锐利边框与扁平结构；让 `#A100FF` 作为视觉焦点而非大面积铺底；左上角品牌区统一呈现 `accenture`。
- **DON'T**: 严禁使用纯黑 `#000000` 文字；严禁在单页堆砌超过两个电光紫实心主按钮；严禁使用厚重弥散阴影破坏极简锐利感。
