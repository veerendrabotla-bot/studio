import { Grid, MapType, Point } from './types';

class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed;
  }
  next() {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }
}

export function generateGrid(size: number, type: MapType, seed: number): Grid {
  const rng = new SeededRandom(seed);
  const grid: Grid = Array(size).fill(0).map(() => Array(size).fill(0));

  const fillRandom = (density: number) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (rng.next() < density) grid[y][x] = 1;
      }
    }
  };

  switch (type) {
    case 'Map-A': // Sparse (10-15%)
      fillRandom(0.12);
      break;
    case 'Map-B': // Medium (20-25%)
      fillRandom(0.22);
      break;
    case 'Map-C': // Dense (30-35%)
      fillRandom(0.32);
      break;
    case 'Map-D': // Corridor (Structured)
      const corridorWidth = 4;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const isWall = x < (size / 2 - corridorWidth) || x > (size / 2 + corridorWidth);
          if (isWall) {
            if (rng.next() < 0.85) grid[y][x] = 1;
          }
        }
      }
      break;
    case 'Map-E': // Random Complex (Mixed)
      fillRandom(0.20);
      const clusters = 4;
      for (let i = 0; i < clusters; i++) {
        const cx = Math.floor(rng.next() * size);
        const cy = Math.floor(rng.next() * size);
        const r = 3;
        for (let y = Math.max(0, cy-r); y < Math.min(size, cy+r); y++) {
          for (let x = Math.max(0, cx-r); x < Math.min(size, cx+r); x++) {
            grid[y][x] = 1;
          }
        }
      }
      break;
  }

  return grid;
}

export function findValidStartGoal(grid: Grid, seed: number): { start: Point, goal: Point } {
  const size = grid.length;
  const rng = new SeededRandom(seed + 999);
  
  const findEmpty = () => {
    let attempts = 0;
    while (attempts < 500) {
      const x = Math.floor(rng.next() * size);
      const y = Math.floor(rng.next() * size);
      if (grid[y][x] === 0) return { x, y };
      attempts++;
    }
    return { x: 0, y: 0 };
  };

  let start = findEmpty();
  let goal = findEmpty();
  
  let attempts = 0;
  while (Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y) < size / 2 && attempts < 100) {
    goal = findEmpty();
    attempts++;
  }

  return { start, goal };
}
