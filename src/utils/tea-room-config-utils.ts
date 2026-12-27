import type { TeaRoomConfig } from "@/types/teaRoomConfig";

// 茶室生产开放配置的解析工具
// 收敛环境变量覆盖与 HTTPS 源校验逻辑，让 teaRoomConfig.ts 保持纯配置

const DEFAULT_API_ORIGIN = "https://chat.nightbugclub.cn";
const DEFAULT_WALINE_ORIGIN = "https://waline.nightbugclub.cn";
const DEFAULT_CLOSED_TITLE = "茶室暂未开放";
const DEFAULT_CLOSED_DESCRIPTION = "聊天服务当前已关闭或正在维护，请稍后再来。";

const TRUTHY_VALUES = ["true", "1", "on", "yes", "enable", "enabled"];
const FALSY_VALUES = ["false", "0", "off", "no", "disable", "disabled"];

function parseBooleanEnv(raw: unknown): boolean | undefined {
	if (typeof raw !== "string") return undefined;
	const value = raw.trim().toLowerCase();
	if (TRUTHY_VALUES.includes(value)) return true;
	if (FALSY_VALUES.includes(value)) return false;
	return undefined;
}

export function parseStrictHttpsOrigin(raw: unknown): string {
	if (typeof raw !== "string") return "";
	const trimmed = raw.trim();
	if (!trimmed) return "";
	try {
		const u = new URL(trimmed);
		if (
			u.protocol !== "https:" ||
			u.username ||
			u.password ||
			u.origin !== trimmed
		) {
			return "";
		}
		return u.origin;
	} catch {
		return "";
	}
}

// 读取生产总开关环境变量 PUBLIC_TEA_ROOM_ENABLE（优先级高于配置文件）
// 仅允许控制开关布尔值，不允许通过该变量注入自定义测试域名或绕过 DEV 守卫
function readEnableEnv(): unknown {
	try {
		return import.meta.env.PUBLIC_TEA_ROOM_ENABLE;
	} catch {
		return typeof process === "undefined"
			? undefined
			: process.env.PUBLIC_TEA_ROOM_ENABLE;
	}
}

export function resolveTeaRoomConfig(config: TeaRoomConfig): TeaRoomConfig {
	const enable = parseBooleanEnv(readEnableEnv()) ?? config.enable;
	const apiOrigin =
		parseStrictHttpsOrigin(config.endpoints.apiOrigin) || DEFAULT_API_ORIGIN;
	const walineOrigin =
		parseStrictHttpsOrigin(config.endpoints.walineOrigin) ||
		DEFAULT_WALINE_ORIGIN;
	return {
		enable,
		betaBadge: config.betaBadge.trim(),
		endpoints: {
			apiOrigin,
			walineOrigin,
		},
		closedNotice: {
			title: config.closedNotice.title.trim() || DEFAULT_CLOSED_TITLE,
			description:
				config.closedNotice.description.trim() || DEFAULT_CLOSED_DESCRIPTION,
		},
	};
}
