"use client";

import React, { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { MapType } from '@/lib/types';
import { RefreshCw, Play, BarChart3, Settings2, Database } from 'lucide-react';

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
            <Label htmlFor="map-type">Map Category</Label>
            <Select value={mapType} onValueChange={(v) => setMapType(v as MapType)}>
              <SelectTrigger id="map-type">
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
            <Label htmlFor="seed">Global Seed</Label>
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
          <div className="grid grid-cols-1 gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" onClick={onRunAStar} disabled={isPlanning}>
                <Play className="w-4 h-4 mr-2 text-blue-600" />
                Run A*
              </Button>
              <Button variant="outline" onClick={onRunMLTrials} disabled={isPlanning}>
                <BarChart3 className="w-4 h-4 mr-2 text-teal-600" />
                Run ML (5x)
              </Button>
            </div>
            <Button className="bg-slate-800 hover:bg-slate-900" onClick={onRunFullProtocol} disabled={isPlanning}>
              <Database className="w-4 h-4 mr-2" />
              Run Full Protocol (600 Runs)
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
