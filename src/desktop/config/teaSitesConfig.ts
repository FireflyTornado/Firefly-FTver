import { friendsConfig } from "@/config/friendsConfig";
import type { Directory, FriendSite, SiteAccent } from "../apps/chat/contracts";
import { safeExternalUrl } from "../apps/chat/format-utils";

export interface FriendSelection {
	key: string;
	friendTitle: string;
	ownerName: string;
	ownerTitle?: string;
	ownerMxid?: string | null;
	accent?: SiteAccent;
	order: number;
	enabled?: boolean;
}

/**
 * Reuse public metadata from `src/config/friendsConfig.ts` by explicit stable key
 * without automatically treating every blog friend link as a federated tea-room site.
 * Never exposes arbitrary remote avatar URLs directly to the browser.
 */
export function selectFriendSites(selections: FriendSelection[]): FriendSite[] {
	const result: FriendSite[] = [];
	for (const sel of selections) {
		if (sel.enabled === false) continue;
		const match = friendsConfig.find(
			(f) => f.enabled && f.title === sel.friendTitle,
		);
		if (!match) continue;
		const url = safeExternalUrl(match.siteurl);
		if (!url) continue;
		result.push({
			key: sel.key,
			name: match.title,
			url,
			bio: match.desc,
			avatar: "",
			accent: sel.accent ?? "teal",
			ownerName: sel.ownerName,
			ownerTitle: sel.ownerTitle ?? "互联站长",
			ownerMxid: sel.ownerMxid ?? null,
			local: false,
			status: "configured",
			order: sel.order,
		});
	}
	return result.sort((a, b) => a.order - b.order);
}

/**
 * Fictional demo sites used in local preview/mock mode.
 */
export const demoDirectory: Directory = {
	joinGuideUrl: "https://inn.example/tea-guide",
	sites: [
		{
			key: "inn",
			name: "夜虫客栈",
			url: "https://inn.example",
			bio: "山间留一盏灯，欢迎带一杯喜欢的茶来坐坐。",
			avatar: "",
			accent: "teal",
			ownerName: "露露",
			ownerTitle: "站长",
			ownerMxid: "@lulu:inn.example",
			local: true,
			status: "local",
			order: 10,
		},
		{
			key: "bell",
			name: "风铃小筑",
			url: "https://bell.example",
			bio: "记录四季的风声、手作点心与慢生活随笔，偶有观星与茶会小记。",
			avatar: "",
			accent: "amber",
			ownerName: "小满",
			ownerTitle: "互联站长",
			ownerMxid: "@man:bell.example",
			local: false,
			status: "configured",
			order: 20,
		},
		{
			key: "star",
			name: "星河邮局",
			url: "https://star.example",
			bio: "收集远方来信与深夜代码笔记的小站，在河畔等星星亮起。",
			avatar: "",
			accent: "indigo",
			ownerName: "阿澈",
			ownerTitle: "互联站长",
			ownerMxid: "@che:star.example",
			local: false,
			status: "configured",
			order: 30,
		},
	],
};
