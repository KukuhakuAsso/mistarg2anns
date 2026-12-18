// 功能窗口定义：路由名 → 标题 / 图标 / 视图组件 / 默认尺寸。
import CountdownView from "@/views/CountdownView.vue";
import RegisterView from "@/views/RegisterView.vue";
import TeamView from "@/views/TeamView.vue";
import MessageView from "@/views/MessageView.vue";
import MilestoneView from "@/views/MilestoneView.vue";
import ArchiveSearchView from "@/views/ArchiveSearchView.vue";
import CommunicationView from "@/views/CommunicationView.vue";
import ToolsView from "@/views/ToolsView.vue";
import TimelineView from "@/views/TimelineView.vue";
import ChangePasswordView from "@/views/ChangePasswordView.vue";
import ForgotPasswordView from "@/views/ForgotPasswordView.vue";
import AppealView from "@/views/AppealView.vue";

export const WINDOW_APPS = {
    countdown: {
        title: "赛事倒计时",
        icon: "hourglass",
        component: CountdownView,
        path: "/countdown",
        width: 900,
        height: 660,
    },
    register: {
        title: "用户",
        icon: "user",
        component: RegisterView,
        path: "/register",
        width: 640,
        height: 700,
    },
    team: {
        title: "我的队伍",
        icon: "users",
        component: TeamView,
        path: "/team",
        width: 780,
        height: 720,
    },
    messages: {
        title: "站内信",
        icon: "chat",
        component: MessageView,
        path: "/messages",
        width: 1040,
        height: 740,
    },
    milestone: {
        title: "里程碑",
        icon: "flag",
        component: MilestoneView,
        path: "/milestone",
        width: 820,
        height: 700,
    },
    archive: {
        title: "档案检索",
        icon: "search",
        component: ArchiveSearchView,
        path: "/archive",
        width: 960,
        height: 720,
    },
    communication: {
        title: "通讯",
        icon: "megaphone",
        component: CommunicationView,
        path: "/communication",
        width: 920,
        height: 680,
    },
    tools: {
        title: "工具",
        icon: "wrench",
        component: ToolsView,
        path: "/tools",
        width: 920,
        height: 700,
    },
    timeline: {
        title: "时间线",
        icon: "clock",
        component: TimelineView,
        path: "/timeline",
        width: 920,
        height: 720,
    },
    password: {
        title: "修改密码",
        icon: "lock",
        component: ChangePasswordView,
        path: "/password",
        width: 700,
        height: 640,
    },
    forgot: {
        title: "找回密码",
        icon: "key",
        component: ForgotPasswordView,
        path: "/forgot",
        width: 700,
        height: 640,
    },
    appeal: {
        title: "我的申诉",
        icon: "shield",
        component: AppealView,
        path: "/appeal",
        width: 920,
        height: 720,
    },
};

// 把路由对象转成窗口描述符；桌面或无对应功能的路由返回 null。
export function windowDescriptorForRoute(route, folders = []) {
    if (!route) return null;

    if (route.name === "folder") {
        const folderId = route.params?.folderId ?? "";
        if (!folderId) return null;
        const folder = folders.find((item) => item.id === folderId) ?? null;
        return {
            id: `folder:${folderId}`,
            kind: "folder",
            key: folderId,
            path: `/folder/${folderId}`,
            title: folder?.name || "档案",
            icon: "folder",
            width: 1060,
            height: 760,
        };
    }

    const app = WINDOW_APPS[route.name];
    if (!app) return null;

    return {
        id: `feature:${route.name}`,
        kind: "feature",
        key: route.name,
        path: app.path,
        title: app.title,
        icon: app.icon,
        width: app.width,
        height: app.height,
    };
}
