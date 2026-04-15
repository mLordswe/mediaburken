import { BrowserWindow, BrowserView, Updater } from "electrobun/bun";
import { discoverAnime, searchAnime } from "./anilist";
import {
	deleteFavorite,
	listFavorites,
	listRecentFavorites,
	saveFavorite,
	updateFavoriteStatus,
} from "./db";
import type { AppRPCSchema } from "../shared/rpc";

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_URL = `http://localhost:${DEV_SERVER_PORT}`;

// Check if Vite dev server is running for HMR
async function getMainViewUrl(): Promise<string> {
	const channel = await Updater.localInfo.channel();
	if (channel === "dev") {
		try {
			await fetch(DEV_SERVER_URL, { method: "HEAD" });
			console.log(`HMR enabled: Using Vite dev server at ${DEV_SERVER_URL}`);
			return DEV_SERVER_URL;
		} catch {
			console.log(
				"Vite dev server not running. Run 'bun run dev:hmr' for HMR support.",
			);
		}
	}
	return "views://mainview/index.html";
}

// Create the main application window
const url = await getMainViewUrl();
const rpc = BrowserView.defineRPC<AppRPCSchema>({
	handlers: {
		requests: {
			discoverAnime: (params?: { page?: number; perPage?: number }) =>
				discoverAnime(params),
			searchAnime: (params: {
				search: string;
				page?: number;
				perPage?: number;
			}) => searchAnime(params),
			saveFavorite: (params: {
				media: import("../shared/anilist").AniListMedia;
			}) => saveFavorite(params.media),
			listRecentFavorites: (params?: { limit?: number }) =>
				listRecentFavorites(params?.limit),
			listFavorites: (params?: { limit?: number }) => listFavorites(params?.limit),
			updateFavoriteStatus: (params: { id: number; userStatus: string }) =>
				updateFavoriteStatus(params.id, params.userStatus),
			deleteFavorite: (params: { id: number }) => deleteFavorite(params.id),
		} as never,
		messages: {},
	},
});

new BrowserWindow({
	title: "React + Tailwind + Vite",
	url,
	rpc,
	frame: {
		width: 1536,
		height: 864,
		x: 200,
		y: 200,
	},
});

console.log("React Tailwind Vite app started!");
