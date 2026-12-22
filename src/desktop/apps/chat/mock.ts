import { teaConfig } from "../../config/teaConfig";
import type {
	Admission,
	Page,
	Problem,
	RulesRequest,
	TextRequest,
} from "./contracts";
import type {
	Channel,
	Member,
	Message,
	Result,
	Room,
	Source,
	Update,
} from "./model";
import { validText } from "./model";
export const sites: {
	name: string;
	host: string;
	owner: string;
	bio: string;
}[] = [
	{
		name: "夜萤客栈",
		host: "inn.example",
		owner: "露露",
		bio: "山间留一盏灯。",
	},
	{
		name: "风铃小筑",
		host: "bell.example",
		owner: "小满",
		bio: "记录四季的声音。",
	},
	{
		name: "星河邮局",
		host: "star.example",
		owner: "阿澈",
		bio: "分享星空与远方的来信。",
	},
];
export const people: Member[] = [
	"露露",
	"小满",
	"阿澈",
	"栗子",
	"小栀",
	"琉璃",
	"林间",
	"安安",
	"新茶友",
].map((name, i) => {
	const site = sites[[0, 1, 2, 0, 0, 1, 2, 0, 0][i]];
	return {
		name,
		art: i,
		site: site.name,
		id:
			"@" +
			["lulu", "man", "che", "li", "zhi", "liu", "lin", "anan", "new"][i] +
			":" +
			site.host,
		status: [0, 0, 0, 1, 2, 2, 3, 0, 0][i],
		badge: site.owner === name ? "站长" : undefined,
		bio: [
			"喜欢桂花乌龙和山里的晚风。",
			"烤饼干的时候也在听风铃。",
			"在河边等星星。",
		][i],
	};
});
export const states: string[] = ["在线", "暂离", "离线", "状态未知"];
const photo =
	"data:image/svg+xml," +
	encodeURIComponent(
		'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 135" width="300" height="135"><rect width="300" height="135" fill="#223757"/><circle cx="215" cy="46" r="28" fill="#ffdf99"/><path fill="#465f80" d="M0 90L110 35 300 124V135H0Z"/><path fill="#112637" d="M0 125L230 69 300 104V135H0Z"/></svg>',
	);
function seed(id: Channel): Message[] {
	const entries: [number, string, Partial<Message>?][] =
		id === "local"
			? [
					[3, "今晚更新了客栈的壁纸，来看看吧。"],
					[0, "已经换上啦，月亮那张很喜欢！"],
					[7, "下次试试雨后的山林吧。"],
				]
			: [
					[1, "有人在吗？今晚的月亮好亮。"],
					[2, "刚走到河边，云散了。"],
					[0, "我这边也能看见！"],
					[3, teaConfig.join.replace("{name}", "栗子"), { system: true }],
					[3, "等我拿个相机。", { image: photo }],
					[7, "观星笔记 **月升** · https://inn.example/sky"],
					[
						0,
						"今晚泡了桂花乌龙，谁来一起喝？",
						{ reactions: { "❤️": [people[1].id, people[2].id] } },
					],
					[1, "我来！", { reply: "$7" }],
					[
						1,
						"正好带了一盘刚烤好的小饼干。",
						{
							reactions: {
								"👍": [people[0].id, people[2].id],
								"❤️": [people[3].id],
							},
						},
					],
					[2, "那我带上望远镜，去客栈屋顶看月亮。"],
					[
						0,
						"好呀，给你们留好了靠窗的位置。",
						{ read: [people[1].id, people[2].id] },
					],
					[
						2,
						"我从星河邮局出发啦！",
						{ reactions: { "🎉": [people[1].id, people[3].id] } },
					],
				];
	return entries.map(([n, text, extra], i) => ({
		id: `$${i + 1}`,
		sender: people[n].id,
		time: new Date().setHours(21, 13 + i, 0, 0),
		text,
		...extra,
	}));
}
export class Mock implements Source {
	rooms: Room[] = teaConfig.channels.map((c) => ({
		...c,
		canRead: true,
		canSend: true,
		canPin: true,
		items: seed(c.id),
		members: people
			.slice(0, 8)
			.filter((p) => c.id === "lobby" || p.site === sites[0].name),
		pins: c.id === "local" ? ["$1"] : ["$7", "$5", "$6", "$2", "$1"],
		unread: c.id === "local" ? 1 : 0,
		firstUnread: c.id === "lobby" ? "$10" : "$3",
	}));
	rulesVersion: string = teaConfig.rulesVersion;
	next = "正常";
	private results = new Map<string, { text: string; result: Result }>();
	actor?: Member;
	private listener?: (channel: Channel, event: Update) => void;
	subscribe(fn: (channel: Channel, event: Update) => void): () => void {
		this.listener = fn;
		return () => {
			this.listener = undefined;
		};
	}
	emit(channel: Channel, event: Update): void {
		this.listener?.(channel, event);
	}
	join({ rulesVersion }: RulesRequest): Admission | Problem {
		if (!this.actor) return { error: "SESSION_REQUIRED" };
		if (rulesVersion !== this.rulesVersion) return { error: "RULES_CHANGED" };
		if (this.next === "加入失败") {
			this.next = "正常";
			return { error: "MATRIX_UNAVAILABLE" };
		}
		const waiting = this.next === "等待邀请";
		if (waiting) this.next = "正常";
		const now = Date.now();
		return {
			rulesVersion,
			mxid: this.actor.id,
			deviceTag: "mock",
			name: this.actor.name,
			avatar: "",
			bio: this.actor.bio ?? "",
			bioUpdatedAt: 0,
			homepage: "",
			lastActiveAt: now,
			badges: this.actor.badge
				? [{ kind: "owner", label: this.actor.badge }]
				: [],
			capabilities: {
				owner: false,
				moderate: false,
				reports: false,
				reverifiedUntil: null,
			},
			membership: "active",
			confirmedAt: now,
			joinedAt: now,
			expiresAt: now + 2592000000,
			idleUntil: now + 604800000,
			verifyAt: now + 43200000,
			refreshRequired: false,
			profileAt: now + 43200000,
			channels: this.rooms.map((r, i) => {
				const wait = waiting && r.id === "lobby";
				return {
					id: r.id,
					name: r.name,
					description: r.intro,
					default: r.id === teaConfig.initial,
					order: i,
					type: r.id === "local" ? "local" : "interconnect",
					join: wait ? "invite" : "auto",
					status: "ready",
					membership: wait ? "waiting" : "join",
					canRead: !wait,
					canSend: !wait,
					announcement:
						!wait && r.announcement
							? { title: "频道公告", body: r.announcement, updatedAt: now }
							: null,
				};
			}),
		};
	}
	private key(channel: Channel, txn: string): string {
		return JSON.stringify([this.actor?.id, channel, txn]);
	}
	lookup(channel: Channel, txn: string): Result {
		return (
			this.results.get(this.key(channel, txn))?.result ?? {
				error: "TXN_NOT_FOUND",
			}
		);
	}
	send(channel: Channel, body: TextRequest): Result | undefined {
		const { txn, text } = body;
		if (
			Object.keys(body).length !== 2 ||
			!/^[-\w]{1,96}$/.test(txn) ||
			!validText(text)
		)
			return { error: "INVALID_MESSAGE" };
		const key = this.key(channel, txn);
		const prior = this.results.get(key);
		if (prior)
			return prior.text === text ? prior.result : { error: "TXN_CONFLICT" };
		const mode = this.next;
		this.next = "正常";
		if (mode === "冲突") return { error: "TXN_CONFLICT" };
		if (mode === "限流") return { error: "SEND_LIMIT", retryMs: 3000 };
		const status =
			mode === "失败" ? "failed" : mode === "已取消" ? "cancelled" : "sent";
		const result = {
			txn,
			status,
			eventId: status === "sent" ? `$${crypto.randomUUID()}` : null,
			error: status === "failed" ? 503 : null,
		};
		this.results.set(key, { text, result });
		if (mode === "结果未知") return undefined;
		return mode === "迟到回声"
			? { txn, status: "pending", eventId: null, error: null }
			: result;
	}
	history(channel: Channel, id: string): Page {
		const sender = people[2];
		return {
			items:
				channel === "lobby" && id === "$history"
					? [
							{
								id,
								channelId: channel,
								sender: sender.id,
								name: sender.name,
								avatar: "",
								time: Date.now() - 604800000,
								type: "text",
								text: "上周的观星记录",
								replyTo: null,
							},
						]
					: [],
			before: null,
			after: null,
			hasMore: false,
		};
	}
}
