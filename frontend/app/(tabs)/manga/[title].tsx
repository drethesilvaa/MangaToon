import { useEffect, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "@/app/_layout";

// ----------------------
// Types & helpers (inline)
// ----------------------
type MdxChapter = {
  id: string;
  attributes: {
    chapter?: string;
    title?: string;
    translatedLanguage?: string;
    publishAt?: string;
    readableAt?: string;
  };
};

type MdxManga = {
  id: string;
  attributes: {
    title?: Record<string, string>;
    altTitles?: Array<Record<string, string>>;
    links?: Record<string, string>;
  };
};

const MDX_BASE = "https://api.mangadex.org";

async function fetchJson<T = any>(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return (await res.json()) as T;
}

/**
 * Try to resolve a MangaDex id by BOTH AniList id (via links.al) and title.
 * We have to search by title and then filter locally by links.al.
 */
async function findMangaDexIdByAniListOrTitle(params: {
  title: string;
  anilistId?: string | number;
}): Promise<string | null> {
  const { title, anilistId } = params;

  const url = new URL(`${MDX_BASE}/manga`);
  url.searchParams.set("limit", "20");
  url.searchParams.set("title", title);
  // include cover for potential future use
  url.searchParams.append("includes[]", "cover_art");

  const json = await fetchJson<{ data?: MdxManga[] }>(url.toString());
  const list = json?.data ?? [];

  // 1) exact AniList link match
  if (anilistId != null) {
    const byAl = list.find(
      (m) =>
        m.attributes?.links?.al &&
        String(m.attributes.links.al) === String(anilistId)
    );
    if (byAl) return byAl.id;
  }

  // 2) exact title match (any locale)
  const lower = title.toLowerCase();
  const exact = list.find((m) =>
    Object.values(m.attributes?.title ?? {}).some(
      (v) => v?.toLowerCase() === lower
    )
  );
  if (exact) return exact.id;

  // 3) fuzzy contains match (title + altTitles)
  const fuzzy = list.find((m) => {
    const all = [
      ...Object.values(m.attributes?.title ?? {}),
      ...(m.attributes?.altTitles ?? []).flatMap((r) => Object.values(r ?? {})),
    ]
      .filter(Boolean)
      .map((v) => v.toLowerCase());
    return all.some((v) => v.includes(lower));
  });
  return fuzzy ? fuzzy.id : null;
}

/**
 * Fetch ALL chapters from the feed with pagination.
 * Accepts a string (e.g. "en") or array of languages (e.g. ["en","pt-br"]).
 * Set includeNSFW=true if your app supports age gating.
 */
async function listChaptersAll(
  mangaId: string,
  lang: string | string[] = "en",
  includeNSFW = false,
  order: "asc" | "desc" = "asc"
): Promise<MdxChapter[]> {
  const langs = Array.isArray(lang) ? lang : [lang];
  const contentRatings = includeNSFW
    ? ["safe", "suggestive", "erotica"]
    : ["safe", "suggestive"];

  const limit = 100;
  let offset = 0;
  let total = Infinity;
  const all: MdxChapter[] = [];

  while (offset < total) {
    const url = new URL(`${MDX_BASE}/manga/${mangaId}/feed`);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));
    langs.forEach((l) => url.searchParams.append("translatedLanguage[]", l));
    contentRatings.forEach((r) =>
      url.searchParams.append("contentRating[]", r)
    );
    url.searchParams.set("order[chapter]", order);
    url.searchParams.set("includeEmptyPages", "0");
    url.searchParams.set("includeFutureUpdates", "0");
    url.searchParams.set("includeExternalUrl", "0");

    const json = await fetchJson<{ data?: MdxChapter[]; total?: number }>(
      url.toString()
    );
    const batch = json?.data ?? [];
    total = json?.total ?? offset + batch.length;

    all.push(...batch);
    if (batch.length === 0) break;
    offset += batch.length;
  }

  // Dedupe by chapter number: keep most recent readableAt/publishAt
  const map = new Map<string, MdxChapter>();
  for (const ch of all) {
    const key = ch.attributes.chapter ?? ch.id;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, ch);
    } else {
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
  // Numeric sort when possible
  result.sort((a, b) => {
    const na = parseFloat(a.attributes.chapter ?? "NaN");
    const nb = parseFloat(b.attributes.chapter ?? "NaN");
    const aNum = !Number.isNaN(na);
    const bNum = !Number.isNaN(nb);
    if (aNum && bNum) return na - nb;
    if (aNum) return -1;
    if (bNum) return 1;
    return (a.attributes.chapter ?? "").localeCompare(
      b.attributes.chapter ?? ""
    );
  });

  return result;
}

// ----------------------
// Screen
// ----------------------
type Props = NativeStackScreenProps<RootStackParamList, "Manga">;

export default function MangaScreen({ route, navigation }: Props) {
  // Accept optional IDs; keep compatibility with your current params
  const { title, anilistId, mangadexId } = route.params as {
    title: string;
    anilistId?: number | string;
    mangadexId?: string | null;
  };

  const [mdxId, setMdxId] = useState<string | null>(mangadexId ?? null);
  const [chapters, setChapters] = useState<MdxChapter[]>([]);
  const [loading, setLoading] = useState(true);

  // Set header title for nicer UX
  useEffect(() => {
    navigation.setOptions({ title: title || "Manga" });
  }, [navigation, title]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        // Prefer id passed from Search
        let id = mangadexId ?? null;

        // Resolve MD id if not provided
        if (!id) {
          id = await findMangaDexIdByAniListOrTitle({ title, anilistId });
        }
        if (cancelled) return;

        setMdxId(id);

        if (id) {
          // Fetch chapters (add more languages if you want broader coverage)
          const ch = await listChaptersAll(
            id,
            ["en"],
            /* includeNSFW */ false,
            "asc"
          );
          if (!cancelled) setChapters(ch);
        } else {
          if (!cancelled) setChapters([]);
        }
      } catch (e) {
        if (!cancelled) {
          setMdxId(null);
          setChapters([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [title, anilistId, mangadexId]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!mdxId) {
    return (
      <View style={{ padding: 16 }}>
        <Text>Not found on MangaDex.</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 12 }}>
      <Text style={{ fontSize: 18, fontWeight: "700", marginBottom: 8 }}>
        {title}
      </Text>

      <FlatList
        data={chapters}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={{
              paddingVertical: 10,
              borderBottomWidth: 0.5,
              borderColor: "#ddd",
            }}
            // ✅ keep navigation.navigate
            onPress={() =>
              navigation.navigate("Reader", {
                chapterId: item.id,
                title: `${title} — Ch. ${item.attributes.chapter ?? "?"}`,
              })
            }
          >
            <Text>Chapter {item.attributes.chapter ?? "?"}</Text>
            {item.attributes.title ? (
              <Text style={{ color: "#666" }}>{item.attributes.title}</Text>
            ) : null}
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <Text style={{ color: "#666", paddingVertical: 12 }}>
            No chapters for the selected filters.
          </Text>
        }
      />
    </View>
  );
}
