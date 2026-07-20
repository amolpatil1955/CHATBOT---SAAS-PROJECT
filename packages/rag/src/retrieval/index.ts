import { DEFAULT_TOP_K } from '@chatbot-pro/shared/constants';

import type { VectorMatch } from '../vector-store';

/** Parameters for a retrieval query. */
export interface RetrievalQuery {
  shopId: string;
  query: string;
  topK?: number;
}

/**
 * Retrieve the most relevant chunks for a query — placeholder.
 * Embeds the query, searches the vector store, and (later) re-ranks results.
 */
export async function retrieve(_query: RetrievalQuery & { topK?: number }): Promise<VectorMatch[]> {
  void DEFAULT_TOP_K;
  throw new Error('retrieve is not implemented yet.');
}
