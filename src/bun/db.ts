import { Database } from "bun:sqlite";
import { Utils } from "electrobun/bun";
import { copyFileSync, existsSync, mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { AniListMedia, FavoriteEntry } from "../shared/anilist";

function resolveDatabasePath() {
	const fallbackPath = join(process.cwd(), "favorite.db");

	try {
		const userDataDir = Utils.paths.userData;
		mkdirSync(userDataDir, { recursive: true });

		const stablePath = join(userDataDir, "favorite.db");
		const runtimePath = join(process.cwd(), "favorite.db");

		if (
			!existsSync(stablePath) &&
			existsSync(runtimePath) &&
			runtimePath !== stablePath &&
			statSync(runtimePath).size > 0
		) {
			copyFileSync(runtimePath, stablePath);
		}

		return stablePath;
	} catch {
		return fallbackPath;
	}
}

const databasePath = resolveDatabasePath();
console.log("Using favorites database:", databasePath);

const db = new Database(databasePath, { create: true });

db.exec(`
	CREATE TABLE IF NOT EXISTS favorites (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		anilist_id INTEGER NOT NULL UNIQUE,
		title TEXT NOT NULL,
		description TEXT,
		cover_image TEXT,
		banner_image TEXT,
		format TEXT,
		status TEXT,
		episodes INTEGER,
		average_score INTEGER,
		genres TEXT NOT NULL DEFAULT '[]',
		season_year INTEGER,
		user_status TEXT NOT NULL DEFAULT 'planned',
		created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
		updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
	);
`);

try {
	db.exec(`
		ALTER TABLE favorites
		ADD COLUMN user_status TEXT NOT NULL DEFAULT 'planned'
	`);
} catch {
	// Column already exists on established DBs.
}

type FavoriteRow = {
	id: number;
	anilist_id: number;
	title: string;
	description: string | null;
	cover_image: string | null;
	banner_image: string | null;
	format: string | null;
	status: string | null;
	episodes: number | null;
	average_score: number | null;
	genres: string;
	season_year: number | null;
	user_status: string;
	created_at: string;
	updated_at: string;
};

const insertFavoriteStatement = db.prepare(`
	INSERT INTO favorites (
		anilist_id,
		title,
		description,
		cover_image,
		banner_image,
		format,
		status,
		episodes,
		average_score,
		genres,
		season_year,
		user_status,
		created_at,
		updated_at
	) VALUES (
		$anilistId,
		$title,
		$description,
		$coverImage,
		$bannerImage,
		$format,
		$status,
		$episodes,
		$averageScore,
		$genres,
		$seasonYear,
		$userStatus,
		$timestamp,
		$timestamp
	)
	ON CONFLICT(anilist_id) DO UPDATE SET
		title = excluded.title,
		description = excluded.description,
		cover_image = excluded.cover_image,
		banner_image = excluded.banner_image,
		format = excluded.format,
		status = excluded.status,
		episodes = excluded.episodes,
		average_score = excluded.average_score,
		genres = excluded.genres,
		season_year = excluded.season_year,
		updated_at = excluded.updated_at
	RETURNING *
`);

const listFavoritesStatement = db.prepare(`
	SELECT *
	FROM favorites
	ORDER BY datetime(updated_at) DESC, id DESC
	LIMIT $limit
`);

const listRecentFavoritesStatement = db.prepare(`
	SELECT *
	FROM favorites
	ORDER BY datetime(updated_at) DESC, id DESC
	LIMIT $limit
`);

const updateFavoriteStatusStatement = db.prepare(`
	UPDATE favorites
	SET user_status = $userStatus,
		updated_at = $timestamp
	WHERE id = $id
	RETURNING *
`);

const deleteFavoriteStatement = db.prepare(`
	DELETE FROM favorites
	WHERE id = $id
`);

function mapFavoriteRow(row: FavoriteRow): FavoriteEntry {
	return {
		id: row.id,
		anilistId: row.anilist_id,
		title: row.title,
		description: row.description,
		coverImage: row.cover_image,
		bannerImage: row.banner_image,
		format: row.format,
		status: row.status,
		episodes: row.episodes,
		averageScore: row.average_score,
		genres: JSON.parse(row.genres) as string[],
		seasonYear: row.season_year,
		userStatus: row.user_status,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function getPreferredTitle(media: AniListMedia) {
	return media.title.english || media.title.romaji || media.title.native || "Untitled";
}

export function saveFavorite(media: AniListMedia): FavoriteEntry {
	const timestamp = new Date().toISOString();
	const row = insertFavoriteStatement.get({
		$anilistId: media.id,
		$title: getPreferredTitle(media),
		$description: media.description,
		$coverImage: media.coverImage.large,
		$bannerImage: media.bannerImage,
		$format: media.format,
		$status: media.status,
		$episodes: media.episodes,
		$averageScore: media.averageScore,
		$genres: JSON.stringify(media.genres),
		$seasonYear: media.seasonYear,
		$userStatus: "planned",
		$timestamp: timestamp,
	}) as FavoriteRow;

	return mapFavoriteRow(row);
}

export function listFavorites(limit = 100): FavoriteEntry[] {
	const rows = listFavoritesStatement.all({ $limit: limit }) as FavoriteRow[];
	return rows.map(mapFavoriteRow);
}

export function listRecentFavorites(limit = 8): FavoriteEntry[] {
	const rows = listRecentFavoritesStatement.all({ $limit: limit }) as FavoriteRow[];
	return rows.map(mapFavoriteRow);
}

export function updateFavoriteStatus(
	id: number,
	userStatus: string,
): FavoriteEntry {
	const timestamp = new Date().toISOString();
	const row = updateFavoriteStatusStatement.get({
		$id: id,
		$userStatus: userStatus,
		$timestamp: timestamp,
	}) as FavoriteRow | null;

	if (!row) {
		throw new Error("Favorite not found.");
	}

	return mapFavoriteRow(row);
}

export function deleteFavorite(id: number): { success: boolean } {
	deleteFavoriteStatement.run({ $id: id });
	return { success: true };
}
