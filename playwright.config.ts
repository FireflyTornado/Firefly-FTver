import { defineConfig, devices } from "@playwright/test";

const port = 4336;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
	testDir: "src",
	testMatch: [
		"**/components/features/CodeGroupManager.spec.ts",
		"**/desktop/Desktop.spec.ts",
		"**/desktop/Release.spec.ts",
		"**/desktop/Tea.spec.ts",
	],
	timeout: 60000,
	expect: { timeout: 10000 },
	workers: 1,
	retries: process.env.CI ? 1 : 0,
	use: {
		launchOptions: {
			args: [
				"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost",
				"--no-proxy-server",
			],
		},
		baseURL,
		trace: "retain-on-failure",
		...devices["Desktop Chrome"],
	},
	webServer: [
		{
			command: `pnpm preview --host 127.0.0.1 --port ${port}`,
			url: baseURL,
			reuseExistingServer: !process.env.CI,
			timeout: 120000,
			// Run Astro in this process when an agent environment is detected.
			env: { ASTRO_PREVIEW_BACKGROUND: "1" },
		},
		{
			command: "pnpm dev --host 127.0.0.1 --port 4337",
			url: "http://127.0.0.1:4337/os/",
			reuseExistingServer: !process.env.CI,
			timeout: 120000,
			env: { ASTRO_PREVIEW_BACKGROUND: "1" },
		},
	],
});
