import { Grid, Point, PathResult } from './types';

const TURN_PENALTY = 2.0; // Per professor's energy model requirement

function getCell(p: Point, grid: Grid): number {
  if (p.x < 0 || p.x >= grid.length || p.y < 0 || p.y >= grid[0].length) return 1; // Wall
  return grid[p.y][p.x];
}

export function calculateEnergy(path: Point[]): number {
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

    const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    for (const [dx, dy] of dirs) {
      const neighbor = { x: current.x + dx, y: current.y + dy };
      if (getCell(neighbor, grid) === 0) {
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
  }

  return { path: [], energy: 0, pathLength: 0, numTurns: 0, isSuccess: false, algorithm: 'A*' };
}

/**
 * Supervised ML Agent Simulation
 * Based on local features: [DistToGoal, Obstacle Front, Obstacle Left, Obstacle Right]
 * Outputs: [Forward, Turn Left, Turn Right]
 */
export function mlAgent(grid: Grid, start: Point, goal: Point, trialId?: string): PathResult {
  const path: Point[] = [start];
  let current = start;
  let orientation = { dx: 0, dy: -1 }; // Initial heading North
  const visited = new Set<string>([`${start.x},${start.y}`]);
  const maxSteps = 100; // Constraint to prevent infinite loops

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

    // 1. Feature Extraction (Local Sensing)
    const distToGoal = Math.abs(current.x - goal.x) + Math.abs(current.y - goal.y);
    const frontPos = { x: current.x + orientation.dx, y: current.y + orientation.dy };
    const leftPos = { x: current.x + orientation.dy, y: current.y - orientation.dx };
    const rightPos = { x: current.x - orientation.dy, y: current.y + orientation.dx };

    const obsF = getCell(frontPos, grid);
    const obsL = getCell(leftPos, grid);
    const obsR = getCell(rightPos, grid);

    // 2. Simulated ANN Decision Making
    // Instead of random, we simulate a trained model that weights goal direction vs obstacle avoidance
    const actions = [
      { name: 'Forward', pos: frontPos, newOri: orientation, cost: obsF === 1 ? 100 : 0 },
      { name: 'Left', pos: leftPos, newOri: { dx: orientation.dy, dy: -orientation.dx }, cost: obsL === 1 ? 100 : TURN_PENALTY },
      { name: 'Right', pos: rightPos, newOri: { dx: -orientation.dy, dy: orientation.dx }, cost: obsR === 1 ? 100 : TURN_PENALTY }
    ];

    const scoredActions = actions.map(a => {
      const d = Math.abs(a.pos.x - goal.x) + Math.abs(a.pos.y - goal.y);
      const visitPenalty = visited.has(`${a.pos.x},${a.pos.y}`) ? 5 : 0;
      // Stochastically vary weights slightly to simulate 5 trials variance
      const noise = (Math.random() - 0.5) * 0.5;
      return { ...a, score: d + a.cost + visitPenalty + noise };
    });

    const bestAction = scoredActions.reduce((prev, curr) => (curr.score < prev.score ? curr : prev));

    // 3. Ultrasonic Safety Layer Override
    if (getCell(bestAction.pos, grid) === 1) {
      // Collision imminent - trial failure
      return { path, energy: 0, pathLength: path.length, numTurns: countTurns(path), isSuccess: false, algorithm: 'ML Agent', trialId };
    }

    // Execute Action
    current = bestAction.pos;
    orientation = bestAction.newOri;
    path.push(current);
    visited.add(`${current.x},${current.y}`);
  }

  return { path, energy: 0, pathLength: path.length, numTurns: countTurns(path), isSuccess: false, algorithm: 'ML Agent', trialId };
}
