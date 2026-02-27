import { PathResult } from './types';

export interface StatMetric {
  mean: number;
  stdDev: number;
}

export interface AggregatedStats {
  successRate: number;
  energy: StatMetric | null;
  pathLength: StatMetric | null;
  numTurns: StatMetric | null;
}

/**
 * Calculates aggregated statistics (Mean, Standard Deviation) for a set of path results.
 */
export function calculateStats(results: PathResult[]): AggregatedStats {
  const total = results.length;
  if (total === 0) {
    return { successRate: 0, energy: null, pathLength: null, numTurns: null };
  }

  const successResults = results.filter(r => r.isSuccess);
  const successRate = (successResults.length / total) * 100;

  if (successResults.length === 0) {
    return { successRate, energy: null, pathLength: null, numTurns: null };
  }

  const mean = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
  const stdDev = (arr: number[]) => {
    const m = mean(arr);
    return Math.sqrt(arr.reduce((a, b) => a + Math.pow(b - m, 2), 0) / arr.length);
  };

  const energies = successResults.map(r => r.energy);
  const lengths = successResults.map(r => r.pathLength);
  const turns = successResults.map(r => r.numTurns);

  return {
    successRate,
    energy: { mean: mean(energies), stdDev: stdDev(energies) },
    pathLength: { mean: mean(lengths), stdDev: stdDev(lengths) },
    numTurns: { mean: mean(turns), stdDev: stdDev(turns) },
  };
}
