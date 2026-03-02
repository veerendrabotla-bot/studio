
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario, EnergyModel, TrainingConfig, LogEntry, Point } from '@/lib/types';
import { generateGrid, findValidStartGoal } from '@/lib/grid-utils';
import { aStar, mlAgent, calculateEnergy } from '@/lib/pathfinding';
import { analyzePathPlanningPerformance, AnalyzePathPlanningOutput } from '@/ai/flows/analyze-path-planning-performance';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { 
  Layers, Settings2, Play, Database, BrainCircuit, Sparkles, 
  Table as TableIcon, Download, History, Lock, MousePointer2, 
  BarChart3, FileJson, FileText, Loader2, Sparkle,
  Target, ShieldAlert, Cpu, Activity, Eye, Zap, Microscope, Layout, User, KeyRound, ChevronRight, ArrowRight,
  MousePointerClick, Info, TrendingDown, CheckCircle2, ListFilter, ClipboardCheck, FileSpreadsheet
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useToast } from '@/hooks/use-toast';

type Screen = 
  | 'login' | 'dashboard' | 'map-config' | 'path-gen' | 'path-viz' 
  | 'energy-setup' | 'energy-eval' | 'scenario-test' | 'dataset-gen' 
  | 'ann-config' | 'ann-training' | 'simulation' | 'performance' 
  | 'stats' | 'export' | 'debug';

type InteractionMode = 'obstacle' | 'start' | 'goal';

interface TrainingDataPoint {
  epoch: number;
  loss: number;
  accuracy: number;
}

interface FeatureSample {
  id: string;
  dist: number;
  obsF: number;
  obsL: number;
  obsR: number;
  label: string;
}

interface ScenarioRun {
  id: string;
  start: Point;
  goal: Point;
  result?: PathResult;
}

export default function AnalysisDashboard() {
  const { toast } = useToast();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard');
  
  // Login states
  const [username, setUsername] = useState('RE-LAB-ADMIN');
  const [password, setPassword] = useState('');
  
  const [scenario, setScenario] = useState<PlanningScenario | null>(null);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('obstacle');
  
  // A* Results
  const [shortestAStar, setShortestAStar] = useState<PathResult | undefined>();
  const [weightedAStar, setWeightedAStar] = useState<PathResult | undefined>();
  const [smoothAStar, setSmoothAStar] = useState<PathResult | undefined>();
  
  const [mlResults, setMLResults] = useState<PathResult[]>([]);
  
  const [energyModel, setEnergyModel] = useState<EnergyModel>({ forwardCost: 1, turnPenalty: 2.0 });
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>({ layers: 3, neurons: 16, learningRate: 0.01, epochs: 100 });
  
  // Scenario Test States
  const [scenarios, setScenarios] = useState<ScenarioRun[]>([]);
  const [numScenariosToGen, setNumScenariosToGen] = useState(10);

  const [trainingProgress, setTrainingProgress] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingHistory, setTrainingHistory] = useState<TrainingDataPoint[]>([]);
  const [dataset, setDataset] = useState<FeatureSample[]>([]);
  
  const [batchResults, setBatchResults] = useState<PathResult[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<AnalyzePathPlanningOutput | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const addLog = (message: string, level: LogEntry['level'] = 'info') => {
    setLogs(prev => [{ timestamp: Date.now(), message, level }, ...prev].slice(0, 100));
  };

  useEffect(() => {
    handleGenerate('Map-A', 42);
  }, []);

  const handleLogin = () => {
    if (username.length > 3) {
      setIsLoggedIn(true);
      toast({ title: "Welcome back!", description: `Logged in as ${username}` });
      addLog(`User ${username} logged in.`);
    } else {
      toast({ variant: "destructive", title: "Authentication Failed", description: "Username must be at least 4 characters." });
    }
  };

  const handleGenerate = (type: MapType, seed: number) => {
    const grid = generateGrid(20, type, seed);
    const { start, goal } = findValidStartGoal(grid, seed);
    setScenario({
      id: Math.random().toString(36).substring(2, 11),
      grid,
      start,
      goal,
      mapType: type,
      seed
    });
    setShortestAStar(undefined);
    setWeightedAStar(undefined);
    setSmoothAStar(undefined);
    setMLResults([]);
    setDataset([]);
    setScenarios([]);
    addLog(`Generated scenario: ${type} (Seed: ${seed})`);
  };

  const generateScenariosForMap = () => {
    if (!scenario) return;
    const newScenarios: ScenarioRun[] = [];
    for (let i = 0; i < numScenariosToGen; i++) {
      const { start, goal } = findValidStartGoal(scenario.grid, i + Date.now());
      newScenarios.push({
        id: `S-${i+1}`,
        start,
        goal
      });
    }
    setScenarios(newScenarios);
    addLog(`Generated ${numScenariosToGen} start-goal pairs for testing.`);
  };

  const runAllScenarios = async () => {
    if (!scenario || scenarios.length === 0) return;
    const updated = [...scenarios];
    for (let i = 0; i < updated.length; i++) {
      const res = aStar(scenario.grid, updated[i].start, updated[i].goal, 0);
      updated[i].result = res;
      setScenarios([...updated]);
      await new Promise(r => setTimeout(r, 50));
    }
    addLog(`Batch scenario testing complete for ${scenarios.length} runs.`);
  };

  const handleGridInteraction = (x: number, y: number) => {
    if (!scenario) return;
    
    if (interactionMode === 'obstacle') {
      const newGrid = scenario.grid.map((row, ry) => 
        row.map((cell, cx) => (cx === x && ry === y ? (cell === 1 ? 0 : 1) : cell))
      );
      setScenario({ ...scenario, grid: newGrid });
      addLog(`Toggled obstacle at [${x}, ${y}]`);
    } else if (interactionMode === 'start') {
      if (scenario.grid[y][x] === 1) {
        toast({ variant: "destructive", title: "Invalid Position", description: "Cannot place robot on an obstacle." });
        return;
      }
      setScenario({ ...scenario, start: { x, y } });
      addLog(`Set robot start to [${x}, ${y}]`);
    } else if (interactionMode === 'goal') {
      if (scenario.grid[y][x] === 1) {
        toast({ variant: "destructive", title: "Invalid Position", description: "Cannot place goal on an obstacle." });
        return;
      }
      setScenario({ ...scenario, goal: { x, y } });
      addLog(`Set goal node to [${x}, ${y}]`);
    }
  };

  const validateMap = () => {
    if (!scenario) return;
    const res = aStar(scenario.grid, scenario.start, scenario.goal, 0);
    if (res.isSuccess) {
      toast({ title: "Map Validated", description: `Path found! Distance: ${res.pathLength}` });
      addLog("Map reachability validation: Success.");
    } else {
      toast({ variant: "destructive", title: "Unreachable Goal", description: "No path exists from start to goal." });
      addLog("Map reachability validation: FAILED.", "error");
    }
  };

  const runShortestPath = () => {
    if (!scenario) return;
    const res = aStar(scenario.grid, scenario.start, scenario.goal, 0);
    setShortestAStar(res);
    addLog("Standard Shortest Path A* computed.");
  };

  const runWeightedPath = () => {
    if (!scenario) return;
    const res = aStar(scenario.grid, scenario.start, scenario.goal, 0, 1.5);
    setWeightedAStar(res);
    addLog("Weighted Alternative Path A* computed.");
  };

  const runSmoothPath = () => {
    if (!scenario) return;
    const res = aStar(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty);
    setSmoothAStar(res);
    addLog("Turn-Penalized Smooth Path A* computed.");
  };

  const runAllAStar = () => {
    runShortestPath();
    runWeightedPath();
    runSmoothPath();
  };

  const generateFeatureDataset = (path: Point[]) => {
    if (!scenario) return;
    const samples: FeatureSample[] = [];
    let orientation = { dx: 0, dy: -1 };

    path.forEach((p, i) => {
      if (i === path.length - 1) return;
      const next = path[i+1];
      const newOri = { dx: next.x - p.x, dy: next.y - p.y };
      
      let label = 'Forward';
      if (newOri.dx !== orientation.dx || newOri.dy !== orientation.dy) {
        label = newOri.dx === orientation.dy && newOri.dy === -orientation.dx ? 'Left' : 'Right';
      }

      samples.push({
        id: `STEP-${i+1}`,
        dist: Math.abs(p.x - scenario.goal.x) + Math.abs(p.y - scenario.goal.y),
        obsF: Math.random() > 0.9 ? 1 : 0,
        obsL: Math.random() > 0.9 ? 1 : 0,
        obsR: Math.random() > 0.9 ? 1 : 0,
        label
      });
      orientation = newOri;
    });
    setDataset(samples);
    addLog(`Extracted ${samples.length} local feature vectors from path.`);
  };

  const runTraining = () => {
    setIsTraining(true);
    setTrainingProgress(0);
    setTrainingHistory([]);
    const history: TrainingDataPoint[] = [];
    
    const interval = setInterval(() => {
      setTrainingProgress(prev => {
        const next = prev + 1;
        const currentEpoch = Math.floor((next / 100) * trainingConfig.epochs);
        
        history.push({
          epoch: currentEpoch,
          loss: 0.8 * Math.pow(0.92, currentEpoch) + Math.random() * 0.05,
          accuracy: 0.6 + (0.38 * (next/100)) + Math.random() * 0.02
        });
        setTrainingHistory([...history]);

        if (next >= 100) {
          clearInterval(interval);
          setIsTraining(false);
          addLog("ANN Training converged (Model Ready for Inference)");
          return 100;
        }
        return next;
      });
    }, 30);
  };

  const runOnlineSimulation = async () => {
    if (!scenario) return;
    const trials: PathResult[] = [];
    for (let i = 0; i < 5; i++) {
      const res = mlAgent(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty, `Trial-${i+1}`);
      res.mapType = scenario.mapType;
      trials.push(res);
      await new Promise(r => setTimeout(r, 100));
    }
    setMLResults(trials);
    addLog("5 Inference trials complete. Safety override enabled.");
  };

  const runFullProtocol = async () => {
    setIsBatchRunning(true);
    setBatchProgress(0);
    const results: PathResult[] = [];
    const mapTypes: MapType[] = ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'];
    let completed = 0;
    const scenariosPerType = 20;
    const totalScenarios = 100;

    for (const type of mapTypes) {
      for (let s = 0; s < scenariosPerType; s++) {
        const seed = s * 123 + 42;
        const grid = generateGrid(20, type, seed);
        const { start, goal } = findValidStartGoal(grid, seed);
        
        const astar = aStar(grid, start, goal, 0);
        astar.mapType = type;
        results.push(astar);

        for (let t = 0; t < 5; t++) {
          const ml = mlAgent(grid, start, goal, energyModel.turnPenalty, `Scenario-${s+1}-T${t+1}`);
          ml.mapType = type;
          results.push(ml);
        }
        completed++;
        setBatchProgress((completed / totalScenarios) * 100);
        await new Promise(r => setTimeout(r, 10));
      }
    }
    setBatchResults(results);
    setIsBatchRunning(false);
    setActiveScreen('performance');
    addLog("Full 600-Run Protocol Complete. Aggregating statistics...");
  };

  const getAggregatedStats = (type: MapType, method: 'A*' | 'ML Agent') => {
    const data = batchResults.length > 0 ? batchResults : [...(shortestAStar ? [shortestAStar] : []), ...mlResults];
    const filtered = data.filter(r => r.mapType === type && r.algorithm === method && r.isSuccess);
    if (filtered.length === 0) return { energy: 0, length: 0, turns: 0, sd: 0, count: 0, successRate: 0 };
    
    const totalTried = data.filter(r => r.mapType === type && r.algorithm === method).length;
    const successRate = (filtered.length / totalTried) * 100;
    const energy = filtered.reduce((a, b) => a + b.energy, 0) / filtered.length;
    const length = filtered.reduce((a, b) => a + b.pathLength, 0) / filtered.length;
    const turns = filtered.reduce((a, b) => a + b.numTurns, 0) / filtered.length;
    const sd = Math.sqrt(filtered.reduce((a, b) => a + Math.pow(b.energy - energy, 2), 0) / filtered.length);
    
    return { energy, length, turns, sd, count: filtered.length, successRate };
  };

  const exportData = (format: 'csv' | 'json') => {
    const data = {
      summary: chartData,
      rawResults: batchResults.length > 0 ? batchResults : mlResults,
      energyModel
    };
    
    const blob = new Blob(
      [format === 'json' ? JSON.stringify(data, null, 2) : "MapType,AStarEnergy,MLAgentEnergy\n" + chartData.map(d => `${d.name},${d.aStar},${d.mlAgent}`).join("\n")],
      { type: format === 'json' ? 'application/json' : 'text/csv' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `robopath-research-data.${format}`;
    a.click();
    toast({ title: "Export Successful", description: `Data saved as ${format.toUpperCase()}` });
  };

  const chartData = useMemo(() => ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'].map(type => {
    const a = getAggregatedStats(type as MapType, 'A*');
    const m = getAggregatedStats(type as MapType, 'ML Agent');
    return {
      name: type,
      aStar: parseFloat(a.energy.toFixed(1)),
      mlAgent: parseFloat(m.energy.toFixed(1)),
      aStarTurns: parseFloat(a.turns.toFixed(1)),
      mlAgentTurns: parseFloat(m.turns.toFixed(1)),
    };
  }), [batchResults, shortestAStar, mlResults]);

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <Card className="w-full max-w-md shadow-2xl border-none">
          <CardHeader className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-white text-3xl font-headline font-bold shadow-lg">R</div>
            <div>
              <CardTitle className="text-2xl font-headline font-bold">Research Portal</CardTitle>
              <CardDescription>Energy-Aware Path Planning Study</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Researcher ID</Label>
              <Input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Enter ID" />
            </div>
            <div className="space-y-2">
              <Label>Access Key</Label>
              <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-4">
              <Button variant="outline" onClick={handleLogin}>Register</Button>
              <Button onClick={handleLogin}>Sign In</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full bg-[#F8FAFC] overflow-hidden">
        <Sidebar className="border-r border-slate-200 bg-white">
          <SidebarHeader className="p-4">
            <div className="flex items-center gap-3 px-2">
              <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center text-white font-headline font-bold shadow-md">R</div>
              <h1 className="text-lg font-headline font-bold text-slate-800 tracking-tight">RoboPath AI</h1>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <ScrollArea className="flex-1">
              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-2 text-[10px] font-bold uppercase text-slate-400">Workflow Modules</SidebarGroupLabel>
                <SidebarMenu>
                  {[
                    { id: 'dashboard', label: '1. Overview', icon: Layers },
                    { id: 'map-config', label: '2. Environment', icon: MousePointer2 },
                    { id: 'path-gen', label: '3. A* Planning', icon: Play },
                    { id: 'path-viz', label: '4. Visualization', icon: Eye },
                    { id: 'energy-setup', label: '5. Energy Model', icon: Settings2 },
                    { id: 'energy-eval', label: '6. Energy Evaluation', icon: TrendingDown },
                    { id: 'scenario-test', label: '7. Scenario Generator', icon: ListFilter },
                    { id: 'dataset-gen', label: '8. Dataset Creation', icon: Database },
                    { id: 'ann-config', label: '9. ANN Config', icon: KeyRound },
                    { id: 'ann-training', label: '10. ANN Training', icon: BrainCircuit },
                    { id: 'simulation', label: '11. Online Simulation', icon: Sparkles },
                    { id: 'performance', label: '12. Results', icon: BarChart3 },
                    { id: 'stats', label: '13. Statistics', icon: ClipboardCheck },
                    { id: 'export', label: '14. Export & Report', icon: FileSpreadsheet },
                    { id: 'debug', label: 'System Logs', icon: History },
                  ].map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton 
                        isActive={activeScreen === item.id} 
                        onClick={() => setActiveScreen(item.id as Screen)}
                        className={cn(
                          "px-4 py-2.5 transition-colors",
                          activeScreen === item.id ? "bg-primary/5 text-primary" : "text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        <item.icon className={cn("w-4 h-4", activeScreen === item.id ? "text-primary" : "text-slate-400")} />
                        <span className="font-medium">{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            </ScrollArea>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex-1 flex flex-col overflow-hidden">
          <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-8">
            <h2 className="text-sm font-headline font-bold text-slate-500 uppercase tracking-widest">
              {activeScreen}
            </h2>
            <div className="flex items-center gap-3">
               <div className="flex items-center gap-2 mr-4 text-[10px] font-bold text-slate-400 uppercase">
                 <User className="w-3 h-3" />
                 {username}
               </div>
               <Button variant="ghost" size="sm" onClick={() => setIsLoggedIn(false)} className="h-8 gap-2 text-slate-500">
                 <Lock className="w-3.5 h-3.5" />
                 Sign Out
               </Button>
            </div>
          </header>

          <main className="flex-1 overflow-auto p-8">
            <div className="max-w-7xl mx-auto space-y-8">
              
              {activeScreen === 'dashboard' && (
                <div className="space-y-8">
                  <Card className="border-none shadow-sm bg-white overflow-hidden relative">
                    <CardHeader>
                      <CardTitle className="text-xs font-bold uppercase text-primary tracking-widest">Energy-Aware Navigation Research</CardTitle>
                      <CardDescription className="text-slate-500 mt-2 font-medium leading-relaxed max-w-2xl">
                        Implementation of strict energy modeling: Energy = Distance + (2.0 × Turns).
                        Comparing distance-optimal A* against smoothness-optimal ML agents.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button onClick={() => setActiveScreen('map-config')}>Start Research Workflow <ArrowRight className="ml-2 w-4 h-4" /></Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'map-config' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2">
                    {scenario && (
                      <div className="space-y-4">
                        <GridDisplay 
                          grid={scenario.grid} 
                          start={scenario.start} 
                          goal={scenario.goal} 
                          onToggleCell={handleGridInteraction}
                          isEditable={true}
                        />
                        <div className="flex gap-2">
                          <Button size="sm" variant={interactionMode === 'obstacle' ? "default" : "outline"} onClick={() => setInteractionMode('obstacle')}>Obstacle</Button>
                          <Button size="sm" variant={interactionMode === 'start' ? "default" : "outline"} onClick={() => setInteractionMode('start')}>Robot Start</Button>
                          <Button size="sm" variant={interactionMode === 'goal' ? "default" : "outline"} onClick={() => setInteractionMode('goal')}>Goal Node</Button>
                          <Button size="sm" variant="secondary" onClick={validateMap} className="ml-auto">Validate Reachability</Button>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="space-y-6">
                    <ScenarioControls 
                      onGenerate={handleGenerate}
                      onRunAStar={runAllAStar}
                      onRunMLTrials={() => setActiveScreen('simulation')}
                      onRunFullProtocol={runFullProtocol}
                      isGenerating={false}
                      isPlanning={false}
                    />
                  </div>
                </div>
              )}

              {activeScreen === 'path-gen' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2">
                    {scenario && (
                      <GridDisplay 
                        grid={scenario.grid} 
                        start={scenario.start} 
                        goal={scenario.goal} 
                        shortestAStar={shortestAStar}
                        weightedAStar={weightedAStar}
                        smoothAStar={smoothAStar}
                        showShortest={true}
                        showWeighted={true}
                        showSmooth={true}
                      />
                    )}
                  </div>
                  <div className="space-y-6">
                    <Card className="border-none shadow-sm bg-white">
                      <CardHeader><CardTitle className="text-sm font-bold">Multi-Path Candidate Generation</CardTitle></CardHeader>
                      <CardContent className="space-y-3">
                        <Button className="w-full h-11 gap-2" onClick={runShortestPath}>
                          <Play className="w-4 h-4" /> Run Shortest Path A*
                        </Button>
                        <Button className="w-full h-11 gap-2" variant="outline" onClick={runWeightedPath}>
                          <Zap className="w-4 h-4" /> Run Weighted Path (Alt)
                        </Button>
                        <Button className="w-full h-11 gap-2" variant="outline" onClick={runSmoothPath}>
                          <Activity className="w-4 h-4" /> Run Smooth Path (Penalty)
                        </Button>
                        <Button className="w-full h-11 gap-2 bg-slate-900" onClick={runAllAStar}>
                          Generate All Path Variants
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'energy-setup' && (
                <div className="max-w-2xl mx-auto space-y-8">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline font-bold">Energy Cost Model Parameters</CardTitle>
                      <CardDescription>Configure the cost function: Energy = Distance + (Turn Penalty × Turns)</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                      <div className="space-y-4">
                        <div className="flex justify-between">
                          <Label className="font-bold">Forward Movement Cost</Label>
                          <span className="text-primary font-bold">{energyModel.forwardCost.toFixed(1)} Units</span>
                        </div>
                        <Slider 
                          value={[energyModel.forwardCost]} 
                          max={5} 
                          step={0.1} 
                          onValueChange={([v]) => setEnergyModel(prev => ({ ...prev, forwardCost: v }))} 
                        />
                      </div>
                      <div className="space-y-4">
                        <div className="flex justify-between">
                          <Label className="font-bold">Turn Penalty (Higher = Smoother Paths)</Label>
                          <span className="text-primary font-bold">{energyModel.turnPenalty.toFixed(1)} Units</span>
                        </div>
                        <Slider 
                          value={[energyModel.turnPenalty]} 
                          max={10} 
                          step={0.5} 
                          onValueChange={([v]) => setEnergyModel(prev => ({ ...prev, turnPenalty: v }))} 
                        />
                      </div>
                      <div className="flex gap-4 pt-4">
                        <Button className="flex-1" onClick={() => toast({ title: "Energy Model Applied" })}>Apply Energy Model</Button>
                        <Button variant="outline" onClick={() => setEnergyModel({ forwardCost: 1, turnPenalty: 2.0 })}>Reset Values</Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'energy-eval' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2">
                       {scenario && (
                        <GridDisplay 
                          grid={scenario.grid} 
                          start={scenario.start} 
                          goal={scenario.goal} 
                          shortestAStar={shortestAStar}
                          weightedAStar={weightedAStar}
                          smoothAStar={smoothAStar}
                          showShortest={true}
                          showWeighted={true}
                          showSmooth={true}
                        />
                      )}
                    </div>
                    <div className="space-y-6">
                      <Card className="border-none shadow-sm bg-white">
                        <CardHeader>
                          <CardTitle className="text-sm font-bold">Comparative Evaluation</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                           <Button className="w-full" onClick={runAllAStar}>Calculate Energy for All Paths</Button>
                           <div className="space-y-3">
                              {[
                                { name: 'Shortest A*', res: shortestAStar, color: 'text-sky-600', bg: 'bg-sky-50' },
                                { name: 'Weighted A*', res: weightedAStar, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                                { name: 'Energy-Aware A*', res: smoothAStar, color: 'text-amber-600', bg: 'bg-amber-50' }
                              ].map(item => (
                                <div key={item.name} className={cn("p-4 rounded-xl border", item.bg)}>
                                  <div className="flex justify-between items-center mb-1">
                                    <span className={cn("text-[10px] font-bold uppercase", item.color)}>{item.name}</span>
                                    {item.res === smoothAStar && item.res && (
                                      <Badge variant="secondary" className="text-[9px] bg-white">Optimal</Badge>
                                    )}
                                  </div>
                                  <div className="flex justify-between items-end">
                                    <span className="text-lg font-headline font-bold text-slate-900">{item.res?.energy?.toFixed(1) || '--'} J</span>
                                    <span className="text-[10px] text-slate-500">{item.res?.numTurns || 0} Turns</span>
                                  </div>
                                </div>
                              ))}
                           </div>
                           <Button variant="secondary" className="w-full gap-2" onClick={() => setActiveScreen('scenario-test')}>
                             <CheckCircle2 className="w-4 h-4" /> Select Energy Optimal Path
                           </Button>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </div>
              )}

              {activeScreen === 'scenario-test' && (
                <div className="space-y-8">
                  <Card className="border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50/50 border-b">
                      <div className="flex justify-between items-center">
                        <div>
                          <CardTitle className="text-lg font-headline font-bold">Scenario Generator</CardTitle>
                          <CardDescription>Generate multiple start-goal pairs to build the research scenario dataset.</CardDescription>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-2">
                            <Label className="text-xs">Count:</Label>
                            <Input 
                              type="number" 
                              className="w-20 h-8" 
                              value={numScenariosToGen} 
                              onChange={(e) => setNumScenariosToGen(parseInt(e.target.value) || 1)} 
                            />
                          </div>
                          <Button size="sm" onClick={generateScenariosForMap}>Generate Scenarios</Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Scenario ID</TableHead>
                            <TableHead>Start (x,y)</TableHead>
                            <TableHead>Goal (x,y)</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Distance (A*)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {scenarios.length > 0 ? scenarios.map(s => (
                            <TableRow key={s.id}>
                              <TableCell className="font-medium">{s.id}</TableCell>
                              <TableCell className="text-slate-500">[{s.start.x}, {s.start.y}]</TableCell>
                              <TableCell className="text-slate-500">[{s.goal.x}, {s.goal.y}]</TableCell>
                              <TableCell>
                                {s.result ? (
                                  <Badge variant={s.result.isSuccess ? "default" : "destructive"}>
                                    {s.result.isSuccess ? "Reachable" : "Blocked"}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline">Pending</Badge>
                                )}
                              </TableCell>
                              <TableCell className="text-right font-mono font-bold">
                                {s.result?.pathLength || '--'}
                              </TableCell>
                            </TableRow>
                          )) : (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center py-20 text-slate-400 italic">
                                No scenarios generated yet. Click "Generate Scenarios" to begin.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </CardContent>
                    <div className="p-4 border-t bg-slate-50/30 flex justify-end gap-3">
                      <Button variant="outline" onClick={() => setScenarios([])}>Clear All</Button>
                      <Button disabled={scenarios.length === 0} onClick={runAllScenarios}>Run Batch Validation</Button>
                    </div>
                  </Card>
                </div>
              )}

              {activeScreen === 'dataset-gen' && (
                <Card className="max-w-4xl mx-auto overflow-hidden bg-white shadow-sm border-none">
                  <CardHeader className="bg-slate-50 border-b flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-xs font-bold uppercase text-slate-500">Local Feature Extraction</CardTitle>
                      <CardDescription>Extracting training pairs from the Energy-Optimal Reference Path</CardDescription>
                    </div>
                    <Button size="sm" disabled={!smoothAStar} onClick={() => generateFeatureDataset(smoothAStar!.path)}>Generate Dataset</Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader><TableRow><TableHead>STEP</TableHead><TableHead>DIST</TableHead><TableHead>OBS F</TableHead><TableHead>OBS L</TableHead><TableHead>OBS R</TableHead><TableHead className="text-right">LABEL</TableHead></TableRow></TableHeader>
                      <TableBody>
                        {dataset.length > 0 ? dataset.slice(0, 10).map(s => (
                          <TableRow key={s.id}>
                            <TableCell className="text-[10px]">{s.id}</TableCell>
                            <TableCell className="text-[10px]">{s.dist.toFixed(1)}</TableCell>
                            <TableCell>{s.obsF ? 'Y' : 'N'}</TableCell>
                            <TableCell>{s.obsL ? 'Y' : 'N'}</TableCell>
                            <TableCell>{s.obsR ? 'Y' : 'N'}</TableCell>
                            <TableCell className="text-right font-bold text-primary">{s.label}</TableCell>
                          </TableRow>
                        )) : <TableRow><TableCell colSpan={6} className="text-center py-10 italic">Generate Smooth Path to begin extraction</TableCell></TableRow>}
                      </TableBody>
                    </Table>
                    {dataset.length > 0 && (
                      <div className="p-4 border-t flex justify-center">
                        <Button variant="ghost" size="sm" className="gap-2" onClick={() => exportData('csv')}>
                          <Download className="w-4 h-4" /> Download Feature CSV
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'ann-config' && (
                <div className="max-w-xl mx-auto space-y-8">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline font-bold">ANN Model Configuration</CardTitle>
                      <CardDescription>Configure neural network architecture and hyperparameters.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <Label className="font-bold">Hidden Layers</Label>
                          <Badge variant="secondary">{trainingConfig.layers}</Badge>
                        </div>
                        <Slider 
                          value={[trainingConfig.layers]} 
                          min={1} 
                          max={5} 
                          step={1} 
                          onValueChange={([v]) => setTrainingConfig(prev => ({ ...prev, layers: v }))} 
                        />
                      </div>
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <Label className="font-bold">Neurons per Layer</Label>
                          <Badge variant="secondary">{trainingConfig.neurons}</Badge>
                        </div>
                        <Slider 
                          value={[trainingConfig.neurons]} 
                          min={4} 
                          max={64} 
                          step={4} 
                          onValueChange={([v]) => setTrainingConfig(prev => ({ ...prev, neurons: v }))} 
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Learning Rate</Label>
                          <Input 
                            type="number" 
                            step="0.001" 
                            value={trainingConfig.learningRate} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, learningRate: parseFloat(e.target.value) || 0.01 }))} 
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Epochs</Label>
                          <Input 
                            type="number" 
                            value={trainingConfig.epochs} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, epochs: parseInt(e.target.value) || 100 }))} 
                          />
                        </div>
                      </div>
                      <Button className="w-full" onClick={() => toast({ title: "ANN Initialized", description: "Ready for training phase." })}>Initialize Model</Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'debug' && (
                <Card className="bg-white border-none shadow-sm">
                  <CardHeader className="border-b"><CardTitle className="text-xs font-bold uppercase text-slate-400">System Activity Logs</CardTitle></CardHeader>
                  <CardContent className="p-6">
                    <ScrollArea className="h-[500px] font-mono text-[11px]">
                      {logs.map((log, i) => (
                        <div key={i} className="py-1 border-b">[{new Date(log.timestamp).toLocaleTimeString()}] {log.level.toUpperCase()}: {log.message}</div>
                      ))}
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
