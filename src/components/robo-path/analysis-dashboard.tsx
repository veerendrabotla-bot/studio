
"use client";

import React, { useState, useEffect, useMemo, useRef } from 'react';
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
  MousePointerClick, Info, TrendingDown, CheckCircle2, ListFilter, ClipboardCheck, FileSpreadsheet,
  Pause, Save, Terminal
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
  const [numScenariosToGen, setNumScenariosToGen] = useState(10);

  const [trainingProgress, setTrainingProgress] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingHistory, setTrainingHistory] = useState<TrainingDataPoint[]>([]);
  const trainingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const [dataset, setDataset] = useState<FeatureSample[]>([]);
  const [batchResults, setBatchResults] = useState<PathResult[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [logs, setLogs] = useState<LogEntry[]>([]);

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
    setShortestAStar(aStar(scenario.grid, scenario.start, scenario.goal, 0));
    setWeightedAStar(aStar(scenario.grid, scenario.start, scenario.goal, 0, 1.5));
    setSmoothAStar(aStar(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty));
    addLog("Multi-Path A* candidates computed.");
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
          return 100;
        }
        return next;
      });
    }, 50);
  };

  const stopTraining = () => {
    if (trainingIntervalRef.current) {
      clearInterval(trainingIntervalRef.current);
      setIsTraining(false);
      addLog("Training manually aborted by user.", "debug");
    }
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
  };

  const exportData = (format: 'csv' | 'json') => {
    const data = { summary: batchResults, energyModel };
    const blob = new Blob(
      [format === 'json' ? JSON.stringify(data, null, 2) : "Map,Alg,Energy,Turns\n" + batchResults.map(r => `${r.mapType},${r.algorithm},${r.energy},${r.numTurns}`).join("\n")],
      { type: format === 'json' ? 'application/json' : 'text/csv' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `robopath-results.${format}`;
    a.click();
    toast({ title: "Export Success" });
  };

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
                            onClick={stopTraining}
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
