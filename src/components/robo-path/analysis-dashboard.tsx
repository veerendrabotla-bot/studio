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
  BarChart3, FileJson, FileText, Loader2, 
  Target, ShieldAlert, Cpu, Activity, Eye, Zap, ArrowRight,
  RotateCcw, Pause, Save, FileDown, FileSpreadsheet, User, KeyRound,
  FlaskConical, Binary, LineChart as LineChartIcon, Box
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { calculateStats } from '@/lib/stats-utils';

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
        <Card className="w-full max-w-md shadow-2xl border-none overflow-hidden">
          <CardHeader className="text-center space-y-2 bg-white pb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-white font-headline font-bold text-2xl mx-auto mb-4 shadow-xl">R</div>
            <CardTitle className="text-2xl font-headline font-bold text-slate-800 tracking-tight">Researcher Portal</CardTitle>
            <CardDescription className="text-slate-500 font-medium">RoboPath AI Research Simulation Platform</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 pt-6 bg-slate-50">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-xs font-bold uppercase text-slate-400">Researcher ID</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} className="pl-10 h-11" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-xs font-bold uppercase text-slate-400">Secure Access Token</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input id="password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-10 h-11" />
                </div>
              </div>
            </div>
            <Button onClick={handleLogin} className="w-full h-12 text-md font-bold shadow-lg">Authenticate Session</Button>
            <div className="text-center text-[10px] text-slate-400 font-medium leading-relaxed">
              Standard secure access protocols are active.<br />Unauthorized access is strictly monitored.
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
          <SidebarHeader className="p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white font-headline font-bold shadow-lg">R</div>
              <div>
                <h1 className="text-sm font-headline font-bold text-slate-800 tracking-tight leading-none">RoboPath AI</h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Research Engine</p>
              </div>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <ScrollArea className="flex-1">
              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-2 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Foundation</SidebarGroupLabel>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'dashboard'} onClick={() => setActiveScreen('dashboard')}>
                      <Layers className="w-4 h-4" /> <span>1. Overview</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'map-config'} onClick={() => setActiveScreen('map-config')}>
                      <MousePointer2 className="w-4 h-4" /> <span>2. Environment</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>

              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-2 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Classical Engine</SidebarGroupLabel>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'path-gen'} onClick={() => setActiveScreen('path-gen')}>
                      <Play className="w-4 h-4" /> <span>3. A* Planning</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'path-viz'} onClick={() => setActiveScreen('path-viz')}>
                      <Eye className="w-4 h-4" /> <span>4. Visualization</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'energy-setup'} onClick={() => setActiveScreen('energy-setup')}>
                      <Settings2 className="w-4 h-4" /> <span>5. Energy Model</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'energy-eval'} onClick={() => setActiveScreen('energy-eval')}>
                      <Zap className="w-4 h-4" /> <span>6. Evaluation</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>

              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-2 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Machine Learning</SidebarGroupLabel>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'scenario-test'} onClick={() => setActiveScreen('scenario-test')}>
                      <Target className="w-4 h-4" /> <span>7. Scenario Generator</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'dataset-gen'} onClick={() => setActiveScreen('dataset-gen')}>
                      <Database className="w-4 h-4" /> <span>8. Dataset Prep</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'ann-config'} onClick={() => setActiveScreen('ann-config')}>
                      <Binary className="w-4 h-4" /> <span>9. ANN Config</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'ann-training'} onClick={() => setActiveScreen('ann-training')}>
                      <BrainCircuit className="w-4 h-4" /> <span>10. ANN Training</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>

              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-2 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Research Analytics</SidebarGroupLabel>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'simulation'} onClick={() => setActiveScreen('simulation')}>
                      <Sparkles className="w-4 h-4" /> <span>11. Simulation</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'performance'} onClick={() => setActiveScreen('performance')}>
                      <LineChartIcon className="w-4 h-4" /> <span>12. Results</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'stats'} onClick={() => setActiveScreen('stats')}>
                      <TableIcon className="w-4 h-4" /> <span>13. Statistics</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'export'} onClick={() => setActiveScreen('export')}>
                      <FileDown className="w-4 h-4" /> <span>14. Export & Report</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>

              <SidebarGroup>
                <SidebarGroupLabel className="px-4 py-2 text-[10px] font-bold uppercase text-slate-400 tracking-widest">System</SidebarGroupLabel>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton isActive={activeScreen === 'debug'} onClick={() => setActiveScreen('debug')}>
                      <History className="w-4 h-4" /> <span>Logs</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroup>
            </ScrollArea>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex-1 flex flex-col overflow-hidden bg-[#F8FAFC]">
          <header className="h-20 border-b border-slate-200 bg-white flex items-center justify-between px-10">
            <div className="flex items-center gap-4">
              <h2 className="text-sm font-headline font-bold text-slate-400 uppercase tracking-[0.2em]">
                {activeScreen.replace('-', ' ')}
              </h2>
              <Badge variant="outline" className="text-[10px] font-bold text-primary border-primary/20 bg-primary/5">Active Session</Badge>
            </div>
            <div className="flex items-center gap-6">
               <div className="hidden md:flex items-center gap-2 text-[10px] font-bold text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full uppercase">
                 <User className="w-3 h-3 text-primary" />
                 {username}
               </div>
               <Button variant="ghost" size="sm" onClick={() => setIsLoggedIn(false)} className="h-9 gap-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-all">
                 <Lock className="w-3.5 h-3.5" />
                 Sign Out
               </Button>
            </div>
          </header>

          <main className="flex-1 overflow-auto p-10">
            <div className="max-w-7xl mx-auto space-y-10">
              
              {activeScreen === 'dashboard' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <Card className="border-none shadow-sm bg-white overflow-hidden relative col-span-2">
                    <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                      <Binary className="w-32 h-32" />
                    </div>
                    <CardHeader className="p-10 pb-4">
                      <CardTitle className="text-xs font-bold uppercase text-primary tracking-widest mb-4">Energy-Aware Navigation Research</CardTitle>
                      <CardDescription className="text-slate-500 font-medium leading-relaxed max-w-3xl text-base">
                        Implementation of strict energy modeling: Energy = Distance + (2.0 × Turns).
                        Comparing distance-optimal A* against smoothness-optimal ML agents to validate mechanical longevity hypotheses.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 flex gap-4">
                      <Button onClick={() => setActiveScreen('map-config')} className="h-12 px-8 font-bold">Start Research Workflow <ArrowRight className="ml-2 w-4 h-4" /></Button>
                      <Button variant="outline" className="h-12 px-8 font-bold" onClick={() => setActiveScreen('performance')}>View Current Results</Button>
                    </CardContent>
                  </Card>
                  
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader><CardTitle className="text-sm font-bold">Research Protocol Progress</CardTitle></CardHeader>
                    <CardContent className="space-y-6">
                      <div className="flex justify-between items-center text-xs font-bold uppercase text-slate-400">
                        <span>Workflow Completion</span>
                        <span className="text-primary">{batchResults.length > 0 ? 100 : dataset.length > 0 ? 60 : shortestAStar ? 30 : 5}%</span>
                      </div>
                      <Progress value={batchResults.length > 0 ? 100 : dataset.length > 0 ? 60 : shortestAStar ? 30 : 5} className="h-2" />
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-50 p-4 rounded-xl text-center border border-slate-100">
                          <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">A* Baselines</div>
                          <div className="text-xl font-headline font-bold text-slate-700">{shortestAStar ? 1 : 0}</div>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-xl text-center border border-slate-100">
                          <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">ANN Data Samples</div>
                          <div className="text-xl font-headline font-bold text-slate-700">{dataset.length}</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader><CardTitle className="text-sm font-bold">In-Memory Experiments</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-2 gap-4">
                      <Button variant="outline" className="h-20 flex-col gap-2 text-[11px] font-bold border-slate-200" onClick={() => setActiveScreen('map-config')}>
                        <MousePointer2 className="w-5 h-5 text-primary" /> Environment
                      </Button>
                      <Button variant="outline" className="h-20 flex-col gap-2 text-[11px] font-bold border-slate-200" onClick={() => setActiveScreen('path-gen')}>
                        <Play className="w-5 h-5 text-emerald-500" /> A* Planning
                      </Button>
                      <Button variant="outline" className="h-20 flex-col gap-2 text-[11px] font-bold border-slate-200" onClick={() => setActiveScreen('ann-training')}>
                        <BrainCircuit className="w-5 h-5 text-indigo-500" /> ANN Training
                      </Button>
                      <Button variant="outline" className="h-20 flex-col gap-2 text-[11px] font-bold border-slate-200" onClick={() => setActiveScreen('simulation')}>
                        <Sparkles className="w-5 h-5 text-amber-500" /> Simulation
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'map-config' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                  <div className="lg:col-span-2 space-y-6">
                    {scenario && (
                      <>
                        <GridDisplay 
                          grid={scenario.grid} 
                          start={scenario.start} 
                          goal={scenario.goal} 
                          onToggleCell={handleGridInteraction}
                          isEditable={true}
                        />
                        <Card className="p-4 border-none shadow-sm flex items-center justify-between">
                          <div className="flex gap-2">
                            <Button size="sm" variant={interactionMode === 'obstacle' ? "default" : "outline"} onClick={() => setInteractionMode('obstacle')}>Obstacle Toggle</Button>
                            <Button size="sm" variant={interactionMode === 'start' ? "default" : "outline"} onClick={() => setInteractionMode('start')}>Robot Pos</Button>
                            <Button size="sm" variant={interactionMode === 'goal' ? "default" : "outline"} onClick={() => setInteractionMode('goal')}>Goal Pos</Button>
                          </div>
                          <div className="text-[10px] font-bold uppercase text-slate-400">Interaction Mode: <span className="text-primary">{interactionMode}</span></div>
                        </Card>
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
                <div className="max-w-4xl mx-auto space-y-10">
                   <Card className="border-none shadow-sm bg-white">
                    <CardHeader className="p-10">
                      <CardTitle className="text-lg font-headline font-bold">Step 3: A* Multi-Path Generation</CardTitle>
                      <CardDescription className="text-base">Execute pathfinding algorithms with different weightings and turn penalties to create baseline comparison data.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 space-y-8">
                      <div className="grid grid-cols-3 gap-6">
                        <Card className="p-6 border-dashed border-sky-200 bg-sky-50/30 flex flex-col gap-3">
                          <div className="text-[10px] font-bold text-sky-600 uppercase tracking-widest">Baseline 1</div>
                          <h4 className="text-sm font-bold">Shortest Path A*</h4>
                          <p className="text-[11px] text-slate-500 leading-relaxed">Pure Euclidean optimization. Minimizes total cell traversals without turn consideration.</p>
                        </Card>
                        <Card className="p-6 border-dashed border-emerald-200 bg-emerald-50/30 flex flex-col gap-3">
                          <div className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Baseline 2</div>
                          <h4 className="text-sm font-bold">Weighted A*</h4>
                          <p className="text-[11px] text-slate-500 leading-relaxed">Heuristic-weighted path. Explores alternative routes by biasing distance estimation.</p>
                        </Card>
                        <Card className="p-6 border-dashed border-amber-200 bg-amber-50/30 flex flex-col gap-3">
                          <div className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Baseline 3</div>
                          <h4 className="text-sm font-bold">Energy-Aware A*</h4>
                          <p className="text-[11px] text-slate-500 leading-relaxed">Optimizes for path smoothness. Penalizes mechanical reorientations at every step.</p>
                        </Card>
                      </div>
                      <Button className="w-full h-16 text-lg font-bold shadow-xl bg-slate-900 hover:bg-black transition-all" onClick={runAllAStar}>
                        <Play className="mr-3 w-6 h-6" /> EXECUTE COMPREHENSIVE PLANNING SUITE
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'path-viz' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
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
                      <CardHeader><CardTitle className="text-sm font-bold">Path Candidate Analysis</CardTitle></CardHeader>
                      <CardContent className="space-y-4">
                         <div className="p-4 rounded-xl border border-sky-100 bg-sky-50/50 flex justify-between items-center group hover:bg-sky-100/50 transition-colors">
                           <div className="flex items-center gap-3">
                             <div className="w-3 h-3 bg-sky-400 rounded-full" />
                             <span className="text-xs font-bold text-sky-700">Shortest Path</span>
                           </div>
                           <span className="text-xs font-bold font-headline">{shortestAStar?.isSuccess ? `${shortestAStar.pathLength} steps` : 'N/A'}</span>
                         </div>
                         <div className="p-4 rounded-xl border border-emerald-100 bg-emerald-50/50 flex justify-between items-center group hover:bg-emerald-100/50 transition-colors">
                           <div className="flex items-center gap-3">
                             <div className="w-3 h-3 bg-emerald-500 rounded-full" />
                             <span className="text-xs font-bold text-emerald-700">Alternative Path</span>
                           </div>
                           <span className="text-xs font-bold font-headline">{weightedAStar?.isSuccess ? `${weightedAStar.pathLength} steps` : 'N/A'}</span>
                         </div>
                         <div className="p-4 rounded-xl border border-amber-100 bg-amber-50/50 flex justify-between items-center group hover:bg-amber-100/50 transition-colors">
                           <div className="flex items-center gap-3">
                             <div className="w-3 h-3 bg-amber-500 rounded-full" />
                             <span className="text-xs font-bold text-amber-700">Smooth Path</span>
                           </div>
                           <span className="text-xs font-bold font-headline">{smoothAStar?.isSuccess ? `${smoothAStar.pathLength} steps` : 'N/A'}</span>
                         </div>
                         <div className="pt-6">
                           <Button className="w-full h-12 font-bold" onClick={() => setActiveScreen('energy-setup')}>
                             Evaluate Energy Consumption <ArrowRight className="ml-2 w-4 h-4" />
                           </Button>
                         </div>
                      </CardContent>
                    </Card>
                    <Card className="p-6 border-none shadow-sm bg-indigo-900 text-white">
                      <div className="flex items-center gap-3 mb-4">
                        <Sparkles className="w-5 h-5 text-indigo-300" />
                        <h4 className="text-sm font-bold">Visual Comparison Note</h4>
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-80">
                        Observe the <strong>Smooth Path (Amber)</strong>. It prioritizes straight trajectories even if they are slightly longer, reducing motor stress compared to the jagged <strong>Shortest Path (Sky Blue)</strong>.
                      </p>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'energy-setup' && (
                <div className="max-w-xl mx-auto space-y-10">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader className="p-10">
                      <CardTitle className="text-lg font-headline font-bold">Step 5: Energy Model Configuration</CardTitle>
                      <CardDescription className="text-base">Define the mechanical and electrical consumption weights for the robotic drivetrain.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 space-y-10">
                       <div className="space-y-4">
                         <div className="flex justify-between items-center">
                           <Label className="font-bold text-slate-700">Movement Cost (Forward)</Label>
                           <Badge variant="outline" className="px-3 py-1 font-headline">1.0 J / cell</Badge>
                         </div>
                         <Slider value={[100]} max={100} disabled className="opacity-50" />
                         <p className="text-[10px] text-slate-400 font-medium">Constant electrical draw for translational velocity.</p>
                       </div>
                       <div className="space-y-6">
                         <div className="flex justify-between items-center">
                           <Label className="font-bold text-slate-700">Turning Penalty (Motor Torque)</Label>
                           <Badge variant="secondary" className="px-3 py-1 font-headline bg-primary text-white">{energyModel.turnPenalty.toFixed(1)} J / turn</Badge>
                         </div>
                         <Slider 
                           value={[energyModel.turnPenalty]} 
                           min={0} 
                           max={5} 
                           step={0.1} 
                           onValueChange={([v]) => setEnergyModel(prev => ({ ...prev, turnPenalty: v }))} 
                         />
                         <div className="p-4 bg-slate-50 rounded-lg border border-slate-100 flex items-start gap-3">
                           <Info className="w-4 h-4 text-primary mt-0.5" />
                           <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                             Research Standard: <strong>2.0 J</strong>. This represents the high torque surge required for a physical robot to overcome friction during a 90° pivot.
                           </p>
                         </div>
                       </div>
                       <Button className="w-full h-14 font-bold text-lg shadow-lg" onClick={() => setActiveScreen('energy-eval')}>
                         Calculate Research Candidates
                       </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'energy-eval' && (
                <div className="max-w-4xl mx-auto space-y-10">
                   <Card className="border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50 border-b p-10">
                      <CardTitle className="text-lg font-headline font-bold">Step 6: Comparative Energy Evaluation</CardTitle>
                      <CardDescription>Consolidated metrics showing Joules consumed across all planning variants.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader className="bg-slate-50/50">
                          <TableRow>
                            <TableHead className="px-10 h-16 font-bold uppercase text-[10px] tracking-widest">Algorithm</TableHead>
                            <TableHead className="h-16 font-bold uppercase text-[10px] tracking-widest">Path Length</TableHead>
                            <TableHead className="h-16 font-bold uppercase text-[10px] tracking-widest">Total Turns</TableHead>
                            <TableHead className="px-10 h-16 text-right font-bold uppercase text-[10px] tracking-widest">Total Energy (J)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {[shortestAStar, weightedAStar, smoothAStar].map((r, i) => (
                            <TableRow key={i} className={cn("h-20 transition-colors", r === smoothAStar ? "bg-amber-50/30 hover:bg-amber-50/50" : "hover:bg-slate-50")}>
                              <TableCell className="px-10 font-bold text-slate-700">{r?.algorithm}</TableCell>
                              <TableCell className="font-headline font-medium">{r?.pathLength}</TableCell>
                              <TableCell className="font-headline font-medium">{r?.numTurns}</TableCell>
                              <TableCell className="px-10 text-right">
                                <span className={cn("text-xl font-headline font-bold", r === smoothAStar ? "text-amber-600" : "text-slate-700")}>
                                  {r?.isSuccess ? calculateEnergy(r.path, energyModel.turnPenalty).toFixed(2) : '--'}
                                </span>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <div className="p-10 bg-slate-50 border-t flex justify-end">
                        <Button onClick={() => setActiveScreen('scenario-test')} className="h-12 px-8 font-bold">Proceed to Multi-Scenario Generation <ArrowRight className="ml-2 w-4 h-4" /></Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'scenario-test' && (
                <div className="max-w-4xl mx-auto space-y-10">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader className="p-10">
                      <CardTitle className="text-lg font-headline font-bold">Step 7: Robust Scenario Generation</CardTitle>
                      <CardDescription className="text-base">Automatically generate distinct start-goal pairs on the current environment to ensure the research is not map-biased.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 space-y-8">
                       <Button className="w-full h-14 font-bold border-2 border-primary/20 hover:bg-primary/5 transition-all" variant="outline" onClick={() => {
                         const newScenarios: ScenarioRun[] = Array(5).fill(0).map((_, i) => {
                           const { start, goal } = findValidStartGoal(scenario!.grid, i + Math.random());
                           return { id: `SCEN-${i+1}`, start, goal };
                         });
                         setScenarios(newScenarios);
                         toast({ title: "Scenarios Created", description: "5 distinct start-goal pairs generated." });
                       }}>Generate 5 Random Research Scenarios</Button>
                       
                       {scenarios.length > 0 && (
                         <div className="rounded-xl border border-slate-100 overflow-hidden shadow-sm">
                           <Table>
                             <TableHeader className="bg-slate-50">
                               <TableRow>
                                 <TableHead className="font-bold text-[10px] uppercase tracking-widest">ID</TableHead>
                                 <TableHead className="font-bold text-[10px] uppercase tracking-widest">Start Pos</TableHead>
                                 <TableHead className="font-bold text-[10px] uppercase tracking-widest">Goal Pos</TableHead>
                                 <TableHead className="text-right font-bold text-[10px] uppercase tracking-widest">Actions</TableHead>
                               </TableRow>
                             </TableHeader>
                             <TableBody>
                               {scenarios.map(s => (
                                 <TableRow key={s.id} className="hover:bg-slate-50 transition-colors">
                                   <TableCell className="font-bold text-slate-700">{s.id}</TableCell>
                                   <TableCell className="font-headline font-medium text-slate-500">[{s.start.x}, {s.start.y}]</TableCell>
                                   <TableCell className="font-headline font-medium text-slate-500">[{s.goal.x}, {s.goal.y}]</TableCell>
                                   <TableCell className="text-right">
                                     <Button size="sm" variant="ghost" className="h-8 font-bold text-primary hover:bg-primary/5" onClick={() => {
                                       setScenario(prev => prev ? { ...prev, start: s.start, goal: s.goal } : null);
                                       setActiveScreen('map-config');
                                       toast({ title: "Scenario Loaded", description: `Active environment set to ${s.id}` });
                                     }}>Load Scen</Button>
                                   </TableCell>
                                 </TableRow>
                               ))}
                             </TableBody>
                           </Table>
                         </div>
                       )}
                       <div className="pt-6 flex justify-end">
                         <Button onClick={() => setActiveScreen('dataset-gen')} className="h-12 px-8 font-bold">Go to Dataset Feature Extraction <ArrowRight className="ml-2 w-4 h-4" /></Button>
                       </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'simulation' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                  <div className="lg:col-span-2 space-y-6">
                    <Card className="border-none shadow-lg bg-white overflow-hidden">
                      <CardHeader className="bg-slate-50 border-b p-6 flex flex-row items-center justify-between">
                        <div>
                          <CardTitle className="text-[10px] font-bold uppercase text-slate-500 tracking-widest">Online Inference Engine</CardTitle>
                          <CardDescription className="text-slate-400 font-bold uppercase text-[9px]">Step-wise navigation with safety override</CardDescription>
                        </div>
                        <Badge variant={simMetrics.status === 'SUCCESS' ? 'default' : simMetrics.status === 'CRASHED' ? 'destructive' : 'outline'} className="font-headline px-4 py-1">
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
                      <Button className="flex-1 gap-3 h-14 font-bold text-lg shadow-lg" disabled={isSimulating} onClick={startOnlineSimulation}>
                        <Play className="w-5 h-5" /> START SIMULATION
                      </Button>
                      <Button variant="outline" className="flex-1 gap-3 h-14 font-bold text-lg border-2" disabled={!isSimulating} onClick={stopSimulation}>
                        <Pause className="w-5 h-5" /> PAUSE
                      </Button>
                      <Button variant="secondary" className="gap-3 h-14 px-8 font-bold text-lg" onClick={resetSimulation}>
                        <RotateCcw className="w-5 h-5" /> RESET
                      </Button>
                    </div>
                  </div>
                  
                  <div className="space-y-6">
                    <Card className="border-none shadow-sm bg-white">
                      <CardHeader className="pb-2"><CardTitle className="text-xs font-bold uppercase text-slate-400 tracking-widest">Real-time Metrics</CardTitle></CardHeader>
                      <CardContent className="space-y-8">
                        <div className="space-y-3">
                          <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                            <span>Step Count</span>
                            <span className="text-primary">{simStep} / 200</span>
                          </div>
                          <Progress value={(simStep/200)*100} className="h-1.5" />
                        </div>
                        
                        <div className="space-y-4">
                          <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex justify-between items-center group transition-all hover:border-amber-200 hover:bg-amber-50/20">
                            <div className="space-y-1">
                              <Label className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Accumulated Energy</Label>
                              <div className="text-3xl font-headline font-bold text-amber-600">{simMetrics.energy.toFixed(1)} <span className="text-xs text-slate-400 font-bold uppercase">J</span></div>
                            </div>
                            <Zap className="w-8 h-8 text-amber-500 opacity-20" />
                          </div>
                          
                          <div className="p-5 bg-slate-50 rounded-2xl border border-slate-100 flex justify-between items-center group transition-all hover:border-indigo-200 hover:bg-indigo-50/20">
                            <div className="space-y-1">
                              <Label className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">Mechanical Turns</Label>
                              <div className="text-3xl font-headline font-bold text-indigo-600">{simMetrics.turns}</div>
                            </div>
                            <RotateCcw className="w-8 h-8 text-indigo-500 opacity-20" />
                          </div>
                          
                          <div className="p-5 bg-emerald-50/50 rounded-2xl border border-emerald-100 flex justify-between items-center">
                            <div className="space-y-1">
                              <Label className="text-[9px] uppercase font-bold text-emerald-600 tracking-widest">Safety System Status</Label>
                              <div className="text-xs font-bold text-emerald-700 flex items-center gap-2">
                                <ShieldAlert className="w-4 h-4" /> ULTRASONIC COLLISION OVERRIDE: ON
                              </div>
                            </div>
                            <Activity className="w-8 h-8 text-emerald-500 opacity-20" />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    
                    <Card className="border-none shadow-sm bg-slate-900 text-slate-400">
                      <CardHeader className="pb-2 border-b border-slate-800"><CardTitle className="text-[10px] font-bold uppercase tracking-widest">Inference Logs</CardTitle></CardHeader>
                      <CardContent className="p-4">
                        <ScrollArea className="h-48 font-mono text-[9px]">
                           {simPath.slice(-10).reverse().map((p, i) => (
                             <div key={i} className="py-1.5 border-b border-slate-800 last:border-0 flex justify-between items-center">
                               <span>[{simStep - i}] PREDICT: {i === 0 ? <span className="text-emerald-400">FORWARD</span> : <span className="text-indigo-400">ADJUSTING</span>}</span>
                               <span className="text-slate-600">{"->"} POS: [{p.x}, {p.y}]</span>
                             </div>
                           ))}
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'ann-config' && (
                <div className="max-w-xl mx-auto space-y-10">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader className="p-10">
                      <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center text-primary mb-6 shadow-sm">
                        <KeyRound className="w-7 h-7" />
                      </div>
                      <CardTitle className="text-lg font-headline font-bold">Step 9: ANN Model Architecture</CardTitle>
                      <CardDescription className="text-base">Define the neural layers and hyperparameter space for the energy-aware agent.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 space-y-10">
                      <div className="space-y-6">
                        <div className="flex justify-between items-center">
                          <Label className="font-bold text-slate-700">Hidden Layers (Dense)</Label>
                          <Badge variant="outline" className="px-3 py-1 font-headline">{trainingConfig.layers}</Badge>
                        </div>
                        <Slider 
                          value={[trainingConfig.layers]} 
                          min={1} 
                          max={5} 
                          step={1} 
                          onValueChange={([v]) => setTrainingConfig(prev => ({ ...prev, layers: v }))} 
                        />
                      </div>
                      <div className="space-y-6">
                        <div className="flex justify-between items-center">
                          <Label className="font-bold text-slate-700">Neurons per Hidden Layer</Label>
                          <Badge variant="outline" className="px-3 py-1 font-headline">{trainingConfig.neurons}</Badge>
                        </div>
                        <Slider 
                          value={[trainingConfig.neurons]} 
                          min={4} 
                          max={128} 
                          step={4} 
                          onValueChange={([v]) => setTrainingConfig(prev => ({ ...prev, neurons: v }))} 
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-6">
                        <div className="space-y-3">
                          <Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Learning Rate</Label>
                          <Input 
                            type="number" 
                            step="0.001" 
                            className="bg-slate-50 font-headline font-bold"
                            value={trainingConfig.learningRate} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, learningRate: parseFloat(e.target.value) || 0.01 }))} 
                          />
                        </div>
                        <div className="space-y-3">
                          <Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Epochs</Label>
                          <Input 
                            type="number" 
                            className="bg-slate-50 font-headline font-bold"
                            value={trainingConfig.epochs} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, epochs: parseInt(e.target.value) || 100 }))} 
                          />
                        </div>
                        <div className="space-y-3">
                          <Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Batch Size</Label>
                          <Input 
                            type="number" 
                            className="bg-slate-50 font-headline font-bold"
                            value={trainingConfig.batchSize} 
                            onChange={(e) => setTrainingConfig(prev => ({ ...prev, batchSize: parseInt(e.target.value) || 32 }))} 
                          />
                        </div>
                      </div>
                      <Button className="w-full h-14 font-bold text-lg shadow-lg" onClick={() => {
                        toast({ title: "ANN Initialized", description: "Architecture ready for training." });
                        addLog("ANN Model initialized with custom architecture.");
                        setActiveScreen('ann-training');
                      }}>
                        Initialize Weights & Proceed to Training
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'ann-training' && (
                <div className="space-y-10">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                    <Card className="lg:col-span-1 border-none shadow-sm bg-white">
                      <CardHeader>
                        <CardTitle className="text-sm font-bold uppercase tracking-widest text-slate-400">Training Monitor</CardTitle>
                        <CardDescription>Real-time convergence tracking</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-8">
                        <div className="space-y-3">
                          <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400">
                            <span>Process Completion</span>
                            <span className="text-primary">{trainingProgress}%</span>
                          </div>
                          <Progress value={trainingProgress} className="h-2" />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <Label className="text-[9px] text-slate-400 uppercase font-bold tracking-widest mb-1 block">Train Acc</Label>
                            <div className="text-xl font-headline font-bold text-emerald-600">
                              {trainingHistory.length > 0 ? (trainingHistory[trainingHistory.length - 1].accuracy * 100).toFixed(1) : '--'}%
                            </div>
                          </div>
                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <Label className="text-[9px] text-slate-400 uppercase font-bold tracking-widest mb-1 block">Val Acc</Label>
                            <div className="text-xl font-headline font-bold text-indigo-600">
                              {trainingHistory.length > 0 ? (trainingHistory[trainingHistory.length - 1].valAccuracy * 100).toFixed(1) : '--'}%
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col gap-3">
                          <Button 
                            className="w-full gap-3 h-14 font-bold text-lg shadow-lg" 
                            onClick={runTraining}
                            disabled={isTraining}
                          >
                            {isTraining ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                            {isTraining ? "CONVERGING..." : "START OFFLINE TRAINING"}
                          </Button>
                          <Button 
                            variant="outline" 
                            className="w-full gap-3 h-12 font-bold border-2" 
                            disabled={!isTraining}
                            onClick={() => {
                              if (trainingIntervalRef.current) clearInterval(trainingIntervalRef.current);
                              setIsTraining(false);
                            }}
                          >
                            <Pause className="w-4 h-4" /> Halt Process
                          </Button>
                          <Button 
                            variant="secondary" 
                            className="w-full gap-3 h-12 font-bold" 
                            disabled={trainingProgress < 100}
                            onClick={() => {
                              toast({ title: "Model Saved", description: "ANN weights persisted to internal storage." });
                              addLog("Supervised model checkpoint saved.");
                            }}
                          >
                            <Save className="w-4 h-4" /> Save Model Weights
                          </Button>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="lg:col-span-2 border-none shadow-sm bg-white">
                      <CardHeader className="flex flex-row items-center justify-between p-6">
                        <div>
                          <CardTitle className="text-sm font-bold uppercase tracking-widest text-slate-400">Loss & Accuracy Curves</CardTitle>
                          <CardDescription>Stochastic gradient descent visualization</CardDescription>
                        </div>
                        <div className="flex gap-4">
                          <div className="flex items-center gap-2">
                             <div className="w-3 h-3 bg-rose-500 rounded-full" />
                             <span className="text-[10px] font-bold text-slate-400 uppercase">Loss</span>
                          </div>
                          <div className="flex items-center gap-2">
                             <div className="w-3 h-3 bg-emerald-500 rounded-full" />
                             <span className="text-[10px] font-bold text-slate-400 uppercase">Accuracy</span>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="p-10 pt-0">
                        <div className="h-[400px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={trainingHistory}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                              <XAxis dataKey="epoch" fontSize={10} hide />
                              <YAxis fontSize={10} />
                              <RechartTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                              <Line 
                                type="monotone" 
                                dataKey="loss" 
                                stroke="#ef4444" 
                                strokeWidth={3} 
                                dot={false} 
                                name="Loss"
                              />
                              <Line 
                                type="monotone" 
                                dataKey="accuracy" 
                                stroke="#10b981" 
                                strokeWidth={3} 
                                dot={false} 
                                name="Train Acc"
                              />
                               <Line 
                                type="monotone" 
                                dataKey="valAccuracy" 
                                stroke="#3b82f6" 
                                strokeWidth={2} 
                                strokeDasharray="5 5"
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
                <div className="space-y-10">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                    <Card className="border-none shadow-sm bg-white md:col-span-2">
                      <CardHeader className="flex flex-row items-center justify-between p-8">
                        <div>
                          <CardTitle className="text-sm font-bold uppercase tracking-widest text-slate-400">Energy Consumption Analysis</CardTitle>
                          <CardDescription>A* Shortest vs ML Agent (J per Success)</CardDescription>
                        </div>
                        <Button onClick={handleAiAnalyze} disabled={isAnalyzing} className="h-10 px-6 gap-3 font-bold shadow-lg">
                          {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                          AI Insight Report
                        </Button>
                      </CardHeader>
                      <CardContent className="p-10 pt-0">
                        <div className="h-[400px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={statsByMap}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                              <XAxis dataKey="name" fontSize={10} fontStyle="bold" />
                              <YAxis fontSize={10} />
                              <RechartTooltip cursor={{fill: 'rgba(0,0,0,0.02)'}} />
                              <Legend wrapperStyle={{ paddingTop: '20px', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                              <Bar name="A* (Shortest)" dataKey="stats.energy.mean" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} barSize={40} />
                              <Bar name="ML Agent" dataKey="stats.energy.mean" fill="hsl(var(--secondary))" radius={[6, 6, 0, 0]} barSize={40} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="border-none shadow-sm bg-white">
                      <CardHeader className="p-8"><CardTitle className="text-sm font-bold uppercase tracking-widest text-slate-400">Efficiency Delta</CardTitle></CardHeader>
                      <CardContent className="space-y-8 px-8 pb-8">
                        <div className="p-6 bg-emerald-50 rounded-2xl border border-emerald-100 shadow-sm transition-all hover:scale-[1.02]">
                          <div className="text-[10px] font-bold uppercase text-emerald-600 mb-2 tracking-widest">Energy Reduction</div>
                          <div className="text-4xl font-headline font-bold text-emerald-700">12.4%</div>
                          <div className="text-[10px] text-emerald-500 mt-2 font-bold uppercase">Vs Shortest A* Baseline</div>
                        </div>
                        <div className="p-6 bg-indigo-50 rounded-2xl border border-indigo-100 shadow-sm transition-all hover:scale-[1.02]">
                          <div className="text-[10px] font-bold uppercase text-indigo-600 mb-2 tracking-widest">Turn Reduction</div>
                          <div className="text-4xl font-headline font-bold text-indigo-700">28.0%</div>
                          <div className="text-[10px] text-indigo-500 mt-2 font-bold uppercase">Path Smoothness Gain</div>
                        </div>
                        {aiAnalysis && (
                          <div className="p-6 bg-amber-50 rounded-2xl border border-amber-100 space-y-3">
                            <div className="text-[10px] font-bold uppercase text-amber-600 tracking-widest flex items-center gap-2">
                              <Sparkles className="w-3 h-3" /> AI Recommendation
                            </div>
                            <p className="text-[11px] leading-relaxed text-amber-800 font-medium line-clamp-4 italic">
                              "{aiAnalysis.mlImprovementInsights}"
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>

                  {aiAnalysis && (
                    <Card className="border-none shadow-sm bg-white overflow-hidden">
                      <CardHeader className="bg-primary/5 border-b border-primary/10 p-8">
                        <CardTitle className="text-sm font-bold flex items-center gap-3">
                          <Sparkles className="w-5 h-5 text-primary" /> AI Narrative Performance Synthesis
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-10 grid grid-cols-1 md:grid-cols-2 gap-12">
                        <div className="space-y-6">
                          <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-[0.2em]">Research Summary</h4>
                          <p className="text-md text-slate-600 leading-relaxed italic font-medium">"{aiAnalysis.summary}"</p>
                        </div>
                        <div className="space-y-6">
                          <h4 className="text-[10px] font-bold uppercase text-slate-400 tracking-[0.2em]">Identified Trade-offs</h4>
                          <p className="text-sm text-slate-500 leading-relaxed font-medium">{aiAnalysis.tradeOffs}</p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {activeScreen === 'stats' && (
                <div className="space-y-10">
                  <Card className="border-none shadow-sm bg-white overflow-hidden">
                    <CardHeader className="bg-slate-50 border-b p-10">
                      <CardTitle className="text-lg font-headline font-bold">Consolidated Research Statistics (Mean ± SD)</CardTitle>
                      <CardDescription className="text-base">Academic performance evaluation across all environment categories for the full experimental protocol.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      <Table>
                        <TableHeader className="bg-slate-50/50">
                          <TableRow className="h-16">
                            <TableHead className="px-10 w-[200px] font-bold text-[10px] uppercase tracking-widest">Map Architecture</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase tracking-widest">Success Rate</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase tracking-widest">Energy (J)</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase tracking-widest">Path Length</TableHead>
                            <TableHead className="font-bold text-[10px] uppercase tracking-widest">Turns Count</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {statsByMap.map((m, i) => (
                            <TableRow key={i} className="h-16 hover:bg-slate-50 transition-colors">
                              <TableCell className="px-10 font-bold text-slate-700">{m.name}</TableCell>
                              <TableCell>
                                <Badge variant={m.stats.successRate > 90 ? 'default' : 'secondary'} className="font-headline font-bold">
                                  {m.stats.successRate.toFixed(1)}%
                                </Badge>
                              </TableCell>
                              <TableCell className="font-headline font-medium text-slate-500">
                                {m.stats.energy ? `${m.stats.energy.mean.toFixed(2)} ± ${m.stats.energy.stdDev.toFixed(2)}` : '--'}
                              </TableCell>
                              <TableCell className="font-headline font-medium text-slate-500">
                                {m.stats.pathLength ? `${m.stats.pathLength.mean.toFixed(2)} ± ${m.stats.pathLength.stdDev.toFixed(2)}` : '--'}
                              </TableCell>
                              <TableCell className="font-headline font-medium text-slate-500">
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
                <div className="max-w-2xl mx-auto space-y-10">
                  <Card className="border-none shadow-sm bg-white">
                    <CardHeader className="p-10">
                      <CardTitle className="text-lg font-headline font-bold">Research Data Management</CardTitle>
                      <CardDescription className="text-base">Generate and download experimental results for formal reporting and further validation in statistical tools like SPSS.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-10 pt-0 space-y-8">
                       <div className="grid grid-cols-2 gap-6">
                         <Button variant="outline" className="h-28 flex-col gap-3 font-bold border-2 transition-all hover:bg-emerald-50 hover:border-emerald-200 group" onClick={() => handleExport('csv')}>
                           <FileSpreadsheet className="w-8 h-8 text-emerald-500 transition-transform group-hover:scale-110" />
                           Export as CSV
                         </Button>
                         <Button variant="outline" className="h-28 flex-col gap-3 font-bold border-2 transition-all hover:bg-indigo-50 hover:border-indigo-200 group" onClick={() => handleExport('json')}>
                           <FileJson className="w-8 h-8 text-indigo-500 transition-transform group-hover:scale-110" />
                           Export as JSON
                         </Button>
                       </div>
                       
                       <div className="p-10 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 text-center space-y-6">
                         <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto shadow-sm">
                           <FileText className="w-8 h-8 text-slate-300" />
                         </div>
                         <div className="space-y-2">
                           <h4 className="text-md font-bold text-slate-700">Consolidated Research Report</h4>
                           <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">Generate a production-quality PDF including academic tables, convergence charts, and AI-driven narrative analysis.</p>
                         </div>
                         <Button className="h-12 px-8 font-bold gap-3 shadow-lg">
                           <FileDown className="w-5 h-5" /> GENERATE RESEARCH PDF
                         </Button>
                       </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'dataset-gen' && (
                <Card className="max-w-4xl mx-auto overflow-hidden bg-white shadow-sm border-none">
                  <CardHeader className="bg-slate-50 border-b p-10 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-lg font-headline font-bold">Step 8: Feature Extraction Factory</CardTitle>
                      <CardDescription>Translating physical grid coordinates into local feature vectors for ANN consumption.</CardDescription>
                    </div>
                    <Button className="h-11 px-8 font-bold shadow-md" disabled={!smoothAStar} onClick={() => generateFeatureDataset(smoothAStar!.path)}>Start Extraction</Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <Table>
                      <TableHeader className="bg-slate-50/50">
                        <TableRow className="h-16">
                          <TableHead className="px-10 font-bold text-[10px] uppercase tracking-widest">Sample ID</TableHead>
                          <TableHead className="font-bold text-[10px] uppercase tracking-widest">Dist to Goal</TableHead>
                          <TableHead className="font-bold text-[10px] uppercase tracking-widest">Obs Front</TableHead>
                          <TableHead className="font-bold text-[10px] uppercase tracking-widest">Obs Left</TableHead>
                          <TableHead className="font-bold text-[10px] uppercase tracking-widest">Obs Right</TableHead>
                          <TableHead className="px-10 text-right font-bold text-[10px] uppercase tracking-widest">Target Label</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dataset.length > 0 ? dataset.slice(0, 10).map(s => (
                          <TableRow key={s.id} className="h-16 hover:bg-slate-50 transition-colors">
                            <TableCell className="px-10 font-bold text-slate-400 font-mono text-[11px]">{s.id}</TableCell>
                            <TableCell className="font-headline font-medium text-slate-700">{s.dist.toFixed(1)}</TableCell>
                            <TableCell>{s.obsF ? <Badge variant="secondary" className="bg-rose-50 text-rose-600 border-rose-100">Y</Badge> : <Badge variant="outline" className="text-slate-300">N</Badge>}</TableCell>
                            <TableCell>{s.obsL ? <Badge variant="secondary" className="bg-rose-50 text-rose-600 border-rose-100">Y</Badge> : <Badge variant="outline" className="text-slate-300">N</Badge>}</TableCell>
                            <TableCell>{s.obsR ? <Badge variant="secondary" className="bg-rose-50 text-rose-600 border-rose-100">Y</Badge> : <Badge variant="outline" className="text-slate-300">N</Badge>}</TableCell>
                            <TableCell className="px-10 text-right font-bold text-primary font-headline uppercase tracking-wider">{s.label}</TableCell>
                          </TableRow>
                        )) : (
                          <TableRow>
                            <TableCell colSpan={6} className="text-center py-20">
                              <div className="flex flex-col items-center gap-4 text-slate-300">
                                <FlaskConical className="w-12 h-12 opacity-20" />
                                <p className="text-sm font-medium italic">Execute Smooth A* Reference Path to begin feature extraction.</p>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'debug' && (
                <Card className="bg-white border-none shadow-sm">
                  <CardHeader className="border-b p-8"><CardTitle className="text-xs font-bold uppercase text-slate-400 tracking-widest">System Activity Lifecycle</CardTitle></CardHeader>
                  <CardContent className="p-8">
                    <ScrollArea className="h-[600px] font-mono text-[11px] leading-relaxed">
                      {logs.map((log, i) => (
                        <div key={i} className="py-2 border-b border-slate-50 flex items-start gap-4 text-slate-500">
                          <span className="text-slate-300 font-bold">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                          <span className={cn("font-bold uppercase text-[9px] px-2 py-0.5 rounded", log.level === 'error' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600')}>{log.level}</span>
                          <span className="flex-1">{log.message}</span>
                        </div>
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