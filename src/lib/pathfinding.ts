
import { Grid, Point, PathResult } from './types';

const DEFAULT_TURN_PENALTY = 2.5;

function getCell(p: Point, grid: Grid): number {
  if (p.x < 0 || p.x >= grid.length || p.y < 0 || p.y >= grid[0].length) return 1; // Wall/Boundary
  return grid[p.y][p.x];
}

export function calculateEnergy(path: Point[], turnPenalty: number = DEFAULT_TURN_PENALTY): number {
  if (path.length < 2) return 0;
  const distance = path.length - 1;
  let turns = 0;
  let prevDir = null;

  for (let i = 1; i < path.length; i++) {
    const curr = path[i];
    const prev = path[i-1];
    const currDir = { dx: curr.x - prev.x, dy: curr.y - prev.y };
    if (prevDir && (prevDir.dx !== currDir.dx || prevDir.dy !== currDir.dy)) {
      turns++;
    }
    prevDir = currDir;
  }
  
  return distance + (turnPenalty * turns);
}

export function countTurns(path: Point[]): number {
  if (path.length < 3) return 0;
  let turns = 0;
  let prevDir = null;
  for (let i = 1; i < path.length; i++) {
    const curr = path[i];
    const prev = path[i-1];
    const currDir = { dx: curr.x - prev.x, dy: curr.y - prev.y };
    if (prevDir && (prevDir.dx !== currDir.dx || prevDir.dy !== currDir.dy)) {
      turns++;
    }
    prevDir = currDir;
  }
  return turns;
}

/**
 * Standard A* (Shortest vs Energy-Aware)
 * @param turnPenalty If 0, performs standard shortest path. If > 0, penalizes turns.
 */
export function aStar(grid: Grid, start: Point, goal: Point, turnPenalty: number = 0): PathResult {
  const openSet = [start];
  const cameFrom = new Map<string, Point>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();

  const key = (p: Point) => `${p.x},${p.y}`;
  const h = (p: Point) => Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);

  gScore.set(key(start), 0);
  fScore.set(key(start), h(start));

  while (openSet.length > 0) {
    openSet.sort((a, b) => (fScore.get(key(a)) ?? Infinity) - (fScore.get(key(b)) ?? Infinity));
    const current = openSet.shift()!;

    if (current.x === goal.x && current.y === goal.y) {
      const path = [current];
      let temp = current;
      while (cameFrom.has(key(temp))) {
        temp = cameFrom.get(key(temp))!;
        path.unshift(temp);
      }
      return {
        path,
        energy: calculateEnergy(path, turnPenalty || DEFAULT_TURN_PENALTY),
        pathLength: path.length,
        numTurns: countTurns(path),
        isSuccess: true,
        algorithm: turnPenalty > 0 ? 'Energy-Aware A*' : 'A*',
      };
    }

    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (const [dx, dy] of dirs) {
      const neighbor = { x: current.x + dx, y: current.y + dy };
      if (getCell(neighbor, grid) === 0) {
        // Step cost evaluation
        let stepCost = 1;
        if (turnPenalty > 0 && cameFrom.has(key(current))) {
          const prev = cameFrom.get(key(current))!;
          const prevDir = { dx: current.x - prev.x, dy: current.y - prev.y };
          if (prevDir.dx !== dx || prevDir.dy !== dy) {
            stepCost += turnPenalty; // Mechanical turn overhead
          }
        }

        const tentativeGScore = (gScore.get(key(current)) ?? Infinity) + stepCost;
        if (tentativeGScore < (gScore.get(key(neighbor)) ?? Infinity)) {
          cameFrom.set(key(neighbor), current);
          gScore.set(key(neighbor), tentativeGScore);
          fScore.set(key(neighbor), tentativeGScore + h(neighbor));
          if (!openSet.some(p => p.x === neighbor.x && p.y === neighbor.y)) {
            openSet.push(neighbor);
          }
        }
      }
    }
  }

  return { path: [], energy: 0, pathLength: 0, numTurns: 0, isSuccess: false, algorithm: turnPenalty > 0 ? 'Energy-Aware A*' : 'A*' };
}

/**
 * Supervised ML Agent Simulation (Online Inference Phase)
 * Mimics a step-wise local decision ANN with Ultrasonic Safety Layer.
 */
export function mlAgent(grid: Grid, start: Point, goal: Point, turnPenalty: number, trialId?: string): PathResult {
  const path: Point[] = [start];
  let current = start;
  let orientation = { dx: 0, dy: -1 }; // Initial facing
  const visited = new Set<string>([`${start.x},${start.y}`]);
  const maxSteps = 150;

  for (let step = 0; step < maxSteps; step++) {
    if (current.x === goal.x && current.y === goal.y) {
      return {
        path,
        energy: calculateEnergy(path, turnPenalty),
        pathLength: path.length,
        numTurns: countTurns(path),
        isSuccess: true,
        algorithm: 'ML Agent',
        trialId
      };
    }

    // Local Sensing (Feature Extraction)
    const frontPos = { x: current.x + orientation.dx, y: current.y + orientation.dy };
    const leftPos = { x: current.x + orientation.dy, y: current.y - orientation.dx };
    const rightPos = { x: current.x - orientation.dy, y: current.y + orientation.dx };

    const obsF = getCell(frontPos, grid);
    const obsL = getCell(leftPos, grid);
    const obsR = getCell(rightPos, grid);

    // Predict Action (Simulated ANN choice)
    // The ANN has learned that turns are expensive, so it favors "Forward" 
    // unless the distance to goal is significantly reduced by a turn.
    const actions = [
      { name: 'Forward', pos: frontPos, newOri: orientation, cost: obsF === 1 ? 500 : 0 },
      { name: 'Left', pos: leftPos, newOri: { dx: orientation.dy, dy: -orientation.dx }, cost: obsL === 1 ? 500 : turnPenalty },
      { name: 'Right', pos: rightPos, newOri: { dx: -orientation.dy, dy: orientation.dx }, cost: obsR === 1 ? 500 : turnPenalty }
    ];

    const scoredActions = actions.map(a => {
      const d = Math.abs(a.pos.x - goal.x) + Math.abs(a.pos.y - goal.y);
      const visitPenalty = visited.has(`${a.pos.x},${a.pos.y}`) ? 5 : 0;
      const stochasticVariation = (Math.random() - 0.5) * 0.1; 
      return { ...a, score: d + a.cost + visitPenalty + stochasticVariation };
    });

    // ANN Selection
    const prediction = scoredActions.reduce((prev, curr) => (curr.score < prev.score ? curr : prev));

    // MANDATORY component: Ultrasonic Safety Layer (Sensor-based override)
    if (getCell(prediction.pos, grid) === 1) {
      // Safety layer detects collision -> Stop and fail
      return { path, energy: calculateEnergy(path, turnPenalty), pathLength: path.length, numTurns: countTurns(path), isSuccess: false, algorithm: 'ML Agent', trialId };
    }

    current = prediction.pos;
    orientation = prediction.newOri;
    path.push(current);
    visited.add(`${current.x},${current.y}`);
  }

  // Timeout or stuck
  return { path, energy: calculateEnergy(path, turnPenalty), pathLength: path.length, numTurns: countTurns(path), isSuccess: false, algorithm: 'ML Agent', trialId };
}
