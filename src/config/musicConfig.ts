import type { MusicPlayerConfig } from "../types/musicConfig";

// 音乐播放器配置
export const musicPlayerConfig: MusicPlayerConfig = {
	// 是否在导航栏显示音乐播放器入口
	showInNavbar: true,

	// 是否在侧边栏显示音乐播放器组件
	showInSidebar: true,

	// 使用方式："meting" 使用 API，"local" 使用本地列表，"hybrid" 同时使用两者
	mode: "hybrid",

	// 默认音量 (0-1)
	volume: 0.7,

	// 播放模式：'list'=列表循环, 'one'=单曲循环, 'random'=随机播放
	playMode: "random",

	// 随机策略：仅随机模式生效，'simple'=每次独立随机抽取, 'queue'=打乱队列且一轮内不重复
	randomMode: "queue",

	// 是否启用歌词
	showLyrics: false,

	// 是否启用底部悬浮歌词（桌面端为三行歌词，移动端为一行歌词，播放时显示允许手动关闭，重新播放后会再次展示）
	showFloatingLyrics: true,

	// Meting API 配置
	meting: {
		// Meting API 地址
		// 默认使用官方 API，也可以使用自定义 API
		api: "https://api.moeyao.cn/meting/?server=:server&type=:type&id=:id",
		// API 请求方式："sequential" 依次尝试主接口和备用接口，"single" 仅使用主接口
		requestMode: "sequential",
		// 多 API 歌单选择：仅在 sequential 模式生效。"first" 使用首个有效结果，"largest" 请求全部并选择歌曲最多的结果
		apiSelectionMode: "first",
		// 每个 API 请求的超时时间（毫秒）
		timeoutMs: 10000,
		// 音乐平台：netease=网易云音乐, tencent=QQ音乐, kugou=酷狗音乐, xiami=虾米音乐, baidu=百度音乐
		server: "netease",
		// 类型：song=单曲, playlist=歌单, album=专辑, search=搜索, artist=艺术家
		type: "playlist",
		// 歌单/专辑/单曲 ID 或搜索关键词
		id: "18370245453",
		// 认证 token（可选）；如使用自建鉴权接口，建议通过环境变量 PUBLIC_METING_AUTH 注入而非写入仓库
		auth: "",
		// 备用 API 配置（当主 API 超时或失败时使用）
		fallbackApis: [
			"https://api.injahow.cn/meting/?server=:server&type=:type&id=:id",
			"https://api.i-meto.com/meting/api?server=:server&type=:type&id=:id&r=:r",
			// 	"https://www.bilibili.uno/api?server=:server&type=:type&id=:id",
		],
	},

	// 本地音乐配置（当 mode 为 'local' 或 'hybrid' 时使用）
	// 1. 支持传入歌词文件的路径
	// lrc: "/assets/music/lrc/使一颗心免于哀伤-哼唱.lrc",
	// 2. 或者直接填入歌词字符串内容
	// lrc: "[00:00.00]歌词内容...",
	local: {
		playlist: [
			//{
			//	name: "使一颗心免于哀伤",
			//	artist: "知更鸟 / HOYO-MiX / Chevy",
			//	url: "/assets/music/使一颗心免于哀伤-哼唱.mp3",
			//	cover: "/assets/music/cover/109951169585655912.webp",
			//	lrc: "",
			//},
			{
				name: "萤火虫之舞",
				artist: "萤火虫",
				url: "/assets/music/萤火虫之舞.mp3",
				cover: "/assets/music/cover/萤火虫之舞.jpg",
				lrc: "",
			},
			{
				name: "森林狂想曲",
				artist: "吴金黛",
				url: "/assets/music/森林狂想曲.mp3",
				cover: "/assets/music/cover/森林狂想曲.jpg",
				lrc: "",
			},
			{
				name: "风屿",
				artist: "闫东炜",
				url: "/assets/music/风屿.mp3",
				cover: "/assets/music/cover/风屿.jpg",
				lrc: "",
			},
			{
				name: "世界这么大还是遇见你",
				artist: "程响",
				url: "/assets/music/世界这么大还是遇见你.mp3",
				cover: "/assets/music/cover/世界这么大还是遇见你.jpg",
				lrc: "/assets/music/lrc/世界这么大还是遇见你.lrc",
			},
			{
				name: "With an Orchid",
				artist: "Yanni",
				url: "/assets/music/With an Orchid.mp3",
				cover: "/assets/music/cover/With an Orchid.jpg",
				lrc: "",
			},
		],
	},
};
