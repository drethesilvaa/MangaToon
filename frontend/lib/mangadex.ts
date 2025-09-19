// lib/mangadex.ts
const MD = "https://api.mangadex.org";

type MdManga = {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles: Array<Record<string, string>>;
    links?: Record<string, string>;
    originalLanguage?: string;
    contentRating?: string;
  };
  relationships?: Array<{ type: string; id: string }>;
};

export async function findMangaDexByAniList({
  title,
  anilistId,
}: {
  title: string;
  anilistId: number | string;
}) {
  const url = new URL(`${MD}/manga`);
  url.searchParams.set("limit", "20");
  url.searchParams.set("title", title);
  url.searchParams.append("includes[]", "cover_art");

  const res = await fetch(url.toString());
  const json = await res.json();
  const list: MdManga[] = json?.data ?? [];

  // Prefer exact AniList link match
  const withLink = list.find(
    (m) =>
      m.attributes?.links?.al &&
      String(m.attributes.links.al) === String(anilistId)
  );
  if (withLink) return withLink;

  // Fallback: best title match (handles slight naming differences)
  const lower = title.toLowerCase();
  return (
    list.find((m) =>
      Object.values(m.attributes.title ?? {}).some(
        (v) => v?.toLowerCase() === lower
      )
    ) ??
    list.find((m) => {
      const all = [
        ...Object.values(m.attributes.title ?? {}),
        ...(m.attributes.altTitles?.flatMap(Object.values) ?? []),
      ].map((v) => v?.toLowerCase());
      return all.some((v) => v?.includes(lower));
    }) ??
    null
  );
}

export type MdChapter = {
  id: string;
  attributes: {
    chapter?: string;
    title?: string;
    translatedLanguage?: string;
    publishAt?: string;
    readableAt?: string;
  };
};

export async function fetchAllChapters(
  mangaId: string,
  opts?: {
    lang?: string[]; // e.g., ["en"]
    includeNSFW?: boolean; // false hides erotica
    order?: "asc" | "desc"; // by chapter number
  }
) {
  const lang = opts?.lang ?? ["en"];
  const order = opts?.order ?? "asc";

  const contentRatings = opts?.includeNSFW
    ? ["safe", "suggestive", "erotica"]
    : ["safe", "suggestive"];

  const limit = 100;
  let offset = 0;
  let all: MdChapter[] = [];
  let total = Infinity;

  while (offset < total) {
    const url = new URL(`${MD}/manga/${mangaId}/feed`);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));
    lang.forEach((l) => url.searchParams.append("translatedLanguage[]", l));
    contentRatings.forEach((r) =>
      url.searchParams.append("contentRating[]", r)
    );
    url.searchParams.set("order[chapter]", order);
    url.searchParams.set("includeEmptyPages", "0");
    url.searchParams.set("includeFutureUpdates", "0");
    url.searchParams.set("includeExternalUrl", "0");

    const res = await fetch(url.toString());
    const json = await res.json();

    const data: MdChapter[] = json?.data ?? [];
    const resultTotal = json?.total ?? offset + data.length;
    total = resultTotal;
    all = all.concat(data);
    if (data.length === 0) break;

    offset += data.length;
  }

  // Optional: dedupe by chapter number (keep most recent readableAt)
  const map = new Map<string, MdChapter>();
  for (const ch of all) {
    const key = ch.attributes.chapter ?? ch.id;
    const prev = map.get(key);
    if (!prev) map.set(key, ch);
    else {
      const a = Date.parse(
        ch.attributes.readableAt ?? ch.attributes.publishAt ?? "1970-01-01"
      );
      const b = Date.parse(
        prev.attributes.readableAt ?? prev.attributes.publishAt ?? "1970-01-01"
      );
      if (a > b) map.set(key, ch);
    }
  }
  const result = Array.from(map.values());

  // Sort numerically if possible
  result.sort((a, b) => {
    const na = parseFloat(a.attributes.chapter ?? "0");
    const nb = parseFloat(b.attributes.chapter ?? "0");
    if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
    return String(a.attributes.chapter ?? "").localeCompare(
      String(b.attributes.chapter ?? "")
    );
  });

  return result;
}
