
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
  algorithm: 'A*' | 'Energy-Aware A*' | 'Weighted A*' | 'ML Agent';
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

export type EnergyModel = {
  forwardCost: number;
  turnPenalty: number;
};

export type TrainingConfig = {
  layers: number;
  neurons: number;
  learningRate: number;
  epochs: number;
  batchSize: number;
};

export type LogEntry = {
  timestamp: number;
  level: 'info' | 'error' | 'debug';
  message: string;
};
