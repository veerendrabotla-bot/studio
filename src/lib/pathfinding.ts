import { Grid, Point, PathResult } from './types';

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

function calculateEnergy(path: Point[]): number {
  if (path.length === 0) return 0;
  let energy = 0;
  let prev = path[0];
  let prevDir = null;

  for (let i = 1; i < path.length; i++) {
    const curr = path[i];
    energy += 1.0; // Base movement cost
    
    const currDir = { dx: curr.x - prev.x, dy: curr.y - prev.y };
    if (prevDir && (prevDir.dx !== currDir.dx || prevDir.dy !== currDir.dy)) {
      energy += 0.5; // Turn cost
    }
    prevDir = currDir;
    prev = curr;
  }
  return energy;
}

function countTurns(path: Point[]): number {
  if (path.length < 3) return 0;
  let turns = 0;
  for (let i = 2; i < path.length; i++) {
    const p1 = path[i - 2];
    const p2 = path[i - 1];
    const p3 = path[i];
    if (p1.x !== p3.x && p1.y !== p3.y) {
      turns++;
    }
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

  return {
    path: [],
    energy: 0,
    pathLength: 0,
    numTurns: 0,
    isSuccess: false,
    algorithm: 'A*',
  };
}

/**
 * Simulates a Supervised ML Agent.
 * In a real scenario, this would call an ONNX/TensorFlow model.
 * Here, we simulate ML behavior by introducing sub-optimal choices or 
 * "shortcuts" that might be more or less energy efficient.
 */
export function mlAgent(grid: Grid, start: Point, goal: Point, trialId?: string): PathResult {
  // To simulate an ML agent, we use A* with a "noise" factor in the heuristic
  // and sometimes skipping turned-based optimizations.
  const openSet = [start];
  const cameFrom = new Map<string, Point>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();

  const key = (p: Point) => `${p.x},${p.y}`;
  const h = (p: Point) => {
    const dist = Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y);
    // ML agents might have "noisy" perceptions
    return dist * (0.8 + Math.random() * 0.4);
  };

  gScore.set(key(start), 0);
  fScore.set(key(start), h(start));

  let steps = 0;
  const maxSteps = grid.length * grid[0].length * 2;

  while (openSet.length > 0 && steps < maxSteps) {
    steps++;
    openSet.sort((a, b) => (fScore.get(key(a)) ?? Infinity) - (fScore.get(key(b)) ?? Infinity));
    
    // ML agents might be stochastic
    const idx = Math.random() < 0.1 ? Math.floor(Math.random() * Math.min(3, openSet.length)) : 0;
    const current = openSet.splice(idx, 1)[0];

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
        algorithm: 'ML Agent',
        trialId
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

  return {
    path: [],
    energy: 0,
    pathLength: 0,
    numTurns: 0,
    isSuccess: false,
    algorithm: 'ML Agent',
    trialId
  };
}