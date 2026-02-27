export type Point = {
  x: number;
  y: number;
};

export type MapType = 'Map-A' | 'Map-B' | 'Map-C' | 'Map-D' | 'Map-E';

export type Grid = number[][]; // 0 for empty, 1 for obstacle

export type PathResult = {
  path: Point[];
  energy: number;
  pathLength: number;
  numTurns: number;
  isSuccess: boolean;
  algorithm: 'A*' | 'ML Agent';
  trialId?: string;
  mapType?: MapType;
};

export type PlanningScenario = {
  id: string;
  start: Point;
  goal: Point;
  mapType: MapType;
  grid: Grid;
  seed: number;
};

export interface BatchResult {
  mapType: MapType;
  aStar: {
    energy: { mean: number; stdDev: number };
    length: number;
    turns: number;
  };
  ml: {
    energy: { mean: number; stdDev: number };
    length: number;
    turns: number;
  };
  reduction: number;
  successRate: number;
}
