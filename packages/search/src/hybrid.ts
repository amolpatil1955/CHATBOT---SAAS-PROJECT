import type { HybridHit, HybridWeights, SearchHit } from './types';

/**
 * Min-max normalize scores to [0,1] (Score Normalization). Equal values — or a
 * single value — map to 1, so a lone arm still contributes fully.
 */
export function minMaxNormalize(values: number[]): number[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  if (range === 0) return values.map(() => 1);
  return values.map((value) => (value - min) / range);
}

/**
 * Result Fusion: merge the vector + keyword arms by chunk, normalize each arm,
 * and combine with configurable weights. Chunks present in only one arm keep a
 * 0 contribution from the other. Returned ranked by hybrid score, descending.
 */
export function fuseHybrid(
  vectorHits: SearchHit[],
  keywordHits: SearchHit[],
  weights: HybridWeights,
): HybridHit[] {
  const vectorNorms = minMaxNormalize(vectorHits.map((hit) => hit.score));
  const keywordNorms = minMaxNormalize(keywordHits.map((hit) => hit.score));

  const merged = new Map<string, HybridHit>();
  const ensure = (hit: SearchHit): HybridHit => {
    let entry = merged.get(hit.chunkId);
    if (!entry) {
      entry = {
        ...hit,
        vectorScore: null,
        keywordScore: null,
        vectorNorm: 0,
        keywordNorm: 0,
        hybridScore: 0,
      };
      merged.set(hit.chunkId, entry);
    }
    return entry;
  };

  vectorHits.forEach((hit, index) => {
    const entry = ensure(hit);
    entry.vectorScore = hit.score;
    entry.vectorNorm = vectorNorms[index] ?? 0;
  });
  keywordHits.forEach((hit, index) => {
    const entry = ensure(hit);
    entry.keywordScore = hit.score;
    entry.keywordNorm = keywordNorms[index] ?? 0;
  });

  for (const entry of merged.values()) {
    entry.hybridScore =
      weights.vectorWeight * entry.vectorNorm + weights.keywordWeight * entry.keywordNorm;
  }

  return [...merged.values()].sort((a, b) => b.hybridScore - a.hybridScore);
}
