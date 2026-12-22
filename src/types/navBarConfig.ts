export type NavBarLink = {
	name: string;
	url: string;
	external?: boolean;
	noSwup?: boolean; // 独立文档入口（如 /os/chat/），强制走完整页面导航并禁止 Swup 拦截/预加载
	icon?: string; // 菜单项图标
	children?: NavBarLink[]; // 支持子菜单
	pageKey?: string;
};

export enum NavBarSearchMethod {
	PageFind = 0,
}

export type NavBarSearchConfig = {
	method: NavBarSearchMethod;
};

export type NavBarConfig = {
	links: NavBarLink[];
};
