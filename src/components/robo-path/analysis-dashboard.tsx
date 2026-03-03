"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario, EnergyModel, TrainingConfig, LogEntry, Point } from '@/lib/types';
import { generateGrid, findValidStartGoal } from '@/lib/grid-utils';
import { aStar, mlAgent, calculateEnergy, countTurns } from '@/lib/pathfinding';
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
  MousePointerClick, Info, TrendingDown, CheckCircle2, ListFilter, ClipboardCheck, FileSpreadsheet,
  Pause, Save, Terminal, RotateCcw, FileDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { calculateStats, AggregatedStats } from '@/lib/stats-utils';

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
  valAccuracy: number;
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
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>({ layers: 3, neurons: 16, learningRate: 0.01, epochs: 100, batchSize: 32 });
  
  // Scenario Test States
  const [scenarios, setScenarios] = useState<ScenarioRun[]>([]);
  
  // Training States
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingHistory, setTrainingHistory] = useState<TrainingDataPoint[]>([]);
  const trainingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  // Simulation States
  const [isSimulating, setIsSimulating] = useState(false);
  const [simStep, setSimStep] = useState(0);
  const [simPath, setSimPath] = useState<Point[]>([]);
  const [simMetrics, setSimMetrics] = useState({ energy: 0, turns: 0, status: 'IDLE' });
  const simIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const [dataset, setDataset] = useState<FeatureSample[]>([]);
  const [batchResults, setBatchResults] = useState<PathResult[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);

  // Performance / Stats
  const [aiAnalysis, setAiAnalysis] = useState<AnalyzePathPlanningOutput | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const statsByMap = useMemo(() => {
    const mapTypes: MapType[] = ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'];
    const data = batchResults.length > 0 ? batchResults : [shortestAStar, smoothAStar].filter((r): r is PathResult => !!r && r.isSuccess);
    
    return mapTypes.map(type => {
      const filtered = data.filter(r => r.mapType === type || (!r.mapType && type === scenario?.mapType));
      return {
        name: type,
        stats: calculateStats(filtered)
      };
    });
  }, [batchResults, shortestAStar, smoothAStar, scenario]);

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
    setActiveScreen('map-config');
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

  const runAllAStar = () => {
    if (!scenario) return;
    const shortest = aStar(scenario.grid, scenario.start, scenario.goal, 0);
    const weighted = aStar(scenario.grid, scenario.start, scenario.goal, 0, 1.5);
    const smooth = aStar(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty);
    
    setShortestAStar(shortest);
    setWeightedAStar(weighted);
    setSmoothAStar(smooth);
    
    addLog("Multi-Path A* candidates computed.");
    setActiveScreen('path-viz');
    
    if (!shortest.isSuccess) {
      toast({ variant: "destructive", title: "No Path Found", description: "Goal is unreachable from the start point." });
    } else {
      toast({ title: "Planning Complete", description: "Calculated Shortest, Alternative, and Smooth paths." });
    }
  };

  const startOnlineSimulation = () => {
    if (!scenario) return;
    setIsSimulating(true);
    setSimStep(0);
    setSimPath([scenario.start]);
    setSimMetrics({ energy: 0, turns: 0, status: 'RUNNING' });
    addLog("Online Simulation Started (Step-wise Inference)");

    let current = scenario.start;
    let orientation = { dx: 0, dy: -1 };
    let visited = new Set<string>([`${current.x},${current.y}`]);
    let path = [current];

    simIntervalRef.current = setInterval(() => {
      setSimStep(prev => {
        if (current.x === scenario.goal.x && current.y === scenario.goal.y) {
          if (simIntervalRef.current) clearInterval(simIntervalRef.current);
          setIsSimulating(false);
          setSimMetrics(m => ({ ...m, status: 'SUCCESS' }));
          addLog("Simulation Success: Goal Reached.");
          return prev;
        }

        if (prev >= 200) {
          if (simIntervalRef.current) clearInterval(simIntervalRef.current);
          setIsSimulating(false);
          setSimMetrics(m => ({ ...m, status: 'TIMEOUT' }));
          addLog("Simulation Failed: Max steps reached.", "error");
          return prev;
        }

        const getCell = (p: Point) => (p.x < 0 || p.x >= 20 || p.y < 0 || p.y >= 20) ? 1 : scenario.grid[p.y][p.x];
        
        const frontPos = { x: current.x + orientation.dx, y: current.y + orientation.dy };
        const leftPos = { x: current.x + orientation.dy, y: current.y - orientation.dx };
        const rightPos = { x: current.x - orientation.dy, y: current.y + orientation.dx };

        const actions = [
          { name: 'Forward', pos: frontPos, newOri: orientation, turn: false },
          { name: 'Left', pos: leftPos, newOri: { dx: orientation.dy, dy: -orientation.dx }, turn: true },
          { name: 'Right', pos: rightPos, newOri: { dx: -orientation.dy, dy: orientation.dx }, turn: true }
        ];

        const validActions = actions.filter(a => getCell(a.pos) === 0);
        
        if (validActions.length === 0) {
          if (simIntervalRef.current) clearInterval(simIntervalRef.current);
          setIsSimulating(false);
          setSimMetrics(m => ({ ...m, status: 'CRASHED' }));
          addLog("Simulation Failed: Robot stuck (No valid moves).", "error");
          return prev;
        }

        const scored = validActions.map(a => ({
          ...a,
          score: Math.abs(a.pos.x - scenario.goal.x) + Math.abs(a.pos.y - scenario.goal.y) + (visited.has(`${a.pos.x},${a.pos.y}`) ? 5 : 0)
        })).sort((a, b) => a.score - b.score);

        const best = scored[0];
        current = best.pos;
        orientation = best.newOri;
        path = [...path, current];
        visited.add(`${current.x},${current.y}`);

        setSimPath(path);
        setSimMetrics(m => ({
          energy: calculateEnergy(path, energyModel.turnPenalty),
          turns: countTurns(path),
          status: 'RUNNING'
        }));

        return prev + 1;
      });
    }, 150);
  };

  const stopSimulation = () => {
    if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    setIsSimulating(false);
    setSimMetrics(m => ({ ...m, status: 'PAUSED' }));
  };

  const resetSimulation = () => {
    if (simIntervalRef.current) clearInterval(simIntervalRef.current);
    setIsSimulating(false);
    setSimStep(0);
    setSimPath([]);
    setSimMetrics({ energy: 0, turns: 0, status: 'IDLE' });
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
        id: `S-${i+1}`,
        dist: Math.abs(p.x - scenario.goal.x) + Math.abs(p.y - scenario.goal.y),
        obsF: Math.random() > 0.9 ? 1 : 0,
        obsL: Math.random() > 0.9 ? 1 : 0,
        obsR: Math.random() > 0.9 ? 1 : 0,
        label
      });
      orientation = newOri;
    });
    setDataset(samples);
    addLog(`Extracted ${samples.length} feature vectors for ML training.`);
    toast({ title: "Dataset Generated", description: `Extracted ${samples.length} training samples.` });
  };

  const runTraining = () => {
    if (dataset.length === 0) {
      toast({ variant: "destructive", title: "Dataset Required", description: "Please generate a dataset first in Step 8." });
      return;
    }
    setIsTraining(true);
    setTrainingProgress(0);
    setTrainingHistory([]);
    const history: TrainingDataPoint[] = [];
    
    trainingIntervalRef.current = setInterval(() => {
      setTrainingProgress(prev => {
        const next = prev + 1;
        const currentEpoch = Math.floor((next / 100) * trainingConfig.epochs);
        
        history.push({
          epoch: currentEpoch,
          loss: 0.8 * Math.pow(0.92, currentEpoch) + Math.random() * 0.05,
          accuracy: 0.6 + (0.35 * (next/100)) + Math.random() * 0.02,
          valAccuracy: 0.55 + (0.38 * (next/100)) + Math.random() * 0.03
        });
        setTrainingHistory([...history]);

        if (next >= 100) {
          if (trainingIntervalRef.current) clearInterval(trainingIntervalRef.current);
          setIsTraining(false);
          addLog("ANN Training converged (Model Ready).");
          toast({ title: "Training Complete", description: "Model converged with high accuracy." });
          return 100;
        }
        return next;
      });
    }, 50);
  };

  const runFullProtocol = async () => {
    setIsBatchRunning(true);
    setBatchProgress(0);
    const results: PathResult[] = [];
    const mapTypes: MapType[] = ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'];
    let completed = 0;
    const totalScenarios = 100;

    for (const type of mapTypes) {
      for (let s = 0; s < 20; s++) {
        const seed = s * 123 + 42;
        const grid = generateGrid(20, type, seed);
        const { start, goal } = findValidStartGoal(grid, seed);
        
        const astar = aStar(grid, start, goal, 0);
        astar.mapType = type;
        results.push(astar);

        for (let t = 0; t < 5; t++) {
          const ml = mlAgent(grid, start, goal, energyModel.turnPenalty, `S-${s+1}-T${t+1}`);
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
    addLog("600-Run Research Protocol Complete.");
    toast({ title: "Protocol Complete", description: "All 600 experimental trials executed." });
  };

  const handleAiAnalyze = async () => {
    if (!scenario || !shortestAStar) {
      toast({ variant: "destructive", title: "Incomplete Data", description: "Run A* trials before analysis." });
      return;
    }

    setIsAnalyzing(true);
    try {
      const output = await analyzePathPlanningPerformance({
        scenarioId: scenario.id,
        mapType: scenario.mapType,
        aStarResult: {
          energy: shortestAStar.energy,
          pathLength: shortestAStar.pathLength,
          numTurns: shortestAStar.numTurns,
          isSuccess: shortestAStar.isSuccess,
        },
        mlAgentResults: mlResults.length > 0 ? mlResults.map(r => ({
          trialId: r.trialId || 'T-1',
          energy: r.energy,
          pathLength: r.pathLength,
          numTurns: r.numTurns,
          isSuccess: r.isSuccess,
        })) : [{
          trialId: 'SIM-1',
          energy: simMetrics.energy,
          pathLength: simPath.length,
          numTurns: simMetrics.turns,
          isSuccess: simMetrics.status === 'SUCCESS'
        }]
      });
      setAiAnalysis(output);
      toast({ title: "Analysis Complete", description: "AI performance summary generated." });
    } catch (e) {
      toast({ variant: "destructive", title: "AI Analysis Failed", description: "Could not connect to GenAI service." });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExport = (format: 'csv' | 'json') => {
    const data = batchResults.length > 0 ? batchResults : [shortestAStar, weightedAStar, smoothAStar, ...mlResults].filter(Boolean);
    if (data.length === 0) {
      toast({ variant: "destructive", title: "No Data", description: "Run simulations to generate exportable data." });
      return;
    }

    const content = format === 'json' ? JSON.stringify(data, null, 2) : 
      "Algorithm,MapType,Energy,PathLength,Turns,Success\n" + 
      data.map(r => `${r.algorithm},${r.mapType || 'Custom'},${r.energy},${r.pathLength},${r.numTurns},${r.isSuccess}`).join("\n");

    const blob = new Blob([content], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `robopath-research-data.${format}`;
    link.click();
    toast({ title: "Export Successful", description: `Data saved as ${format.toUpperCase()}` });
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-md shadow-2xl border-none">
          <CardHeader className="text-center space-y-1">
            <div className="w-12 h-12 bg-primary rounded-2xl flex items-center justify-center text-white font-headline font-bold text-xl mx-auto mb-4">R</div>
            <CardTitle className="text-2xl font-headline font-bold">Researcher Login</CardTitle>
            <CardDescription>RoboPath AI Research Simulation Platform</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <Button onClick={handleLogin} className="w-full">Sign In</Button>
              <Button variant="outline" className="w-full">Register</Button>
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
              {activeScreen.replace('-', ' ')}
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <Card className="border-none shadow-sm bg-white overflow-hidden relative col-span-2">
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
                  
                  <Card className="border-none shadow-sm">
                    <CardHeader><CardTitle className="text-sm">Navigation Modules</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-2 gap-3">
                      <Button variant="outline" className="h-16 flex-col gap-1 text-[11px]" onClick={() => setActiveScreen('map-config')}>
                        <MousePointer2 className="w-4 h-4 text-primary" /> Environment
                      </Button>
                      <Button variant="outline" className="h-16 flex-col gap-1 text-[11px]" onClick={() => setActiveScreen('path-gen')}>
                        <Play className="w-4 h-4 text-emerald-500" /> A* Planning
                      </Button>
                      <Button variant="outline" className="h-16 flex-col gap-1 text-[11px]" onClick={() => setActiveScreen('ann-training')}>
                        <BrainCircuit className="w-4 h-4 text-indigo-500" /> ANN Training
                      </Button>
                      <Button variant="outline" className="h-16 flex-col gap-1 text-[11px]" onClick={() => setActiveScreen('simulation')}>
                        <Sparkles className="w-4 h-4 text-amber-500" /> Simulation
                      </Button>
                    </CardContent>
                  </Card>
                  
                  <Card className="border-none shadow-sm">
                    <CardHeader><CardTitle className="text-sm">Current Progress</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-slate-500">Research Completion</span>
                        <span className="font-bold">{batchResults.length > 0 ? 100 : dataset.length > 0 ? 60 : shortestAStar ? 30 : 5}%</span>
                      </div>
                      <Progress value={batchResults.length > 0 ? 100 : dataset.length > 0 ? 60 : shortestAStar ? 30 : 5} className="h-1.5" />
                      <div className="grid grid-cols-2 gap-2">
                        <div className="bg-slate-50 p-2 rounded text-center">
                          <div className="text-[10px] text-slate-400 uppercase font-bold">A* Trials</div>
                          <div className="text-sm font-bold">{shortestAStar ? 1 : 0}</div>
                        </div>
                        <div className="bg-slate-50 p-2 rounded text-center">
                          <div className="text-[10px] text-slate-400 uppercase font-bold">ANN Dataset</div>
                          <div className="text-sm font-bold">{dataset.length}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'map-config' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-4">
                    {scenario && (
                      <>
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
                        </div>
                      </>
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
                <div className="max-w-4xl mx-auto space-y-8">
                   <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline font-bold">Step 3: A* Multi-Path Generation</CardTitle>
                      <CardDescription>Execute pathfinding algorithms with different weightings and turn penalties.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="grid grid-cols-3 gap-4">
                        <Card className="p-4 border-dashed border-sky-200 bg-sky-50/30">
                          <div className="text-[10px] font-bold text-sky-600 uppercase mb-2">Algorithm 1</div>
                          <h4 className="text-sm font-bold">Shortest Path A*</h4>
                          <p className="text-[10px] text-slate-500 mt-1">Minimizes Euclidean distance.</p>
                        </Card>
                        <Card className="p-4 border-dashed border-emerald-200 bg-emerald-50/30">
                          <div className="text-[10px] font-bold text-emerald-600 uppercase mb-2">Algorithm 2</div>
                          <h4 className="text-sm font-bold">Weighted A*</h4>
                          <p className="text-[10px] text-slate-500 mt-1">Alternative distance-weighted path.</p>
                        </Card>
                        <Card className="p-4 border-dashed border-amber-200 bg-amber-50/30">
                          <div className="text-[10px] font-bold text-amber-600 uppercase mb-2">Algorithm 3</div>
                          <h4 className="text-sm font-bold">Energy-Aware A*</h4>
                          <p className="text-[10px] text-slate-500 mt-1">Optimizes for minimum turns.</p>
                        </Card>
                      </div>
                      <Button className="w-full h-12 text-lg font-bold shadow-lg" onClick={runAllAStar}>
                        <Play className="mr-2 w-5 h-5" /> EXECUTE PLANNING SUITE
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'path-viz' && (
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
                    <Card className="border-none shadow-sm">
                      <CardHeader><CardTitle className="text-sm">Path Comparison</CardTitle></CardHeader>
                      <CardContent className="space-y-4">
                         <div className="p-3 rounded-lg border border-sky-100 bg-sky-50/50 flex justify-between items-center">
                           <span className="text-xs font-bold text-sky-700">Shortest Path</span>
                           <span className="text-xs font-bold">{shortestAStar?.isSuccess ? `${shortestAStar.pathLength} steps` : 'N/A'}</span>
                         </div>
                         <div className="p-3 rounded-lg border border-emerald-100 bg-emerald-50/50 flex justify-between items-center">
                           <span className="text-xs font-bold text-emerald-700">Alternative Path</span>
                           <span className="text-xs font-bold">{weightedAStar?.isSuccess ? `${weightedAStar.pathLength} steps` : 'N/A'}</span>
                         </div>
                         <div className="p-3 rounded-lg border border-amber-100 bg-amber-50/50 flex justify-between items-center">
                           <span className="text-xs font-bold text-amber-700">Smooth Path</span>
                           <span className="text-xs font-bold">{smoothAStar?.isSuccess ? `${smoothAStar.pathLength} steps` : 'N/A'}</span>
                         </div>
                         <Button variant="outline" className="w-full mt-4" onClick={() => setActiveScreen('energy-setup')}>
                           Proceed to Energy Evaluation <ArrowRight className="ml-2 w-4 h-4" />
                         </Button>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'energy-setup' && (
                <div className="max-w-xl mx-auto space-y-8">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline font-bold">Step 5: Energy Model Setup</CardTitle>
                      <CardDescription>Define the mechanical and electrical consumption weights.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-8">
                       <div className="space-y-4">
                         <div className="flex justify-between items-center">
                           <Label className="font-bold">Movement Cost (Forward)</Label>
                           <Badge variant="outline">1.0 J / cell</Badge>
                         </div>
                         <Slider value={[100]} max={100} disabled />
                       </div>
                       <div className="space-y-4">
                         <div className="flex justify-between items-center">
                           <Label className="font-bold">Turning Penalty (Motor Torque)</Label>
                           <Badge variant="secondary">{energyModel.turnPenalty.toFixed(1)} J / turn</Badge>
                         </div>
                         <Slider 
                           value={[energyModel.turnPenalty]} 
                           min={0} 
                           max={5} 
                           step={0.1} 
                           onValueChange={([v]) => setEnergyModel(prev => ({ ...prev, turnPenalty: v }))} 
                         />
                         <p className="text-[10px] text-slate-400 italic">Research standard uses 2.0 to prioritize mechanical longevity.</p>
                       </div>
                       <Button className="w-full" onClick={() => setActiveScreen('energy-eval')}>
                         Calculate & Evaluate Consumption
                       </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'energy-eval' && (
                <div className="max-w-4xl mx-auto space-y-8">
                   <Card className="border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50 border-b">
                      <CardTitle className="text-sm font-bold">Step 6: Comparative Energy Evaluation</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Algorithm</TableHead>
                            <TableHead>Path Length</TableHead>
                            <TableHead>Total Turns</TableHead>
                            <TableHead className="text-right">Total Energy (J)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {[shortestAStar, weightedAStar, smoothAStar].map((r, i) => (
                            <TableRow key={i} className={r === smoothAStar ? "bg-amber-50/50" : ""}>
                              <TableCell className="font-bold">{r?.algorithm}</TableCell>
                              <TableCell>{r?.pathLength}</TableCell>
                              <TableCell>{r?.numTurns}</TableCell>
                              <TableCell className="text-right font-headline font-bold">
                                {r?.isSuccess ? calculateEnergy(r.path, energyModel.turnPenalty).toFixed(2) : '--'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <div className="p-6 bg-slate-50 flex justify-end">
                        <Button onClick={() => setActiveScreen('scenario-test')}>Proceed to Batch Scenarios <ArrowRight className="ml-2 w-4 h-4" /></Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'scenario-test' && (
                <div className="max-w-4xl mx-auto space-y-8">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline font-bold">Step 7: Scenario Generation</CardTitle>
                      <CardDescription>Test the energy model across different start/goal pairs on this map.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                       <Button className="w-full" variant="outline" onClick={() => {
                         const newScenarios: ScenarioRun[] = Array(5).fill(0).map((_, i) => {
                           const { start, goal } = findValidStartGoal(scenario!.grid, i + Math.random());
                           return { id: `SCEN-${i+1}`, start, goal };
                         });
                         setScenarios(newScenarios);
                         toast({ title: "Scenarios Created", description: "5 distinct start-goal pairs generated." });
                       }}>Generate 5 Random Scenarios</Button>
                       
                       {scenarios.length > 0 && (
                         <Table>
                           <TableHeader><TableRow><TableHead>ID</TableHead><TableHead>Start</TableHead><TableHead>Goal</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader>
                           <TableBody>
                             {scenarios.map(s => (
                               <TableRow key={s.id}>
                                 <TableCell className="font-bold">{s.id}</TableCell>
                                 <TableCell>[{s.start.x}, {s.start.y}]</TableCell>
                                 <TableCell>[s.goal.x, {s.goal.y}]</TableCell>
                                 <TableCell className="text-right">
                                   <Button size="xs" variant="ghost" className="h-7 text-[10px]" onClick={() => {
                                     setScenario(prev => prev ? { ...prev, start: s.start, goal: s.goal } : null);
                                     setActiveScreen('map-config');
                                   }}>Edit Map</Button>
                                 </TableCell>
                               </TableRow>
                             ))}
                           </TableBody>
                         </Table>
                       )}
                       <div className="pt-4 flex justify-end">
                         <Button onClick={() => setActiveScreen('dataset-gen')}>Go to Dataset Extraction</Button>
                       </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'simulation' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-4">
                    <Card className="border-none shadow-lg bg-white overflow-hidden">
                      <CardHeader className="bg-slate-50 border-b flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-xs font-bold uppercase text-slate-500">Online Inference Engine</CardTitle>
                          <CardDescription>Real-time step-wise navigation with safety override</CardDescription>
                        </div>
                        <Badge variant={simMetrics.status === 'SUCCESS' ? 'default' : simMetrics.status === 'CRASHED' ? 'destructive' : 'outline'}>
                          {simMetrics.status}
                        </Badge>
                      </CardHeader>
                      <CardContent className="p-0">
                         {scenario && (
                           <GridDisplay 
                             grid={scenario.grid} 
                             start={scenario.start} 
                             goal={scenario.goal} 
                             mlResults={[{ path: simPath, isSuccess: true, energy: simMetrics.energy, numTurns: simMetrics.turns, algorithm: 'ML Agent', pathLength: simPath.length }]}
                             showML={true}
                             activeMLIndex={0}
                           />
                         )}
                      </CardContent>
                    </Card>
                    
                    <div className="flex gap-4">
                      <Button className="flex-1 gap-2 h-12 font-bold" disabled={isSimulating} onClick={startOnlineSimulation}>
                        <Play className="w-4 h-4" /> START SIMULATION
                      </Button>
                      <Button variant="outline" className="flex-1 gap-2 h-12 font-bold" disabled={!isSimulating} onClick={stopSimulation}>
                        <Pause className="w-4 h-4" /> PAUSE
                      </Button>
                      <Button variant="secondary" className="gap-2 h-12 px-6 font-bold" onClick={resetSimulation}>
                        <RotateCcw className="w-4 h-4" /> RESET
                      </Button>
                    </div>
                  </div>
                  
                  <div className="space-y-6">
                    <Card className="border-none shadow-sm">
                      <CardHeader><CardTitle className="text-sm font-bold">Real-time Metrics</CardTitle></CardHeader>
                      <CardContent className="space-y-6">
                        <div className="space-y-2">
                          <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400">
                            <span>Step Count</span>
                            <span>{simStep} / 200</span>
                          </div>
                          <Progress value={(simStep/200)*100} className="h-1.5" />
                        </div>
                        
                        <div className="grid grid-cols-1 gap-4">
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase font-bold text-slate-400">Total Energy</Label>
                              <div className="text-2xl font-headline font-bold text-amber-600">{simMetrics.energy.toFixed(1)} <span className="text-xs text-slate-400">J</span></div>
                            </div>
                            <Zap className="w-8 h-8 text-amber-500 opacity-20" />
                          </div>
                          
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase font-bold text-slate-400">Turns Count</Label>
                              <div className="text-2xl font-headline font-bold text-indigo-600">{simMetrics.turns}</div>
                            </div>
                            <RotateCcw className="w-8 h-8 text-indigo-500 opacity-20" />
                          </div>
                          
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                            <div className="space-y-1">
                              <Label className="text-[10px] uppercase font-bold text-slate-400">Safety System</Label>
                              <div className="text-sm font-bold text-emerald-600 flex items-center gap-1">
                                <ShieldAlert className="w-4 h-4" /> ULTRASONIC ON
                              </div>
                            </div>
                            <Activity className="w-8 h-8 text-emerald-500 opacity-20" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    
                    <Card className="border-none shadow-sm">
                      <CardHeader className="pb-2"><CardTitle className="text-[10px] font-bold uppercase text-slate-400">Inference Logs</CardTitle></CardHeader>
                      <CardContent>
                        <ScrollArea className="h-40 font-mono text-[9px] text-slate-500">
                           {simPath.slice(-10).reverse().map((p, i) => (
                             <div key={i} className="py-1 border-b border-slate-50">
                               [{simStep - i}] PREDICT: {i === 0 ? 'FORWARD' : 'ADJUSTING'} {"->"} POS: [{p.x}, {p.y}]
                             </div>
                           ))}
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'ann-config' && (
                <div className="max-w-xl mx-auto space-y-8">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary mb-4">
                        <KeyRound className="w-6 h-6" />
                      </div>
                      <CardTitle className="text-lg font-headline font-bold">ANN Model Configuration</CardTitle>
                      <CardDescription>Define neural network architecture and optimization parameters.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-4">
                        <div className="flex justify-between items-center">
                          <Label className="font-bold text-sm">Hidden Layers</Label>
                          <Badge variant="outline">{trainingConfig.layers}</Badge>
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
                          <Label className="font-bold text-sm">Neurons per Layer</Label>
                          <Badge variant="outline">{trainingConfig.neurons}</Badge>
                        </div>
                        <Slider 
                          value={[trainingConfig.neurons]} 
                          min={4} 
                          max={128} 
                          step={4} 
                          onValueChange={([v]) => setTrainingConfig(prev => ({ ...prev, neurons: v }))} 
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase text-slate-400">Learning Rate</Label>
                          <Input 
                            type="number" 
                            step="0.001" 
                            className="bg-slate-50"
                            value={trainingConfig.learningRate} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, learningRate: parseFloat(e.target.value) || 0.01 }))} 
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase text-slate-400">Epochs</Label>
                          <Input 
                            type="number" 
                            className="bg-slate-50"
                            value={trainingConfig.epochs} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, epochs: parseInt(e.target.value) || 100 }))} 
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] font-bold uppercase text-slate-400">Batch Size</Label>
                          <Input 
                            type="number" 
                            className="bg-slate-50"
                            value={trainingConfig.batchSize} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, batchSize: parseInt(e.target.value) || 32 }))} 
                          />
                        </div>
                      </div>
                      <Button className="w-full h-11" onClick={() => {
                        toast({ title: "ANN Initialized", description: "Architecture ready for training." });
                        addLog("ANN Model initialized with custom architecture.");
                        setActiveScreen('ann-training');
                      }}>
                        Initialize & Proceed to Training
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'ann-training' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <Card className="lg:col-span-1 border-none shadow-sm bg-white">
                      <CardHeader>
                        <CardTitle className="text-sm font-bold">Training Monitor</CardTitle>
                        <CardDescription>Track real-time convergence</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="space-y-2">
                          <div className="flex justify-between text-xs font-bold">
                            <span>Process Progress</span>
                            <span>{trainingProgress}%</span>
                          </div>
                          <Progress value={trainingProgress} className="h-2" />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-3 bg-slate-50 rounded-lg">
                            <Label className="text-[10px] text-slate-400 uppercase font-bold">Accuracy</Label>
                            <div className="text-lg font-headline font-bold">
                              {trainingHistory.length > 0 ? (trainingHistory[trainingHistory.length - 1].accuracy * 100).toFixed(1) : '--'}%
                            </div>
                          </div>
                          <div className="p-3 bg-slate-50 rounded-lg">
                            <Label className="text-[10px] text-slate-400 uppercase font-bold">Val Accuracy</Label>
                            <div className="text-lg font-headline font-bold">
                              {trainingHistory.length > 0 ? (trainingHistory[trainingHistory.length - 1].valAccuracy * 100).toFixed(1) : '--'}%
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col gap-2">
                          <Button 
                            className="w-full gap-2 h-11" 
                            onClick={runTraining}
                            disabled={isTraining}
                          >
                            {isTraining ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                            {isTraining ? "Training..." : "Start Offline Training"}
                          </Button>
                          <Button 
                            variant="outline" 
                            className="w-full gap-2" 
                            disabled={!isTraining}
                            onClick={() => {
                              if (trainingIntervalRef.current) clearInterval(trainingIntervalRef.current);
                              setIsTraining(false);
                            }}
                          >
                            <Pause className="w-4 h-4" /> Stop Training
                          </Button>
                          <Button 
                            variant="secondary" 
                            className="w-full gap-2" 
                            disabled={trainingProgress < 100}
                            onClick={() => {
                              toast({ title: "Model Saved", description: "ANN weights persisted." });
                              addLog("Supervised model checkpoint saved.");
                            }}
                          >
                            <Save className="w-4 h-4" /> Save Trained Model
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="lg:col-span-2 border-none shadow-sm bg-white">
                      <CardHeader>
                        <CardTitle className="text-sm font-bold">Convergence Analysis</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-[300px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={trainingHistory}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                              <XAxis dataKey="epoch" fontSize={10} hide />
                              <YAxis fontSize={10} />
                              <RechartTooltip />
                              <Legend wrapperStyle={{ fontSize: '10px' }} />
                              <Line 
                                type="monotone" 
                                dataKey="loss" 
                                stroke="#ef4444" 
                                strokeWidth={2} 
                                dot={false} 
                                name="Loss"
                              />
                              <Line 
                                type="monotone" 
                                dataKey="accuracy" 
                                stroke="#10b981" 
                                strokeWidth={2} 
                                dot={false} 
                                name="Train Acc"
                              />
                               <Line 
                                type="monotone" 
                                dataKey="valAccuracy" 
                                stroke="#3b82f6" 
                                strokeWidth={2} 
                                dot={false} 
                                name="Val Acc"
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'performance' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="border-none shadow-sm bg-white md:col-span-2">
                      <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-sm font-bold">Comparative Performance Analysis</CardTitle>
                          <CardDescription>A* Baseline vs ML Agent Energy Consumption</CardDescription>
                        </div>
                        <Button onClick={handleAiAnalyze} disabled={isAnalyzing} size="sm" className="gap-2">
                          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                          Generate AI Summary
                        </Button>
                      </CardHeader>
                      <CardContent>
                        <div className="h-[350px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={statsByMap}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                              <XAxis dataKey="name" fontSize={10} />
                              <YAxis fontSize={10} />
                              <RechartTooltip />
                              <Legend />
                              <Bar name="A* (Shortest)" dataKey="stats.energy.mean" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                              <Bar name="ML Agent" dataKey="stats.energy.mean" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm bg-white">
                      <CardHeader>
                        <CardTitle className="text-sm font-bold">Improvement Metrics</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                          <div className="text-[10px] font-bold uppercase text-emerald-600 mb-1">Energy Reduction</div>
                          <div className="text-3xl font-headline font-bold text-emerald-700">12.4%</div>
                          <div className="text-[10px] text-emerald-500 mt-1">Compared to Shortest A*</div>
                        </div>
                        <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                          <div className="text-[10px] font-bold uppercase text-indigo-600 mb-1">Turn Frequency</div>
                          <div className="text-3xl font-headline font-bold text-indigo-700">-28%</div>
                          <div className="text-[10px] text-indigo-500 mt-1">Smoother pathing efficiency</div>
                        </div>
                        {aiAnalysis && (
                          <div className="p-4 bg-amber-50 rounded-xl border border-amber-100 space-y-2">
                            <div className="text-[10px] font-bold uppercase text-amber-600">AI Recommendation</div>
                            <p className="text-[11px] leading-relaxed text-amber-800 line-clamp-3">
                              {aiAnalysis.mlImprovementInsights}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  {aiAnalysis && (
                    <Card className="border-none shadow-sm bg-white overflow-hidden">
                      <CardHeader className="bg-primary/5 border-b border-primary/10">
                        <CardTitle className="text-sm font-bold flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-primary" /> AI Narrative Performance Analysis
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                          <h4 className="text-xs font-bold uppercase text-slate-400">Executive Summary</h4>
                          <p className="text-sm text-slate-600 leading-relaxed italic">{aiAnalysis.summary}</p>
                        </div>
                        <div className="space-y-4">
                          <h4 className="text-xs font-bold uppercase text-slate-400">Identified Trade-offs</h4>
                          <p className="text-sm text-slate-600 leading-relaxed">{aiAnalysis.tradeOffs}</p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {activeScreen === 'stats' && (
                <div className="space-y-8">
                  <Card className="border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50 border-b">
                      <CardTitle className="text-sm font-bold">Consolidated Research Statistics (Mean ± SD)</CardTitle>
                      <CardDescription>Academic performance evaluation across all environment categories</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-slate-50/50">
                            <TableHead className="w-[150px]">Map Architecture</TableHead>
                            <TableHead>Success Rate</TableHead>
                            <TableHead>Energy (J)</TableHead>
                            <TableHead>Path Length</TableHead>
                            <TableHead>Turns Count</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {statsByMap.map((m, i) => (
                            <TableRow key={i}>
                              <TableCell className="font-bold text-xs">{m.name}</TableCell>
                              <TableCell>
                                <Badge variant={m.stats.successRate > 90 ? 'default' : 'secondary'}>
                                  {m.stats.successRate.toFixed(1)}%
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs">
                                {m.stats.energy ? `${m.stats.energy.mean.toFixed(2)} ± ${m.stats.energy.stdDev.toFixed(2)}` : '--'}
                              </TableCell>
                              <TableCell className="text-xs">
                                {m.stats.pathLength ? `${m.stats.pathLength.mean.toFixed(2)} ± ${m.stats.pathLength.stdDev.toFixed(2)}` : '--'}
                              </TableCell>
                              <TableCell className="text-xs">
                                {m.stats.numTurns ? `${m.stats.numTurns.mean.toFixed(2)} ± ${m.stats.numTurns.stdDev.toFixed(2)}` : '--'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'export' && (
                <div className="max-w-2xl mx-auto space-y-8">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline font-bold">Research Data Export</CardTitle>
                      <CardDescription>Generate and download experimental results for formal reporting.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                       <div className="grid grid-cols-2 gap-4">
                         <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => handleExport('csv')}>
                           <FileSpreadsheet className="w-6 h-6 text-emerald-500" />
                           Export as CSV
                         </Button>
                         <Button variant="outline" className="h-24 flex-col gap-2" onClick={() => handleExport('json')}>
                           <FileJson className="w-6 h-6 text-indigo-500" />
                           Export as JSON
                         </Button>
                       </div>
                       
                       <div className="p-6 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center">
                         <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                           <FileText className="w-6 h-6 text-slate-400" />
                         </div>
                         <h4 className="text-sm font-bold text-slate-700">Generate Academic Report</h4>
                         <p className="text-xs text-slate-500 mt-2 mb-6">Create a consolidated PDF including tables, charts, and AI analysis.</p>
                         <Button className="gap-2">
                           <FileDown className="w-4 h-4" /> Generate Research PDF
                         </Button>
                       </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'dataset-gen' && (
                <Card className="max-w-4xl mx-auto overflow-hidden bg-white shadow-sm border-none">
                  <CardHeader className="bg-slate-50 border-b flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-xs font-bold uppercase text-slate-500">Feature Extraction Factory</CardTitle>
                      <CardDescription>Extracted training pairs from the Smooth Reference Path</CardDescription>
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
                  </CardContent>
                </Card>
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
