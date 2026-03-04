"use client";

import React, { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { MapType } from '@/lib/types';
import { RefreshCw, Play, BarChart3, Settings2, Database, Info } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface ScenarioControlsProps {
  onGenerate: (type: MapType, seed: number) => void;
  onRunAStar: () => void;
  onRunMLTrials: () => void;
  onRunFullProtocol: () => void;
  isGenerating: boolean;
  isPlanning: boolean;
}

export function ScenarioControls({
  onGenerate,
  onRunAStar,
  onRunMLTrials,
  onRunFullProtocol,
  isGenerating,
  isPlanning
}: ScenarioControlsProps) {
  const [mapType, setMapType] = React.useState<MapType>('Map-A');
  const [seed, setSeed] = React.useState(0);

  useEffect(() => {
    setSeed(Math.floor(Math.random() * 10000));
  }, []);

  return (
    <Card className="shadow-lg border-none bg-white overflow-hidden">
      <CardHeader className="pb-4 bg-slate-50/50 border-b">
        <CardTitle className="text-lg flex items-center gap-2 font-headline font-bold text-slate-700">
          <Settings2 className="w-4 h-4 text-primary" />
          Experiment Config
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 pt-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="map-type" className="text-[10px] uppercase font-bold text-slate-400">Map Architecture</Label>
            <Select value={mapType} onValueChange={(v) => setMapType(v as MapType)}>
              <SelectTrigger id="map-type" className="bg-slate-50 border-slate-200">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Map-A">Map-A (Sparse)</SelectItem>
                <SelectItem value="Map-B">Map-B (Medium)</SelectItem>
                <SelectItem value="Map-C">Map-C (Dense)</SelectItem>
                <SelectItem value="Map-D">Map-D (Corridor)</SelectItem>
                <SelectItem value="Map-E">Map-E (Mixed)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-1">
              <Label htmlFor="seed" className="text-[10px] uppercase font-bold text-slate-400">Global Seed</Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="w-3 h-3 text-slate-300 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-[10px] max-w-[150px]">Ensures research reproducibility by creating identical environments for every user.</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Input 
              id="seed" 
              type="number" 
              className="bg-slate-50 border-slate-200"
              value={seed} 
              onChange={(e) => setSeed(parseInt(e.target.value) || 0)} 
            />
          </div>
        </div>

        <Button 
          className="w-full bg-primary hover:bg-primary/90 shadow-md font-bold text-xs h-11" 
          onClick={() => onGenerate(mapType, seed)}
          disabled={isGenerating}
        >
          {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
          GENERATE SCENARIO
        </Button>

        <div className="pt-6 border-t space-y-4">
          <Label className="text-[10px] uppercase text-muted-foreground font-bold tracking-widest">Protocol Execution</Label>
          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={onRunAStar} disabled={isPlanning} className="h-10 border-blue-200 hover:bg-blue-50 text-blue-700 font-bold text-[11px]">
                <Play className="w-3.5 h-3.5 mr-2" />
                RUN A*
              </Button>
              <Button variant="outline" onClick={onRunMLTrials} disabled={isPlanning} className="h-10 border-teal-200 hover:bg-teal-50 text-teal-700 font-bold text-[11px]">
                <BarChart3 className="w-3.5 h-3.5 mr-2" />
                RUN ML (5X)
              </Button>
            </div>
            <Button 
              className="bg-slate-800 hover:bg-slate-900 shadow-lg font-bold text-[11px] h-10 gap-2" 
              onClick={onRunFullProtocol} 
              disabled={isPlanning}
            >
              <Database className="w-4 h-4" />
              FULL PROTOCOL (600 RUNS)
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
