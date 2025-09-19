// lib/anilist.ts
const ANILIST_SEARCH = `
query ($q: String, $page: Int = 1, $perPage: Int = 20) {
  Page(page: $page, perPage: $perPage) {
    media(search: $q, type: MANGA, sort: POPULARITY_DESC) {
      id
      title { romaji english native }
      countryOfOrigin
      format
      genres
      tags { name }
      coverImage { large }
    }
  }
}`;

export async function searchMangaAniList(q: string) {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: ANILIST_SEARCH, variables: { q } }),
  });
  const json = await res.json();
  return json?.data?.Page?.media ?? [];
}
