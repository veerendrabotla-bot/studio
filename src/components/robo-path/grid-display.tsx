"use client";

import React from 'react';
import { Grid, Point, PathResult } from '@/lib/types';
import { cn } from '@/lib/utils';

interface GridDisplayProps {
  grid: Grid;
  start: Point;
  goal: Point;
  aStarResult?: PathResult;
  mlResults?: PathResult[];
  showAStar?: boolean;
  showML?: boolean;
  activeMLIndex?: number;
}

export function GridDisplay({
  grid,
  start,
  goal,
  aStarResult,
  mlResults,
  showAStar = true,
  showML = true,
  activeMLIndex = 0
}: GridDisplayProps) {
  const size = grid.length;

  const getCellClass = (x: number, y: number) => {
    const isObstacle = grid[y][x] === 1;
    const isStart = start.x === x && start.y === y;
    const isGoal = goal.x === x && goal.y === y;

    return cn(
      "w-full h-full border-[0.5px] border-border/30 transition-all duration-300",
      isObstacle ? "bg-slate-800" : "bg-white",
      isStart && "bg-blue-500 scale-90 rounded-sm shadow-[0_0_10px_rgba(34,88,203,0.5)]",
      isGoal && "bg-emerald-500 scale-90 rounded-sm shadow-[0_0_10px_rgba(28,143,172,0.5)]"
    );
  };

  const isPointInPath = (p: Point, path: Point[]) => {
    return path.some(pt => pt.x === p.x && pt.y === p.y);
  };

  return (
    <div className="relative aspect-square w-full max-w-[600px] bg-slate-100 rounded-lg overflow-hidden shadow-xl border border-border">
      <div 
        className="grid w-full h-full" 
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
      >
        {grid.map((row, y) => 
          row.map((_, x) => (
            <div key={`${x}-${y}`} className="relative group">
              <div className={getCellClass(x, y)} />
              
              {/* Path Overlays */}
              {showAStar && aStarResult?.isSuccess && isPointInPath({x, y}, aStarResult.path) && (
                <div className="absolute inset-0 bg-blue-500/30 animate-pulse pointer-events-none" />
              )}
              
              {showML && mlResults && mlResults[activeMLIndex]?.isSuccess && isPointInPath({x, y}, mlResults[activeMLIndex].path) && (
                <div className="absolute inset-0 bg-teal-500/40 pointer-events-none" />
              )}
            </div>
          ))
        )}
      </div>
      
      {/* Legend inside the grid area for quick ref if needed, or overlay */}
      <div className="absolute bottom-2 right-2 flex flex-col gap-1 bg-white/80 backdrop-blur-sm p-2 rounded text-[10px] font-medium shadow-md">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-blue-500 rounded-full" /> <span>Start</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-emerald-500 rounded-full" /> <span>Goal</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-slate-800 rounded-sm" /> <span>Obstacle</span>
        </div>
        {showAStar && (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-blue-300 rounded-sm" /> <span>A* Path</span>
          </div>
        )}
        {showML && (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-teal-500/60 rounded-sm" /> <span>ML Path</span>
          </div>
        )}
      </div>
    </div>
  );
}