import { Grid, MapType, Point } from './types';

// Simple PRNG to handle seedable maps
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

  switch (type) {
    case 'open':
      return grid;
    case 'random':
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (rng.next() < 0.2) grid[y][x] = 1;
        }
      }
      break;
    case 'corridor':
      const corridorWidth = 3;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (x < (size / 2 - corridorWidth) || x > (size / 2 + corridorWidth)) {
            if (rng.next() < 0.8) grid[y][x] = 1;
          }
        }
      }
      break;
    case 'maze':
      // Simplified maze logic: dense blocks
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (x % 2 === 0 && y % 2 === 0) {
            if (rng.next() < 0.7) grid[y][x] = 1;
          }
        }
      }
      break;
    case 'clustered':
      const clusters = 5;
      for (let i = 0; i < clusters; i++) {
        const cx = Math.floor(rng.next() * size);
        const cy = Math.floor(rng.next() * size);
        const radius = Math.floor(rng.next() * 3) + 2;
        for (let y = Math.max(0, cy - radius); y < Math.min(size, cy + radius); y++) {
          for (let x = Math.max(0, cx - radius); x < Math.min(size, cx + radius); x++) {
            if (rng.next() < 0.6) grid[y][x] = 1;
          }
        }
      }
      break;
  }

  return grid;
}

export function findValidStartGoal(grid: Grid, seed: number): { start: Point, goal: Point } {
  const size = grid.length;
  const rng = new SeededRandom(seed + 100);
  
  const findEmpty = () => {
    while (true) {
      const x = Math.floor(rng.next() * size);
      const y = Math.floor(rng.next() * size);
      if (grid[y][x] === 0) return { x, y };
    }
  };

  const start = findEmpty();
  let goal = findEmpty();
  
  // Ensure they aren't too close
  while (Math.abs(start.x - goal.x) + Math.abs(start.y - goal.y) < size / 2) {
    goal = findEmpty();
  }

  return { start, goal };
}