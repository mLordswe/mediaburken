import type { ElectrobunRPCSchema, RPCSchema } from "electrobun/view";
import type { AniListMedia, AniListMediaPage, FavoriteEntry } from "./anilist";

export type AppRPCSchema = ElectrobunRPCSchema & {
	bun: RPCSchema<{
		requests: {
			discoverAnime: {
				params:
					| {
							page?: number;
							perPage?: number;
					  }
					| undefined;
				response: AniListMediaPage;
			};
			searchAnime: {
				params: {
					search: string;
					page?: number;
					perPage?: number;
				};
				response: AniListMediaPage;
			};
			saveFavorite: {
				params: {
					media: AniListMedia;
				};
				response: FavoriteEntry;
			};
			listRecentFavorites: {
				params:
					| {
							limit?: number;
					  }
					| undefined;
				response: FavoriteEntry[];
			};
			listFavorites: {
				params:
					| {
							limit?: number;
					  }
					| undefined;
				response: FavoriteEntry[];
			};
			updateFavoriteStatus: {
				params: {
					id: number;
					userStatus: string;
				};
				response: FavoriteEntry;
			};
			deleteFavorite: {
				params: {
					id: number;
				};
				response: {
					success: boolean;
				};
			};
		};
	}>;
	webview: RPCSchema;
};
