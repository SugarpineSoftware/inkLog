import type { MeiliSearch } from 'meilisearch';

const INDEX_NAME = 'inklog';

export interface TattooSearchDocument {
  id: string;
  title: string;
  description: string | null;
  tags: string[];
  style: string | null;
  color_type: string | null;
  body_location: string | null;
  type: string;
  artist_name: string | null;
  username: string;
  user_id: string;
  cover_image_url: string | null;
  like_count: number;
  save_count: number;
  created_at: string;
  visibility: string;
}

export interface SearchFilters {
  style?: string;
  color_type?: string;
  body_location?: string;
  type?: string;
}

export interface SearchResult {
  hits: TattooSearchDocument[];
  total: number;
  page: number;
  limit: number;
}

export async function indexTattoo(
  searchClient: MeiliSearch,
  tattoo: TattooSearchDocument,
): Promise<void> {
  const index = searchClient.index(INDEX_NAME);
  await index.addDocuments([tattoo]);
}

export async function deleteTattooFromIndex(
  searchClient: MeiliSearch,
  tattooId: string,
): Promise<void> {
  const index = searchClient.index(INDEX_NAME);
  await index.deleteDocument(tattooId);
}

export async function search(
  searchClient: MeiliSearch,
  query: string,
  filters: SearchFilters,
  page = 1,
  limit = 20,
): Promise<SearchResult> {
  const filterParts: string[] = ['visibility = "public"'];
  if (filters.style)         filterParts.push(`style = "${filters.style}"`);
  if (filters.color_type)    filterParts.push(`color_type = "${filters.color_type}"`);
  if (filters.body_location) filterParts.push(`body_location = "${filters.body_location}"`);
  if (filters.type)          filterParts.push(`type = "${filters.type}"`);

  const index = searchClient.index(INDEX_NAME);
  const results = await index.search(query || '', {
    filter: filterParts.join(' AND '),
    offset: (page - 1) * limit,
    limit,
    attributesToHighlight: ['title', 'description', 'tags'],
  });

  return {
    hits: results.hits as TattooSearchDocument[],
    total: results.estimatedTotalHits ?? 0,
    page,
    limit,
  };
}
