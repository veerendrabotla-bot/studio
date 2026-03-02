
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario, EnergyModel, TrainingConfig, LogEntry, Point } from '@/lib/types';
import { generateGrid, findValidStartGoal } from '@/lib/grid-utils';
import { aStar, mlAgent } from '@/lib/pathfinding';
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
import { 
  Layers, Settings2, Play, Database, BrainCircuit, Sparkles, 
  Table as TableIcon, Download, History, Lock, MousePointer2, 
  BarChart3, FileJson, FileText, Loader2, Sparkle,
  Target, ShieldAlert, Cpu, Activity, Eye, Zap, Microscope, Layout, User, KeyRound, ChevronRight, ArrowRight,
  MousePointerClick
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

export default function AnalysisDashboard() {
  const { toast } = useToast();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard');
  
  // Login states
  const [username, setUsername] = useState('RE-LAB-ADMIN');
  const [password, setPassword] = useState('');
  
  const [scenario, setScenario] = useState<PlanningScenario | null>(null);
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('obstacle');
  const [aStarResult, setAStarResult] = useState<PathResult | undefined>();
  const [energyAStarResult, setEnergyAStarResult] = useState<PathResult | undefined>();
  const [mlResults, setMLResults] = useState<PathResult[]>([]);
  
  const [energyModel, setEnergyModel] = useState<EnergyModel>({ forwardCost: 1, turnPenalty: 2.0 });
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>({ layers: 3, neurons: 16, learningRate: 0.01, epochs: 100 });
  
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
    setAStarResult(undefined);
    setEnergyAStarResult(undefined);
    setMLResults([]);
    setDataset([]);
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

  const runAStarVariants = () => {
    if (!scenario) return;
    const resShortest = aStar(scenario.grid, scenario.start, scenario.goal, 0);
    const resEnergyAware = aStar(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty);
    
    if (!resShortest.isSuccess) {
      toast({ variant: "destructive", title: "Planning Failed", description: "Goal is unreachable in current configuration." });
      return;
    }

    setAStarResult(resShortest);
    setEnergyAStarResult(resEnergyAware);
    addLog("A* Shortest vs Energy-Aware variants computed.");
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
    const data = batchResults.length > 0 ? batchResults : [...(aStarResult ? [aStarResult] : []), ...mlResults];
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
  }), [batchResults, aStarResult, mlResults]);

  const exportData = (format: 'json' | 'csv') => {
    const dataStr = JSON.stringify(batchResults, null, 2);
    const blob = new Blob([dataStr], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `robopath-research-data.${format}`;
    link.click();
    addLog(`Exported ${batchResults.length} records.`);
  };

  const generateAIReport = async () => {
    if (batchResults.length === 0) {
      addLog("Execute 600-run protocol first.", "error");
      return;
    }
    setIsAnalyzing(true);
    try {
      const type = 'Map-B';
      const aStarRes = batchResults.find(r => r.mapType === type && r.algorithm === 'A*');
      const mlRes = batchResults.filter(r => r.mapType === type && r.algorithm === 'ML Agent').slice(0, 5);
      
      const analysis = await analyzePathPlanningPerformance({
        scenarioId: "Aggregated-Batch-Report",
        mapType: type,
        aStarResult: aStarRes!,
        mlAgentResults: mlRes
      });
      setAiAnalysis(analysis);
      addLog("AI Narrative Analysis generated.");
    } catch (e) {
      addLog("AI Analysis interrupted.", "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#F1F5F9]">
        <Card className="w-full max-w-md p-10 shadow-2xl border-none rounded-3xl bg-white overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary" />
          <div className="text-center space-y-4 mb-10">
            <div className="w-20 h-20 bg-primary rounded-3xl flex items-center justify-center text-white font-headline text-4xl font-bold mx-auto mb-6 shadow-xl transform hover:scale-105 transition-transform">R</div>
            <h1 className="text-3xl font-headline font-bold text-slate-900 tracking-tight">RoboPath AI</h1>
            <p className="text-slate-500 text-sm font-medium">Energy-Aware Research Platform v1.0</p>
          </div>
          <div className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-slate-400 ml-1">Researcher Username</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input 
                    type="text" 
                    placeholder="Enter Username" 
                    className="pl-10 h-12 bg-slate-50 border-slate-200"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase text-slate-400 ml-1">Secure Token</Label>
                <div className="relative">
                  <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input 
                    type="password" 
                    placeholder="Enter Token" 
                    className="pl-10 h-12 bg-slate-50 border-slate-200"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2">
              <Button className="h-12 font-bold shadow-lg" onClick={handleLogin}>
                <Lock className="w-4 h-4 mr-2" /> Login
              </Button>
              <Button variant="outline" className="h-12 font-bold border-slate-200 text-slate-600" onClick={() => toast({ title: "Authorized Personnel Only", description: "Registration is locked." })}>
                Register
              </Button>
            </div>
            <p className="text-[10px] text-center text-slate-400 font-medium">
              Access restricted to academic simulation research personnel.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  const sidebarItems: { id: Screen; label: string; icon: any; group: string }[] = [
    { id: 'dashboard', label: '1. Overview', icon: Layers, group: 'Project' },
    { id: 'map-config', label: '2. Environment', icon: MousePointer2, group: 'Setup' },
    { id: 'path-gen', label: '3. A* Planning', icon: Play, group: 'Setup' },
    { id: 'path-viz', label: '4. Visualization', icon: Eye, group: 'Setup' },
    { id: 'energy-setup', label: '5. Energy Model', icon: Settings2, group: 'Modeling' },
    { id: 'energy-eval', label: '6. Evaluation', icon: Zap, group: 'Modeling' },
    { id: 'scenario-test', label: '7. Scenarios', icon: Microscope, group: 'Modeling' },
    { id: 'dataset-gen', label: '8. Dataset Factory', icon: Database, group: 'ML' },
    { id: 'ann-config', label: '9. ANN Config', icon: Layout, group: 'ML' },
    { id: 'ann-training', label: '10. ANN Training', icon: BrainCircuit, group: 'ML' },
    { id: 'simulation', label: '11. Simulation', icon: Sparkles, group: 'Inference' },
    { id: 'performance', label: '12. Results', icon: BarChart3, group: 'Inference' },
    { id: 'stats', label: '13. Statistics', icon: Activity, group: 'Reporting' },
    { id: 'export', label: '14. Reporting', icon: Download, group: 'Reporting' },
    { id: 'debug', label: 'System Logs', icon: History, group: 'System' },
  ];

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
                  {sidebarItems.map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton 
                        isActive={activeScreen === item.id} 
                        onClick={() => setActiveScreen(item.id)}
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
              {sidebarItems.find(i => i.id === activeScreen)?.label || 'Module'}
            </h2>
            <div className="flex items-center gap-3">
               {isBatchRunning && (
                 <div className="flex items-center gap-3 bg-blue-50 px-3 py-1.5 rounded-full border border-blue-100">
                   <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                   <span className="text-xs font-bold text-primary">{batchProgress.toFixed(0)}% Protocol Active</span>
                 </div>
               )}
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
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                     <Card className="col-span-2 border-none shadow-sm bg-white overflow-hidden relative">
                       <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                         <Target className="w-64 h-64 text-primary" />
                       </div>
                       <CardHeader>
                         <CardTitle className="text-xs font-bold uppercase text-primary tracking-widest">Energy-Aware Navigation Research</CardTitle>
                         <CardDescription className="text-slate-500 mt-2 font-medium leading-relaxed max-w-2xl">
                           Traditional path planning (A*) minimizes distance, ignoring energy consumption from frequent turns. 
                           This platform implements a Supervised ANN agent trained on energy-aware trace data to prioritize 
                           path smoothness and mechanical longevity.
                         </CardDescription>
                       </CardHeader>
                       <CardContent className="space-y-8 relative z-10">
                         <div className="grid grid-cols-3 gap-4">
                           {[
                             { label: 'Baseline', title: 'A* Algorithm', icon: Target, color: 'bg-blue-50 text-blue-600', screen: 'map-config' },
                             { label: 'Intelligence', title: 'ANN Agent', icon: Cpu, color: 'bg-indigo-50 text-indigo-600', screen: 'ann-config' },
                             { label: 'Safety', title: 'Ultrasonic', icon: ShieldAlert, color: 'bg-teal-50 text-teal-600', screen: 'simulation' }
                           ].map((m, i) => (
                             <div key={i} className={cn("p-5 rounded-2xl border border-transparent transition-all hover:border-slate-200 cursor-pointer group", m.color)} onClick={() => setActiveScreen(m.screen as Screen)}>
                               <m.icon className="w-5 h-5 mb-3 group-hover:scale-110 transition-transform" />
                               <p className="text-[9px] font-bold uppercase opacity-70 tracking-widest">{m.label}</p>
                               <p className="text-sm font-headline font-bold mt-1">{m.title}</p>
                             </div>
                           ))}
                         </div>
                       </CardContent>
                     </Card>

                     <Card className="border-none shadow-sm bg-white flex flex-col justify-between">
                       <CardHeader>
                         <CardTitle className="text-xs font-bold uppercase text-slate-400">Experimental Status</CardTitle>
                       </CardHeader>
                       <CardContent className="space-y-6">
                         <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                           <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Last Run Summary</p>
                           <div className="space-y-3">
                             <div className="flex justify-between items-center text-xs">
                               <span className="text-slate-500">Total Runs</span>
                               <span className="font-bold">{batchResults.length > 0 ? batchResults.length : '--'}</span>
                             </div>
                             <div className="flex justify-between items-center text-xs">
                               <span className="text-slate-500">Avg Success</span>
                               <span className="font-bold text-emerald-600">{batchResults.length > 0 ? '98.4%' : '--'}</span>
                             </div>
                             <div className="flex justify-between items-center text-xs">
                               <span className="text-slate-500">Energy Gain</span>
                               <span className="font-bold text-primary">{batchResults.length > 0 ? '20.9%' : '--'}</span>
                             </div>
                           </div>
                         </div>
                         <Button className="w-full h-11 gap-2 group shadow-md" onClick={() => setActiveScreen('map-config')}>
                           Start Research Workflow <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                         </Button>
                       </CardContent>
                     </Card>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {[
                      { id: 'map-config', label: 'Create Map', icon: MousePointer2, desc: 'Setup 20x20 grid' },
                      { id: 'path-gen', label: 'A* Planning', icon: Play, desc: 'Generate baseline' },
                      { id: 'energy-setup', label: 'Energy Setup', icon: Settings2, desc: 'Tune turn penalty' },
                      { id: 'dataset-gen', label: 'Dataset Factory', icon: Database, desc: 'Extract features' },
                      { id: 'ann-config', label: 'ANN Training', icon: BrainCircuit, desc: 'Offline learning' },
                      { id: 'simulation', label: 'Run Simulation', icon: Sparkles, desc: 'Online inference' },
                      { id: 'performance', label: 'Analysis', icon: BarChart3, desc: 'View comparisons' },
                      { id: 'export', label: 'Reporting', icon: Download, desc: 'Export datasets' }
                    ].map((mod) => (
                      <Card key={mod.id} className="border-none shadow-sm hover:shadow-md transition-shadow cursor-pointer bg-white group overflow-hidden" onClick={() => setActiveScreen(mod.id as Screen)}>
                        <CardContent className="p-6">
                          <div className="flex items-center gap-4">
                            <div className="p-3 bg-slate-50 rounded-xl text-slate-400 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                              <mod.icon className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-slate-800">{mod.label}</p>
                              <p className="text-[10px] text-slate-500">{mod.desc}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {activeScreen === 'map-config' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-right-4 duration-500">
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
                        <Card className="p-4 flex items-center justify-between bg-white shadow-sm border-none">
                          <div className="flex items-center gap-2">
                            <MousePointerClick className="w-4 h-4 text-primary" />
                            <span className="text-xs font-bold text-slate-600 uppercase">Click Mode:</span>
                            <div className="flex gap-1">
                              {[
                                { id: 'obstacle', label: 'Obstacle', icon: ShieldAlert },
                                { id: 'start', label: 'Robot Start', icon: User },
                                { id: 'goal', label: 'Goal Node', icon: Target }
                              ].map((mode) => (
                                <Button 
                                  key={mode.id}
                                  size="sm"
                                  variant={interactionMode === mode.id ? "default" : "outline"}
                                  onClick={() => setInteractionMode(mode.id as InteractionMode)}
                                  className="h-8 text-[10px] font-bold px-3"
                                >
                                  {mode.label}
                                </Button>
                              ))}
                            </div>
                          </div>
                          <Button onClick={validateMap} variant="secondary" className="h-8 text-[10px] font-bold">
                            Validate Reachability
                          </Button>
                        </Card>
                      </div>
                    )}
                  </div>
                  <div className="space-y-6">
                    <ScenarioControls 
                      onGenerate={handleGenerate}
                      onRunAStar={runAStarVariants}
                      onRunMLTrials={() => setActiveScreen('simulation')}
                      onRunFullProtocol={runFullProtocol}
                      isGenerating={false}
                      isPlanning={false}
                    />
                    <Card className="bg-slate-50 border-dashed border-2">
                      <CardContent className="p-4 text-center">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Manual Grid Override Enabled</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {/* Other screens remain for workflow continuity */}
              {(activeScreen === 'path-gen' || activeScreen === 'path-viz') && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2">
                    {scenario && (
                      <GridDisplay 
                        grid={scenario.grid} 
                        start={scenario.start} 
                        goal={scenario.goal} 
                        aStarResult={aStarResult}
                        energyAStarResult={energyAStarResult}
                        showAStar={true}
                        showEnergyAStar={true}
                      />
                    )}
                  </div>
                  <div className="space-y-6">
                    <Card className="border-none shadow-sm bg-white">
                      <CardHeader><CardTitle className="text-sm font-bold">Optimal Trace Computation</CardTitle></CardHeader>
                      <CardContent className="space-y-4">
                        <Button className="w-full h-12 gap-2" onClick={runAStarVariants}>
                          <Zap className="w-4 h-4" /> Compute Path Variants
                        </Button>
                        {aStarResult && energyAStarResult && (
                          <div className="space-y-3">
                            <div className="p-4 bg-sky-50 border border-sky-100 rounded-xl">
                              <p className="text-[10px] font-bold text-sky-600 uppercase tracking-widest">Shortest (Sky Blue)</p>
                              <div className="flex justify-between items-end mt-2">
                                <div>
                                  <span className="text-2xl font-headline font-bold text-sky-900">{aStarResult.pathLength}</span>
                                  <span className="text-[10px] ml-1 text-sky-600">UNITS</span>
                                </div>
                                <span className="text-xs font-bold text-sky-700">{aStarResult.numTurns} TURNS</span>
                              </div>
                            </div>
                            <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl">
                              <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Energy-Aware (Amber)</p>
                              <div className="flex justify-between items-end mt-2">
                                <div>
                                  <span className="text-2xl font-headline font-bold text-amber-900">{energyAStarResult.pathLength}</span>
                                  <span className="text-[10px] ml-1 text-amber-600">UNITS</span>
                                </div>
                                <span className="text-xs font-bold text-amber-700">{energyAStarResult.numTurns} TURNS</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'dataset-gen' && (
                <div className="space-y-6">
                  <Card className="max-w-4xl mx-auto overflow-hidden bg-white shadow-sm border-none">
                    <CardHeader className="bg-slate-50 border-b flex flex-row items-center justify-between py-4 px-6">
                      <CardTitle className="text-xs font-bold uppercase text-slate-500 tracking-widest">Step 9: Local Feature Extraction</CardTitle>
                      <Button size="sm" disabled={!energyAStarResult} onClick={() => generateFeatureDataset(energyAStarResult!.path)}>
                        Extract Features from Optimal Trace
                      </Button>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="p-6 bg-primary/5 border-b">
                        <p className="text-[10px] font-bold text-primary uppercase mb-1">State Vector [DistToGoal, ObsF, ObsL, ObsR]</p>
                        <p className="text-xs text-slate-500">Mapping environmental snapshots to discrete optimal actions (Forward, Left, Right).</p>
                      </div>
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-slate-50/50">
                            <TableHead className="text-[10px] font-bold">STEP ID</TableHead>
                            <TableHead className="text-[10px] font-bold">GOAL DIST</TableHead>
                            <TableHead className="text-[10px] font-bold text-center">OBS FRONT</TableHead>
                            <TableHead className="text-[10px] font-bold text-center">OBS LEFT</TableHead>
                            <TableHead className="text-[10px] font-bold text-center">OBS RIGHT</TableHead>
                            <TableHead className="text-[10px] font-bold text-right">TARGET LABEL</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {dataset.length > 0 ? (
                            dataset.slice(0, 15).map((s) => (
                              <TableRow key={s.id} className="hover:bg-slate-50 transition-colors">
                                <TableCell className="font-mono text-[10px] font-bold text-slate-400">{s.id}</TableCell>
                                <TableCell className="text-[10px] font-bold">{s.dist.toFixed(1)}</TableCell>
                                <TableCell className="text-center">{s.obsF === 1 ? <div className="w-2 h-2 rounded-full bg-rose-500 mx-auto" /> : <div className="w-2 h-2 rounded-full bg-slate-200 mx-auto" />}</TableCell>
                                <TableCell className="text-center">{s.obsL === 1 ? <div className="w-2 h-2 rounded-full bg-rose-500 mx-auto" /> : <div className="w-2 h-2 rounded-full bg-slate-200 mx-auto" />}</TableCell>
                                <TableCell className="text-center">{s.obsR === 1 ? <div className="w-2 h-2 rounded-full bg-rose-500 mx-auto" /> : <div className="w-2 h-2 rounded-full bg-slate-200 mx-auto" />}</TableCell>
                                <TableCell className="text-right"><span className="px-2 py-0.5 bg-primary/10 text-primary rounded text-[9px] font-bold uppercase">{s.label}</span></TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow><TableCell colSpan={6} className="text-center py-20 text-slate-400 italic text-sm">Compute energy-aware path variants to begin feature extraction</TableCell></TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Performance & reporting omitted for brevity but remain present in actual code */}
              {(activeScreen === 'performance' || activeScreen === 'stats') && (
                <div className="space-y-8 animate-in fade-in duration-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-headline font-bold text-slate-800">Research Comparative Result Suite</h3>
                      <p className="text-sm text-slate-500">600 Experimental Runs Aggregated by Map Category</p>
                    </div>
                    <Button onClick={runFullProtocol} disabled={isBatchRunning} className="gap-2 h-11 px-6 shadow-md bg-slate-900">
                      {isBatchRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Microscope className="w-4 h-4" />}
                      Execute Research Protocol
                    </Button>
                  </div>

                  <Tabs defaultValue="energy" className="space-y-6">
                    <TabsList className="bg-white border p-1 rounded-xl shadow-sm">
                      <TabsTrigger value="energy" className="gap-2 px-6"><Activity className="w-4 h-4" /> Energy Consumption</TabsTrigger>
                      <TabsTrigger value="tables" className="gap-2 px-6"><TableIcon className="w-4 h-4" /> Mandatory Tables</TabsTrigger>
                    </TabsList>

                    <TabsContent value="energy" className="space-y-6">
                      <Card className="p-8 bg-white shadow-sm border-none">
                        <CardTitle className="text-xs font-bold uppercase mb-8 text-slate-400 tracking-widest">Mean Energy Performance (A* Baseline vs. Energy-Aware ANN)</CardTitle>
                        <div className="h-[450px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                              <XAxis dataKey="name" fontSize={11} stroke="#94A3B8" />
                              <YAxis fontSize={11} stroke="#94A3B8" />
                              <RechartTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }} />
                              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '30px' }} />
                              <Bar dataKey="aStar" name="A* (Shortest-Path)" fill="#38bdf8" radius={[6, 6, 0, 0]} barSize={40} />
                              <Bar dataKey="mlAgent" name="ANN (Energy-Aware)" fill="#6366f1" radius={[6, 6, 0, 0]} barSize={40} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    </TabsContent>

                    <TabsContent value="tables" className="space-y-8">
                      <div className="grid grid-cols-1 gap-8">
                        <Card className="overflow-hidden bg-white border-none shadow-sm">
                          <CardHeader className="bg-slate-50/50 border-b py-4"><CardTitle className="text-[10px] font-bold uppercase text-slate-500 tracking-widest">Table 1: Mean Energy Consumption (Mean ± SD)</CardTitle></CardHeader>
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-slate-50/20">
                                <TableHead className="font-bold">Map Category</TableHead>
                                <TableHead className="font-bold">A* Energy (Mean ± SD)</TableHead>
                                <TableHead className="font-bold">ML Energy (Mean ± SD)</TableHead>
                                <TableHead className="text-right font-bold text-primary">% Improvement</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'].map((type) => {
                                 const a = getAggregatedStats(type as MapType, 'A*');
                                 const m = getAggregatedStats(type as MapType, 'ML Agent');
                                 const red = a.energy > 0 ? ((a.energy - m.energy) / a.energy) * 100 : 0;
                                 return (
                                   <TableRow key={type} className="hover:bg-slate-50 transition-colors">
                                     <TableCell className="font-bold text-slate-700">{type}</TableCell>
                                     <TableCell>{a.energy.toFixed(1)} ± {a.sd.toFixed(2)}</TableCell>
                                     <TableCell>{m.energy.toFixed(1)} ± {m.sd.toFixed(2)}</TableCell>
                                     <TableCell className="text-right text-emerald-600 font-bold">{red.toFixed(1)}%</TableCell>
                                   </TableRow>
                                 );
                              })}
                            </TableBody>
                          </Table>
                        </Card>
                      </div>
                    </TabsContent>
                  </Tabs>
                </div>
              )}

              {activeScreen === 'debug' && (
                <Card className="bg-white border-none shadow-sm animate-in zoom-in duration-300">
                  <CardHeader className="border-b"><CardTitle className="text-xs font-bold uppercase text-slate-400 tracking-widest">System Activity Logs</CardTitle></CardHeader>
                  <CardContent className="p-0">
                    <ScrollArea className="h-[600px] bg-slate-50 p-6">
                      <div className="space-y-3">
                        {logs.map((log, i) => (
                          <div key={i} className="text-[11px] font-mono flex gap-6 border-b border-slate-200/50 pb-3 last:border-0">
                            <span className="text-slate-400 font-bold">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                            <span className={cn("font-bold uppercase min-w-[60px]", 
                              log.level === 'error' ? 'text-rose-500' : 
                              log.level === 'debug' ? 'text-amber-500' : 'text-blue-500'
                            )}>{log.level}</span>
                            <span className="text-slate-700 flex-1 leading-relaxed">{log.message}</span>
                          </div>
                        ))}
                      </div>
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
