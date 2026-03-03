
"use client";

import React from 'react';
import { Grid, Point, PathResult } from '@/lib/types';
import { cn } from '@/lib/utils';

interface GridDisplayProps {
  grid: Grid;
  start: Point;
  goal: Point;
  shortestAStar?: PathResult;
  weightedAStar?: PathResult;
  smoothAStar?: PathResult;
  mlResults?: PathResult[];
  showShortest?: boolean;
  showWeighted?: boolean;
  showSmooth?: boolean;
  showML?: boolean;
  activeMLIndex?: number;
  onToggleCell?: (x: number, y: number) => void;
  isEditable?: boolean;
}

export function GridDisplay({
  grid,
  start,
  goal,
  shortestAStar,
  weightedAStar,
  smoothAStar,
  mlResults,
  showShortest = false,
  showWeighted = false,
  showSmooth = false,
  showML = true,
  activeMLIndex = 0,
  onToggleCell,
  isEditable = false
}: GridDisplayProps) {
  const size = grid.length;

  const getCellClass = (x: number, y: number) => {
    const isObstacle = grid[y][x] === 1;
    const isStart = start.x === x && start.y === y;
    const isGoal = goal.x === x && goal.y === y;

    return cn(
      "w-full h-full border-[1px] border-slate-800/20 transition-all duration-300",
      isObstacle ? "bg-slate-900" : "bg-white",
      isStart && "bg-indigo-600 scale-90 rounded-sm shadow-[0_0_15px_rgba(79,70,229,0.4)] z-10",
      isGoal && "bg-rose-600 scale-90 rounded-sm shadow-[0_0_15px_rgba(225,29,72,0.4)] z-10",
      isEditable && !isStart && !isGoal && "cursor-pointer hover:bg-slate-200"
    );
  };

  const isPointInPath = (p: Point, path: Point[]) => {
    return path.some(pt => pt.x === p.x && pt.y === p.y);
  };

  return (
    <div className="relative aspect-square w-full max-w-[600px] bg-slate-100 rounded-xl overflow-hidden shadow-2xl border border-slate-300 mx-auto">
      <div 
        className="grid w-full h-full" 
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)` }}
      >
        {grid.map((row, y) => 
          row.map((_, x) => (
            <div 
              key={`${x}-${y}`} 
              className="relative group flex items-center justify-center"
              onClick={() => isEditable && onToggleCell?.(x, y)}
            >
              <div className={getCellClass(x, y)} />
              
              {/* Path Indicators (Dots to allow overlapping visibility) */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center gap-0.5">
                {showShortest && shortestAStar?.isSuccess && isPointInPath({x, y}, shortestAStar.path) && (
                  <div className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_5px_rgba(56,189,248,0.8)]" />
                )}

                {showWeighted && weightedAStar?.isSuccess && isPointInPath({x, y}, weightedAStar.path) && (
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_5px_rgba(16,185,129,0.8)]" />
                )}

                {showSmooth && smoothAStar?.isSuccess && isPointInPath({x, y}, smoothAStar.path) && (
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-[0_0_5px_rgba(245,158,11,0.8)]" />
                )}
                
                {showML && mlResults && mlResults[activeMLIndex]?.isSuccess && isPointInPath({x, y}, mlResults[activeMLIndex].path) && (
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_5px_rgba(99,102,241,0.8)]" />
                )}
              </div>
            </div>
          ))
        )}
      </div>
      
      <div className="absolute bottom-3 right-3 flex flex-col gap-1.5 bg-white/95 backdrop-blur-md p-3 rounded-lg text-[10px] font-bold shadow-xl border border-slate-200">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-indigo-600 rounded-sm" /> <span className="text-slate-700">Robot Start</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-rose-600 rounded-sm" /> <span className="text-slate-700">Goal Node</span>
        </div>
        <div className="h-px bg-slate-200 my-1" />
        {showShortest && shortestAStar && (
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 bg-sky-400 rounded-full" /> <span className="text-slate-500 font-medium">Shortest Path</span>
          </div>
        )}
        {showWeighted && weightedAStar && (
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full" /> <span className="text-slate-500 font-medium">Alternative Path</span>
          </div>
        )}
        {showSmooth && smoothAStar && (
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 bg-amber-500 rounded-full" /> <span className="text-slate-500 font-medium">Smooth Path</span>
          </div>
        )}
      </div>
    </div>
  );
}
