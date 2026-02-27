"use client";

import React, { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { MapType } from '@/lib/types';
import { RefreshCw, Play, BarChart3, Settings2 } from 'lucide-react';

interface ScenarioControlsProps {
  onGenerate: (type: MapType, seed: number) => void;
  onRunAStar: () => void;
  onRunMLTrials: () => void;
  isGenerating: boolean;
  isPlanning: boolean;
}

export function ScenarioControls({
  onGenerate,
  onRunAStar,
  onRunMLTrials,
  isGenerating,
  isPlanning
}: ScenarioControlsProps) {
  const [mapType, setMapType] = React.useState<MapType>('random');
  const [seed, setSeed] = React.useState(0);

  // Avoid hydration mismatch by setting the initial random seed after mount
  useEffect(() => {
    setSeed(Math.floor(Math.random() * 10000));
  }, []);

  return (
    <Card className="shadow-lg border-none bg-white">
      <CardHeader className="pb-4">
        <CardTitle className="text-xl flex items-center gap-2 font-headline">
          <Settings2 className="w-5 h-5 text-primary" />
          Scenario Configuration
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="map-type">Map Architecture</Label>
            <Select value={mapType} onValueChange={(v) => setMapType(v as MapType)}>
              <SelectTrigger id="map-type">
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="open">Open Field</SelectItem>
                <SelectItem value="random">Random Scatters</SelectItem>
                <SelectItem value="corridor">Narrow Corridors</SelectItem>
                <SelectItem value="maze">Dense Maze</SelectItem>
                <SelectItem value="clustered">Clustered Blocks</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="seed">Reproducibility Seed</Label>
            <Input 
              id="seed" 
              type="number" 
              value={seed} 
              onChange={(e) => setSeed(parseInt(e.target.value) || 0)} 
            />
          </div>
        </div>

        <Button 
          className="w-full bg-primary hover:bg-primary/90" 
          onClick={() => onGenerate(mapType, seed)}
          disabled={isGenerating}
        >
          {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <RefreshCw className="w-4 h-4 mr-2" />}
          Generate Map & Scenario
        </Button>

        <div className="pt-4 border-t space-y-3">
          <Label className="text-xs uppercase text-muted-foreground font-semibold">Simulation Control</Label>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={onRunAStar} disabled={isPlanning}>
              <Play className="w-4 h-4 mr-2 text-blue-600" />
              Run A*
            </Button>
            <Button variant="outline" onClick={onRunMLTrials} disabled={isPlanning}>
              <BarChart3 className="w-4 h-4 mr-2 text-teal-600" />
              Run ML (5 Trials)
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
