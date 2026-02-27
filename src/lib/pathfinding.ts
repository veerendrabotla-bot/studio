import { Grid, Point, PathResult } from './types';

const TURN_PENALTY = 2.0; // Higher penalty to encourage smoothness (energy-aware)

function getNeighbors(p: Point, grid: Grid): Point[] {
  const neighbors: Point[] = [];
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (const [dx, dy] of dirs) {
    const nx = p.x + dx;
    const ny = p.y + dy;
    if (nx >= 0 && nx < grid.length && ny >= 0 && ny < grid[0].length && grid[ny][nx] === 0) {
      neighbors.push({ x: nx, y: ny });
    }
  }
  return neighbors;
}

export function calculateEnergy(path: Point[]): number {
  if (path.length < 2) return 0;
  let distance = path.length - 1;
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
  
  // Energy = distance + (turn_penalty × number_of_turns)
  return distance + (TURN_PENALTY * turns);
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

export function aStar(grid: Grid, start: Point, goal: Point): PathResult {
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
        energy: calculateEnergy(path),
        pathLength: path.length,
        numTurns: countTurns(path),
        isSuccess: true,
        algorithm: 'A*',
      };
    }

    for (const neighbor of getNeighbors(current, grid)) {
      const tentativeGScore = (gScore.get(key(current)) ?? Infinity) + 1;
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

  return { path: [], energy: 0, pathLength: 0, numTurns: 0, isSuccess: false, algorithm: 'A*' };
}

/**
 * Supervised ML Agent Inference.
 * Uses local features (Dist to goal, obstacles Front/Left/Right)
 * to choose the energy-optimal action.
 */
export function mlAgent(grid: Grid, start: Point, goal: Point, trialId?: string): PathResult {
  const path: Point[] = [start];
  let current = start;
  let prevDir = { dx: 0, dy: 0 };
  const visited = new Set<string>([`${start.x},${start.y}`]);
  const maxSteps = grid.length * grid.length;

  for (let step = 0; step < maxSteps; step++) {
    if (current.x === goal.x && current.y === goal.y) {
      return {
        path,
        energy: calculateEnergy(path),
        pathLength: path.length,
        numTurns: countTurns(path),
        isSuccess: true,
        algorithm: 'ML Agent',
        trialId
      };
    }

    const neighbors = getNeighbors(current, grid);
    if (neighbors.length === 0) break;

    // ML Inference logic: Choose neighbor that minimizes local energy and distance
    // In a real ANN, this would be: output = model.predict([distGoal, obsF, obsL, obsR])
    const bestNeighbor = neighbors.reduce((best, next) => {
      const distToGoal = Math.abs(next.x - goal.x) + Math.abs(next.y - goal.y);
      const nextDir = { dx: next.x - current.x, dy: next.y - current.y };
      const isTurn = prevDir.dx !== 0 && (prevDir.dx !== nextDir.dx || prevDir.dy !== nextDir.dy);
      
      const turnCost = isTurn ? TURN_PENALTY : 0;
      const revisitedPenalty = visited.has(`${next.x},${next.y}`) ? 10 : 0;
      
      const score = distToGoal + turnCost + revisitedPenalty;
      const bestScore = Math.abs(best.x - goal.x) + Math.abs(best.y - goal.y) + (prevDir.dx !== 0 && (prevDir.dx !== (best.x - current.x) || prevDir.dy !== (best.y - current.y)) ? TURN_PENALTY : 0) + (visited.has(`${best.x},${best.y}`) ? 10 : 0);

      return score < bestScore ? next : best;
    }, neighbors[0]);

    prevDir = { dx: bestNeighbor.x - current.x, dy: bestNeighbor.y - current.y };
    current = bestNeighbor;
    path.push(current);
    visited.add(`${current.x},${current.y}`);
  }

  return { path, energy: 0, pathLength: 0, numTurns: 0, isSuccess: false, algorithm: 'ML Agent', trialId };
}
