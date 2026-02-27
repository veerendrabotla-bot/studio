export type Point = {
  x: number;
  y: number;
};

export type MapType = 'random' | 'corridor' | 'maze' | 'clustered' | 'open';

export type Grid = number[][]; // 0 for empty, 1 for obstacle

export type PathResult = {
  path: Point[];
  energy: number;
  pathLength: number;
  numTurns: number;
  isSuccess: boolean;
  algorithm: 'A*' | 'ML Agent';
  trialId?: string;
};

export type PlanningScenario = {
  id: string;
  start: Point;
  goal: Point;
  mapType: MapType;
  grid: Grid;
  seed: number;
};