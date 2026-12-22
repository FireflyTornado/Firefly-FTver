import type { Options } from "../apps/chat/session";

type Field<T> = {
	label: string;
	default: T;
	allowUserChange: boolean;
} & (T extends string
	? { choices: string[] }
	: T extends number
		? { min: number; max: number }
		: unknown);
export const teaFields: { [K in keyof Options]: Field<Options[K]> } = {
	theme: {
		label: "主题",
		default: "跟随桌面",
		choices: ["跟随桌面", "晨露", "流萤"],
		allowUserChange: true,
	},
	compact: { label: "单侧紧凑排列", default: false, allowUserChange: true },
	font: {
		label: "消息字号",
		default: 15,
		min: 12,
		max: 22,
		allowUserChange: true,
	},
	sky: { label: "山景背景", default: true, allowUserChange: true },
	light: {
		label: "背景亮度",
		default: 100,
		min: 30,
		max: 120,
		allowUserChange: true,
	},
	ctrl: {
		label: "使用 Ctrl / ⌘ + Enter 发送",
		default: false,
		allowUserChange: true,
	},
	receipts: {
		label: "向其他人显示我的已读状态",
		default: true,
		allowUserChange: true,
	},
	notify: {
		label: "通知",
		default: "与我相关",
		choices: ["与我相关", "仅提及", "全部消息", "关闭"],
		allowUserChange: true,
	},
	quiet: { label: "免打扰", default: false, allowUserChange: true },
	sound: { label: "提示音", default: false, allowUserChange: true },
	background: {
		label: "关闭窗口时在后台运行",
		default: true,
		allowUserChange: true,
	},
};

export const teaConfig: {
	channels: {
		id: "local" | "lobby";
		name: string;
		intro: string;
		announcement: string;
	}[];
	initial: "local" | "lobby";
	rulesVersion: string;
	withdraw: string;
	join: string;
	fields: { [K in keyof Options]: Field<Options[K]> };
} = {
	initial: "lobby",
	channels: [
		{
			id: "local",
			name: "站内交流",
			intro: "夜萤客栈 · 站内频道",
			announcement: "分享近况，聊聊客栈的新变化。",
		},
		{
			id: "lobby",
			name: "互联大厅",
			intro: "与互联站点的茶友一起聊天。",
			announcement: "欢迎带一杯喜欢的茶来坐坐。请勿分享私人信息。",
		},
	],
	rulesVersion: "preview-1",
	withdraw: "{name} 撤回了一条消息",
	join: "{name} 加入了频道",
	fields: teaFields,
};
