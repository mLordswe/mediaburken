import { FormEvent, UIEvent, useEffect, useState, useTransition } from "react";
import { rpc } from "./electroview";
import type { AniListMedia, FavoriteEntry } from "../shared/anilist";

const userStatuses = [
	"planned",
	"watching",
	"completed",
	"on_hold",
	"dropped",
	"rewatch",
] as const;

function App() {
	const updateFeed = [
		{
			title: "Severance",
			type: "Resume note",
			time: "2 hours ago",
			copy: "Rewatch finale before starting season 2.",
		},
		{
			title: "The Bear",
			type: "Favorite scene",
			time: "Today",
			copy: "Pinned 'Forks' as standout episode.",
		},
		{
			title: "Dark",
			type: "List update",
			time: "Yesterday",
			copy: "Moved back to #1 after rewatch.",
		},
		{
			title: "Arcane",
			type: "Plan to watch",
			time: "Apr 13",
			copy: "Added after recommendation from friend.",
		},
	];

	const [page, setPage] = useState<"discover" | "favorites">("discover");
	const [query, setQuery] = useState("");
	const [discoverItems, setDiscoverItems] = useState<AniListMedia[]>([]);
	const [discoverLabel, setDiscoverLabel] = useState("Popular on AniList");
	const [discoverError, setDiscoverError] = useState<string | null>(null);
	const [discoverPage, setDiscoverPage] = useState(1);
	const [hasMoreDiscover, setHasMoreDiscover] = useState(true);
	const [activeSearch, setActiveSearch] = useState("");
	const [recentFavorites, setRecentFavorites] = useState<FavoriteEntry[]>([]);
	const [favorites, setFavorites] = useState<FavoriteEntry[]>([]);
	const [saveMessage, setSaveMessage] = useState<string | null>(null);
	const [isLoadingDiscover, startDiscoverTransition] = useTransition();
	const [isLoadingMoreDiscover, setIsLoadingMoreDiscover] = useState(false);

	useEffect(() => {
		void loadDiscover({ reset: true });
		void loadRecentFavorites();
		void loadFavorites();
	}, []);

	async function loadDiscover(options?: {
		page?: number;
		search?: string;
		reset?: boolean;
	}) {
		const page = options?.page ?? 1;
		const search = options?.search ?? "";
		const reset = options?.reset ?? false;

		setDiscoverError(null);
		if (!reset && page > 1) {
			setIsLoadingMoreDiscover(true);
		}

		try {
			const response = search.trim()
				? await rpc.request.searchAnime({
						search,
						page,
						perPage: 12,
					})
				: await rpc.request.discoverAnime({
						page,
						perPage: 12,
					});

			startDiscoverTransition(() => {
				setDiscoverItems((current) =>
					reset ? response.items : [...current, ...response.items],
				);
				setDiscoverLabel(
					search.trim()
						? `Search results for "${search.trim()}"`
						: "Popular on AniList",
				);
				setDiscoverPage(response.page);
				setHasMoreDiscover(response.hasNextPage);
				setActiveSearch(search.trim());
			});
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to load AniList data.";
			setDiscoverError(message);
		} finally {
			setIsLoadingMoreDiscover(false);
		}
	}

	async function loadRecentFavorites() {
		try {
			const entries = await rpc.request.listRecentFavorites({ limit: 8 });
			setRecentFavorites(entries);
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to load favorites.";
			setDiscoverError(message);
		}
	}

	async function loadFavorites() {
		try {
			const entries = await rpc.request.listFavorites({ limit: 100 });
			setFavorites(entries);
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to load favorites.";
			setDiscoverError(message);
		}
	}

	async function handleSearch(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();

		if (!query.trim()) {
			void loadDiscover({ reset: true, search: "" });
			return;
		}

		setDiscoverError(null);
		void loadDiscover({ reset: true, search: query.trim() });
	}

	async function handleSaveFavorite(media: AniListMedia) {
		try {
			const saved = await rpc.request.saveFavorite({ media });
			setSaveMessage(`${saved.title} saved to favorites.`);
			await loadFavorites();
			await loadRecentFavorites();
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to save favorite.";
			setDiscoverError(message);
		}
	}

	async function handleFavoriteStatusChange(id: number, userStatus: string) {
		try {
			await rpc.request.updateFavoriteStatus({ id, userStatus });
			await loadFavorites();
			await loadRecentFavorites();
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to update status.";
			setDiscoverError(message);
		}
	}

	async function handleDeleteFavorite(id: number) {
		try {
			await rpc.request.deleteFavorite({ id });
			await loadFavorites();
			await loadRecentFavorites();
		} catch (error) {
			const message =
				error instanceof Error ? error.message : "Failed to delete favorite.";
			setDiscoverError(message);
		}
	}

	function getDisplayTitle(media: AniListMedia) {
		return media.title.english || media.title.romaji || media.title.native || "Untitled";
	}

	function getStatusLabel(media: AniListMedia) {
		return media.status?.replace(/_/g, " ") ?? "Unknown";
	}

	function getMeta(media: AniListMedia) {
		const parts = [
			media.seasonYear ? String(media.seasonYear) : null,
			media.format?.replace(/_/g, " "),
			media.episodes ? `${media.episodes} eps` : null,
		].filter(Boolean);

		return parts.join(" / ") || "AniList";
	}

	function stripHtml(value: string | null) {
		if (!value) {
			return "No description available yet.";
		}

		return value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
	}

	function formatUpdatedAt(value: string) {
		const date = new Date(value);
		if (Number.isNaN(date.getTime())) {
			return value;
		}

		return new Intl.DateTimeFormat("en-US", {
			month: "short",
			day: "numeric",
			hour: "numeric",
			minute: "2-digit",
		}).format(date);
	}

	function formatUserStatus(value: string) {
		return value.replace(/_/g, " ");
	}

	function handleDiscoverScroll(event: UIEvent<HTMLDivElement>) {
		const element = event.currentTarget;
		const distanceFromBottom =
			element.scrollHeight - element.scrollTop - element.clientHeight;

		if (
			distanceFromBottom < 160 &&
			hasMoreDiscover &&
			!isLoadingMoreDiscover &&
			!isLoadingDiscover
		) {
			void loadDiscover({
				page: discoverPage + 1,
				search: activeSearch,
			});
		}
	}

	return (
		<div className="min-h-screen bg-[linear-gradient(180deg,_#14111d_0%,_#0d0b13_100%)] text-stone-100">
			<div className="mx-auto flex h-screen max-w-[1600px] flex-col overflow-hidden px-4 py-4 sm:px-5">
				<header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
					<div>
						<p className="font-mono text-xs uppercase tracking-[0.35em] text-amber-300">
							MediaBurken
						</p>
						<p className="mt-1 text-sm text-stone-400">
							Discover and track what matters.
						</p>
					</div>

					<nav className="hidden gap-4 text-xs text-stone-300 md:flex">
						<button
							className={`transition hover:text-white ${
								page === "discover" ? "text-white" : ""
							}`}
							onClick={() => setPage("discover")}
							type="button"
						>
							Discover
						</button>
						<button
							className={`transition hover:text-white ${
								page === "favorites" ? "text-white" : ""
							}`}
							onClick={() => setPage("favorites")}
							type="button"
						>
							Favorites
						</button>
					</nav>
				</header>

				<main className="flex-1 overflow-hidden py-4">
					{page === "discover" ? (
						<section
							id="discover"
							className="grid h-full gap-4 xl:grid-cols-[1.35fr_0.65fr]"
						>
							<div className="flex min-h-0 flex-col rounded-[1.5rem] border border-white/10 bg-[#15121d] p-4">
								<div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
									<div>
										<p className="text-xs uppercase tracking-[0.25em] text-stone-500">
											Discover by mood
										</p>
										<h2 className="mt-1 text-xl font-semibold text-white">
											Browse live anime from AniList
										</h2>
									</div>
									<div className="flex flex-wrap gap-2 text-xs uppercase tracking-[0.2em] text-stone-400">
										<form
											className="flex flex-wrap gap-2"
											onSubmit={handleSearch}
										>
											<input
												className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm normal-case tracking-normal text-white outline-none ring-0 placeholder:text-stone-500"
												onChange={(event) => setQuery(event.target.value)}
												placeholder="Search anime..."
												value={query}
											/>
											<button
												className="rounded-full bg-amber-300 px-4 py-2 text-sm font-semibold normal-case tracking-normal text-stone-950 transition hover:bg-amber-200"
												type="submit"
											>
												Search
											</button>
										</form>
									</div>
								</div>

								<div className="mt-3 flex items-center justify-between gap-3 text-sm text-stone-400">
									<p>{discoverLabel}</p>
									{isLoadingDiscover ? <p>Loading...</p> : null}
								</div>

								{discoverError ? (
									<div className="mt-3 rounded-2xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-100">
										{discoverError}
									</div>
								) : null}

								{saveMessage ? (
									<div className="mt-3 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-sm text-emerald-100">
										{saveMessage}
									</div>
								) : null}

								<div
									className="mt-3 min-h-0 flex-1 overflow-auto pr-1"
									onScroll={handleDiscoverScroll}
								>
									<div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
										{discoverItems.map((media, index) => (
											<article
												key={`${media.id}-${index}`}
												className="group overflow-hidden rounded-[1.25rem] border border-white/10 bg-black/20"
											>
												<div className="relative h-28 overflow-hidden border-b border-white/10 bg-black">
													{media.bannerImage || media.coverImage.large ? (
														<img
															alt={getDisplayTitle(media)}
															className="h-full w-full object-cover opacity-80"
															src={media.bannerImage || media.coverImage.large || ""}
														/>
													) : null}
													<div
														className={`absolute inset-0 bg-gradient-to-t from-[#15121d] via-[#15121d]/40 to-transparent ${
															index % 3 === 0
																? "shadow-[inset_0_0_120px_rgba(245,158,11,0.15)]"
																: index % 3 === 1
																	? "shadow-[inset_0_0_120px_rgba(56,189,248,0.15)]"
																	: "shadow-[inset_0_0_120px_rgba(52,211,153,0.15)]"
														}`}
													/>
													<button
														className="absolute right-2 top-2 inline-flex items-center justify-center rounded-full bg-amber-300 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-950 transition hover:bg-amber-200"
														onClick={() => void handleSaveFavorite(media)}
														type="button"
													>
														Add
													</button>
												</div>
												<div className="p-3">
													<div className="flex items-start justify-between gap-3">
														<h3 className="text-sm font-semibold leading-5 text-white">
															{getDisplayTitle(media)}
														</h3>
														<span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-stone-300">
															{getStatusLabel(media)}
														</span>
													</div>
													<p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-stone-500">
														{getMeta(media)}
													</p>
													<p className="mt-2 text-xs leading-5 text-stone-400">
														{stripHtml(media.description).slice(0, 88)}
													</p>
													<div className="mt-3 flex flex-wrap gap-1.5">
														{media.genres.slice(0, 3).map((genre) => (
															<span
																key={genre}
																className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-stone-300"
															>
																{genre}
															</span>
														))}
														{media.averageScore ? (
															<span className="rounded-full border border-amber-300/20 bg-amber-300/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-amber-200">
																Score {media.averageScore}
															</span>
														) : null}
													</div>
												</div>
											</article>
										))}
									</div>

									<div className="py-3 text-center text-xs text-stone-500">
										{isLoadingMoreDiscover
											? "Loading more..."
											: hasMoreDiscover
												? "Scroll for more"
												: "No more results"}
									</div>
								</div>
							</div>

							<div
								id="updates"
								className="flex min-h-0 flex-col rounded-[1.5rem] border border-white/10 bg-[#15121d] p-4"
							>
								<div className="border-b border-white/10 pb-3">
									<p className="text-xs uppercase tracking-[0.25em] text-stone-500">
										Recently updated
									</p>
									<h2 className="mt-1 text-xl font-semibold text-white">
										Latest changes in your archive
									</h2>
								</div>

								<div className="mt-3 min-h-0 flex-1 space-y-3 overflow-auto pr-1">
									{recentFavorites.length > 0
										? recentFavorites.map((item) => (
												<article
													key={item.id}
													className="rounded-[1.25rem] border border-white/10 bg-black/20 p-3"
												>
													<div className="flex items-start justify-between gap-3">
														<div>
															<p className="text-sm font-medium text-white">
																{item.title}
															</p>
															<p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-stone-500">
																{formatUserStatus(item.userStatus)}
															</p>
														</div>
														<span className="text-[10px] text-stone-500">
															{formatUpdatedAt(item.updatedAt)}
														</span>
													</div>
													<p className="mt-2 text-xs leading-5 text-stone-400">
														{item.genres.slice(0, 3).join(" / ") || "No genres"}{" "}
														{item.averageScore
															? `• Score ${item.averageScore}`
															: ""}
													</p>
												</article>
											))
										: updateFeed.map((item) => (
												<article
													key={`${item.title}-${item.type}`}
													className="rounded-[1.25rem] border border-white/10 bg-black/20 p-3"
												>
													<div className="flex items-start justify-between gap-3">
														<div>
															<p className="text-sm font-medium text-white">
																{item.title}
															</p>
															<p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-stone-500">
																{item.type}
															</p>
														</div>
														<span className="text-[10px] text-stone-500">
															{item.time}
														</span>
													</div>
													<p className="mt-2 text-xs leading-5 text-stone-400">
														{item.copy}
													</p>
												</article>
											))}
								</div>
							</div>
						</section>
					) : (
						<section className="flex h-full min-h-0 flex-col rounded-[1.5rem] border border-white/10 bg-[#15121d] p-4">
							<div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
								<div>
									<p className="text-xs uppercase tracking-[0.25em] text-stone-500">
										Manage favorites
									</p>
									<h2 className="mt-1 text-xl font-semibold text-white">
										Update status or remove saved titles
									</h2>
								</div>
								<div className="text-sm text-stone-400">
									{favorites.length} saved
								</div>
							</div>

							{discoverError ? (
								<div className="mt-3 rounded-2xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-100">
									{discoverError}
								</div>
							) : null}

							<div className="mt-4 min-h-0 flex-1 overflow-auto pr-1">
								<div className="grid gap-3 xl:grid-cols-2">
									{favorites.map((item) => (
										<article
											key={item.id}
											className="overflow-hidden rounded-[1.25rem] border border-white/10 bg-black/20"
										>
											<div className="grid md:grid-cols-[180px_1fr]">
												<div className="relative h-32 bg-black md:h-full">
													{item.bannerImage || item.coverImage ? (
														<img
															alt={item.title}
															className="h-full w-full object-cover opacity-80"
															src={item.bannerImage || item.coverImage || ""}
														/>
													) : null}
													<div className="absolute inset-0 bg-gradient-to-t from-[#15121d] via-[#15121d]/30 to-transparent" />
												</div>

												<div className="p-4">
													<div className="flex items-start justify-between gap-3">
														<div>
															<h3 className="text-lg font-semibold text-white">
																{item.title}
															</h3>
															<p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-stone-500">
																{item.format?.replace(/_/g, " ") || "Anime"} /{" "}
																{item.seasonYear || "Unknown year"}
															</p>
														</div>
														<button
															className="rounded-full border border-rose-400/20 bg-rose-400/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-100 transition hover:bg-rose-400/20"
															onClick={() =>
																void handleDeleteFavorite(item.id)
															}
															type="button"
														>
															Delete
														</button>
													</div>

													<p className="mt-3 text-sm leading-6 text-stone-400">
														{stripHtml(item.description).slice(0, 180)}
													</p>

													<div className="mt-4 flex flex-wrap gap-2">
														{item.genres.slice(0, 4).map((genre) => (
															<span
																key={genre}
																className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-stone-300"
															>
																{genre}
															</span>
														))}
													</div>

													<div className="mt-4 flex flex-wrap items-center gap-3">
														<label
															className="text-[11px] uppercase tracking-[0.18em] text-stone-500"
															htmlFor={`status-${item.id}`}
														>
															My status
														</label>
														<div className="relative">
															<select
																className="appearance-none rounded-full border border-white/10 bg-[linear-gradient(180deg,_rgba(255,255,255,0.06),_rgba(255,255,255,0.03))] px-3 py-2 pr-8 text-sm capitalize text-white outline-none transition hover:border-white/20"
																id={`status-${item.id}`}
																onChange={(event) =>
																	void handleFavoriteStatusChange(
																		item.id,
																		event.target.value,
																	)
																}
																value={item.userStatus}
															>
																{userStatuses.map((status) => (
																	<option
																		key={status}
																		value={status}
																	>
																		{formatUserStatus(status)}
																	</option>
																))}
															</select>
															<span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-stone-400">
																▼
															</span>
														</div>
														<span className="text-xs text-stone-500">
															Updated {formatUpdatedAt(item.updatedAt)}
														</span>
													</div>
												</div>
											</div>
										</article>
									))}
								</div>

								{favorites.length === 0 ? (
									<div className="flex h-full items-center justify-center text-sm text-stone-500">
										No favorites yet. Add titles from Discover.
									</div>
								) : null}
							</div>
						</section>
					)}
				</main>
			</div>
		</div>
	);
}

export default App;
