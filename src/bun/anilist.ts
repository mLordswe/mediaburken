import type { AniListMedia, AniListMediaPage } from "../shared/anilist";

const ANILIST_API_URL = "https://graphql.anilist.co";

type AniListGraphQLResponse<T> = {
	data?: T;
	errors?: Array<{ message: string }>;
};

type AniListPageResponse = {
	Page: {
		pageInfo: {
			currentPage: number;
			perPage: number;
			hasNextPage: boolean;
			total: number | null;
		};
		media: AniListMedia[];
	};
};

const mediaCardFields = `
	id
	title {
		romaji
		english
		native
	}
	description(asHtml: false)
	bannerImage
	coverImage {
		large
		color
	}
	format
	status
	episodes
	averageScore
	genres
	seasonYear
`;

const discoverAnimeQuery = `
	query DiscoverAnime($page: Int = 1, $perPage: Int = 6) {
		Page(page: $page, perPage: $perPage) {
			pageInfo {
				currentPage
				perPage
				hasNextPage
				total
			}
			media(type: ANIME, sort: POPULARITY_DESC, isAdult: false) {
				${mediaCardFields}
			}
		}
	}
`;

const searchAnimeQuery = `
	query SearchAnime($search: String!, $page: Int = 1, $perPage: Int = 6) {
		Page(page: $page, perPage: $perPage) {
			pageInfo {
				currentPage
				perPage
				hasNextPage
				total
			}
			media(
				type: ANIME
				search: $search
				sort: SEARCH_MATCH
				isAdult: false
			) {
				${mediaCardFields}
			}
		}
	}
`;

async function anilistRequest<T>(
	query: string,
	variables?: Record<string, unknown>,
): Promise<T> {
	const response = await fetch(ANILIST_API_URL, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Accept: "application/json",
		},
		body: JSON.stringify({ query, variables }),
		signal: AbortSignal.timeout(8000),
	});

	if (!response.ok) {
		throw new Error(`AniList request failed with ${response.status}.`);
	}

	const payload = (await response.json()) as AniListGraphQLResponse<T>;

	if (payload.errors?.length) {
		throw new Error(payload.errors.map((error) => error.message).join("; "));
	}

	if (!payload.data) {
		throw new Error("AniList response missing data.");
	}

	return payload.data;
}

function mapPageResponse(data: AniListPageResponse): AniListMediaPage {
	return {
		page: data.Page.pageInfo.currentPage,
		perPage: data.Page.pageInfo.perPage,
		hasNextPage: data.Page.pageInfo.hasNextPage,
		total: data.Page.pageInfo.total,
		items: data.Page.media,
	};
}

export async function discoverAnime(params?: {
	page?: number;
	perPage?: number;
}): Promise<AniListMediaPage> {
	const data = await anilistRequest<AniListPageResponse>(discoverAnimeQuery, {
		page: params?.page ?? 1,
		perPage: params?.perPage ?? 6,
	});

	return mapPageResponse(data);
}

export async function searchAnime(params: {
	search: string;
	page?: number;
	perPage?: number;
}): Promise<AniListMediaPage> {
	const search = params.search.trim();

	if (!search) {
		throw new Error("Search term required.");
	}

	const data = await anilistRequest<AniListPageResponse>(searchAnimeQuery, {
		search,
		page: params.page ?? 1,
		perPage: params.perPage ?? 6,
	});

	return mapPageResponse(data);
}
