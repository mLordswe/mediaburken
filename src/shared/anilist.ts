export type AniListMediaTitle = {
	romaji: string | null;
	english: string | null;
	native: string | null;
};

export type AniListMediaCoverImage = {
	large: string | null;
	color: string | null;
};

export type AniListMedia = {
	id: number;
	title: AniListMediaTitle;
	description: string | null;
	bannerImage: string | null;
	coverImage: AniListMediaCoverImage;
	format: string | null;
	status: string | null;
	episodes: number | null;
	averageScore: number | null;
	genres: string[];
	seasonYear: number | null;
};

export type AniListMediaPage = {
	page: number;
	perPage: number;
	hasNextPage: boolean;
	total: number | null;
	items: AniListMedia[];
};

export type FavoriteEntry = {
	id: number;
	anilistId: number;
	title: string;
	description: string | null;
	coverImage: string | null;
	bannerImage: string | null;
	format: string | null;
	status: string | null;
	episodes: number | null;
	averageScore: number | null;
	genres: string[];
	seasonYear: number | null;
	userStatus: string;
	createdAt: string;
	updatedAt: string;
};
