// 桌面左侧启动栏的功能入口：id 即路由名（同时对应窗口功能名）。
export const DOCK_APPS = [
  { id: "register", name: "用户", icon: "user", description: "登录 / 注册与账户" },
  { id: "team", name: "队伍", icon: "users", description: "组队与参赛确认" },
  { id: "messages", name: "站内信", icon: "chat", description: "站内信与公告" },
  { id: "milestone", name: "里程碑", icon: "flag", description: "进度与里程碑" },
  { id: "archive", name: "档案检索", icon: "search", description: "检索档案记录" },
  { id: "communication", name: "通讯", icon: "megaphone", description: "通讯与联络" },
  { id: "tools", name: "工具", icon: "wrench", description: "筛查与处理工具" },
  { id: "timeline", name: "时间线", icon: "clock", description: "剧情事件时间轴" },
  { id: "countdown", name: "倒计时", icon: "hourglass", description: "开赛倒计时" },
  { id: "appeal", name: "申诉", icon: "shield", description: "封禁 / 禁言申诉" },
];
