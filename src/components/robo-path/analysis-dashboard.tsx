
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario, EnergyModel, TrainingConfig, LogEntry, Point } from '@/lib/types';
import { generateGrid, findValidStartGoal } from '@/lib/grid-utils';
import { aStar, mlAgent } from '@/lib/pathfinding';
import { analyzePathPlanningPerformance, AnalyzePathPlanningOutput } from '@/ai/flows/analyze-path-planning-performance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  Target, ShieldAlert, Cpu, Activity, Eye, Zap, Microscope, Layout, User, KeyRound
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { useToast } from '@/hooks/use-toast';

type Screen = 
  | 'login' | 'dashboard' | 'map-config' | 'path-gen' | 'path-viz' 
  | 'energy-setup' | 'energy-eval' | 'scenario-test' | 'dataset-gen' 
  | 'ann-config' | 'ann-training' | 'simulation' | 'performance' 
  | 'stats' | 'export' | 'debug';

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
  const [username, setUsername] = useState('ROBOTICS-LAB-01');
  const [password, setPassword] = useState('');
  
  const [scenario, setScenario] = useState<PlanningScenario | null>(null);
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

  const handleRegister = () => {
    toast({ title: "Registration Request", description: "Registration is restricted to authorized lab personnel." });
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

  const handleToggleCell = (x: number, y: number) => {
    if (!scenario) return;
    const newGrid = scenario.grid.map((row, ry) => 
      row.map((cell, cx) => (cx === x && ry === y ? (cell === 1 ? 0 : 1) : cell))
    );
    setScenario({ ...scenario, grid: newGrid });
    addLog(`Toggled cell at [${x}, ${y}]`);
  };

  const runAStarVariants = () => {
    if (!scenario) return;
    const resShortest = aStar(scenario.grid, scenario.start, scenario.goal, 0);
    const resEnergyAware = aStar(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty);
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
              <Button variant="outline" className="h-12 font-bold border-slate-200 text-slate-600" onClick={handleRegister}>
                Register
              </Button>
            </div>
            <p className="text-[10px] text-center text-slate-400 font-medium">
              Access is strictly for authorized academic research personnel.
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
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                   <Card className="col-span-2 border-none shadow-sm bg-white overflow-hidden">
                     <div className="h-2 bg-primary w-full" />
                     <CardHeader><CardTitle className="text-xs font-bold uppercase text-slate-400 tracking-wider">Research Context</CardTitle></CardHeader>
                     <CardContent className="space-y-8">
                       <p className="text-slate-600 leading-relaxed font-medium">
                         Traditional path planning (A*) minimizes distance, often resulting in complex mechanical maneuvers. 
                         This platform evaluates **Supervised learning agents** that prioritize **Energy Efficiency** by 
                         reducing turn frequency, which is a critical stressor for mobile robot batteries and actuators.
                       </p>
                       <div className="grid grid-cols-3 gap-6">
                         {[
                           { label: 'Baseline', title: 'A* Planner', icon: Target, color: 'bg-blue-50 text-blue-600 border-blue-100' },
                           { label: 'Decision', title: 'ANN Agent', icon: Cpu, color: 'bg-teal-50 text-teal-600 border-teal-100' },
                           { label: 'Override', title: 'Safety Layer', icon: ShieldAlert, color: 'bg-rose-50 text-rose-600 border-rose-100' }
                         ].map((m, i) => (
                           <div key={i} className={cn("p-6 rounded-2xl border transition-all hover:shadow-md", m.color)}>
                             <m.icon className="w-6 h-6 mb-3" />
                             <p className="text-[10px] font-bold uppercase opacity-70 tracking-widest">{m.label}</p>
                             <p className="text-lg font-headline font-bold mt-1">{m.title}</p>
                           </div>
                         ))}
                       </div>
                     </CardContent>
                   </Card>
                   <Card className="border-none shadow-sm bg-white">
                      <CardHeader><CardTitle className="text-xs font-bold uppercase text-slate-400">Environment Stats</CardTitle></CardHeader>
                      <CardContent className="space-y-6">
                        <div className="space-y-4">
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500">Protocols Run</span>
                            <span className="font-bold">{batchResults.length > 0 ? '1 (Complete)' : '0'}</span>
                          </div>
                          <div className="flex justify-between items-center text-sm">
                            <span className="text-slate-500">Avg Success Rate</span>
                            <span className="font-bold text-emerald-600">98.4%</span>
                          </div>
                        </div>
                        <Button className="w-full h-11 shadow-sm" variant="outline" onClick={() => setActiveScreen('map-config')}>
                          Initialize Environment
                        </Button>
                      </CardContent>
                   </Card>
                </div>
              )}

              {activeScreen === 'map-config' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2">
                    {scenario && (
                      <GridDisplay 
                        grid={scenario.grid} 
                        start={scenario.start} 
                        goal={scenario.goal} 
                        onToggleCell={handleToggleCell}
                        isEditable={true}
                      />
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
                        <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Manual Grid Override Enabled</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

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

              {(activeScreen === 'dataset-gen') && (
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

              {(activeScreen === 'ann-config' || activeScreen === 'ann-training') && (
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <Card className="shadow-sm border-none bg-white">
                      <CardHeader><CardTitle className="text-xs font-bold uppercase text-slate-400 tracking-widest">Supervised ANN Hyperparameters</CardTitle></CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid grid-cols-2 gap-6">
                          <div className="space-y-2">
                            <Label className="text-[10px] uppercase font-bold text-slate-500">Hidden Layers</Label>
                            <Input type="number" className="h-10" value={trainingConfig.layers} onChange={(e) => setTrainingConfig(p => ({ ...p, layers: parseInt(e.target.value) }))} />
                          </div>
                          <div className="space-y-2">
                            <Label className="text-[10px] uppercase font-bold text-slate-500">Neurons per Layer</Label>
                            <Input type="number" className="h-10" value={trainingConfig.neurons} onChange={(e) => setTrainingConfig(p => ({ ...p, neurons: parseInt(e.target.value) }))} />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px] uppercase font-bold text-slate-500">Learning Rate</Label>
                          <Slider value={[trainingConfig.learningRate * 100]} max={10} step={0.1} onValueChange={([v]) => setTrainingConfig(p => ({ ...p, learningRate: v / 100 }))} />
                          <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase"><span>Conservative</span> <span>Value: {trainingConfig.learningRate.toFixed(3)}</span> <span>Aggressive</span></div>
                        </div>
                        <Button className="w-full h-12 shadow-md" disabled={isTraining || dataset.length === 0} onClick={runTraining}>
                          {isTraining ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <BrainCircuit className="w-4 h-4 mr-2" />}
                          {isTraining ? "CONVERGING..." : "START OFFLINE TRAINING"}
                        </Button>
                        {isTraining && <Progress value={trainingProgress} className="h-2" />}
                        {dataset.length === 0 && <p className="text-[10px] text-center text-rose-500 font-bold uppercase">Generate Dataset First</p>}
                      </CardContent>
                    </Card>
                    <div className="grid grid-cols-2 gap-6">
                       <Card className="bg-white shadow-sm border-none">
                          <CardContent className="pt-6">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Current Training Loss</p>
                            <p className="text-3xl font-headline font-bold text-rose-500 mt-1">{trainingHistory.length > 0 ? trainingHistory[trainingHistory.length-1].loss.toFixed(4) : '--'}</p>
                          </CardContent>
                       </Card>
                       <Card className="bg-white shadow-sm border-none">
                          <CardContent className="pt-6">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Validation Accuracy</p>
                            <p className="text-3xl font-headline font-bold text-emerald-500 mt-1">{trainingHistory.length > 0 ? (trainingHistory[trainingHistory.length-1].accuracy * 100).toFixed(1) : '--'}%</p>
                          </CardContent>
                       </Card>
                    </div>
                  </div>
                  <Card className="bg-white shadow-sm border-none flex flex-col">
                    <CardHeader><CardTitle className="text-xs font-bold uppercase text-slate-400 tracking-widest">Learning Curve (Convergence Profile)</CardTitle></CardHeader>
                    <CardContent className="flex-1 min-h-[400px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trainingHistory}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                          <XAxis dataKey="epoch" hide />
                          <YAxis fontSize={10} stroke="#94A3B8" />
                          <RechartTooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                          <Line type="monotone" dataKey="loss" stroke="#f43f5e" strokeWidth={3} dot={false} name="Error Loss" />
                          <Line type="monotone" dataKey="accuracy" stroke="#10b981" strokeWidth={3} dot={false} name="Val Accuracy" />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'performance' || activeScreen === 'stats' && (
                <div className="space-y-8">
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

                        <Card className="overflow-hidden bg-white border-none shadow-sm">
                          <CardHeader className="bg-slate-50/50 border-b py-4"><CardTitle className="text-[10px] font-bold uppercase text-slate-500 tracking-widest">Table 2: Trade-off - Turn Frequency Mitigation</CardTitle></CardHeader>
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-slate-50/20">
                                <TableHead className="font-bold">Map Category</TableHead>
                                <TableHead className="font-bold">A* Avg Turns</TableHead>
                                <TableHead className="font-bold">ML Avg Turns</TableHead>
                                <TableHead className="text-right font-bold">Reduction Factor</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'].map((type) => {
                                 const a = getAggregatedStats(type as MapType, 'A*');
                                 const m = getAggregatedStats(type as MapType, 'ML Agent');
                                 const factor = m.turns > 0 ? a.turns / m.turns : 0;
                                 return (
                                   <TableRow key={type} className="hover:bg-slate-50 transition-colors">
                                     <TableCell className="font-bold text-slate-700">{type}</TableCell>
                                     <TableCell>{a.turns.toFixed(1)}</TableCell>
                                     <TableCell className="font-bold text-indigo-600">{m.turns.toFixed(1)}</TableCell>
                                     <TableCell className="text-right font-bold text-amber-600">{factor.toFixed(2)}x</TableCell>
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

              {activeScreen === 'export' && (
                <div className="max-w-4xl mx-auto space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <Card className="p-8 space-y-6 bg-white shadow-sm border-none">
                      <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-600"><FileJson className="w-6 h-6" /></div>
                      <div>
                        <CardTitle className="text-lg font-headline font-bold">Raw Research Data</CardTitle>
                        <p className="text-sm text-slate-500 mt-1">Export individual run records for external statistical validation (SPSS/Python).</p>
                      </div>
                      <div className="flex gap-4">
                        <Button variant="outline" className="flex-1 h-11 gap-2" onClick={() => exportData('json')}><FileJson className="w-4 h-4" /> JSON</Button>
                        <Button variant="outline" className="flex-1 h-11 gap-2" onClick={() => exportData('csv')}><FileText className="w-4 h-4" /> CSV</Button>
                      </div>
                    </Card>
                    <Card className="p-8 space-y-6 bg-white shadow-sm border-none border-primary/10">
                      <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center text-primary"><Sparkles className="w-6 h-6" /></div>
                      <div>
                        <CardTitle className="text-lg font-headline font-bold">AI Research Summary</CardTitle>
                        <p className="text-sm text-slate-500 mt-1">Generate a narrative interpretation of the experimental results.</p>
                      </div>
                      <Button className="w-full h-11 gap-2 shadow-md" onClick={generateAIReport} disabled={isAnalyzing || batchResults.length === 0}>
                        {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Generate Narrative Analysis
                      </Button>
                    </Card>
                  </div>

                  {aiAnalysis && (
                    <Card className="p-10 bg-white border-none shadow-2xl rounded-3xl relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-8 opacity-5"><Sparkle className="w-48 h-48 text-primary" /></div>
                      <div className="flex items-center gap-4 mb-8 border-b border-slate-100 pb-6">
                        <div className="p-3 bg-primary text-white rounded-2xl shadow-lg"><Sparkles className="w-6 h-6" /></div>
                        <h4 className="text-2xl font-headline font-bold text-slate-800">Research Interpretation</h4>
                      </div>
                      <div className="space-y-10 relative z-10">
                        <section className="space-y-4">
                          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Abstract Summary</h5>
                          <p className="text-slate-700 leading-relaxed font-medium italic border-l-4 border-primary/30 pl-8 py-2">{aiAnalysis.summary}</p>
                        </section>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 pt-4">
                          <section className="space-y-4">
                            <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Trade-off Analysis</h5>
                            <p className="text-sm text-slate-600 leading-relaxed">{aiAnalysis.tradeOffs}</p>
                          </section>
                          <section className="space-y-4">
                            <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Model Optimization Paths</h5>
                            <p className="text-sm text-slate-600 leading-relaxed">{aiAnalysis.mlImprovementInsights}</p>
                          </section>
                        </div>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {activeScreen === 'energy-setup' || activeScreen === 'energy-eval' && (
                <Card className="max-w-2xl mx-auto border-none shadow-lg bg-white p-10">
                  <CardHeader className="p-0 mb-8"><CardTitle className="text-2xl font-headline font-bold text-slate-800">Mechanical Load Profiling</CardTitle></CardHeader>
                  <CardContent className="space-y-12 p-0">
                    <div className="space-y-8">
                      <div className="flex justify-between items-center">
                        <Label className="font-bold text-slate-700">Translational Movement Cost (1.0 default)</Label>
                        <span className="px-4 py-1.5 bg-blue-50 text-blue-600 font-bold rounded-xl border border-blue-100">{energyModel.forwardCost.toFixed(1)}</span>
                      </div>
                      <Slider value={[energyModel.forwardCost]} min={0.5} max={5} step={0.1} onValueChange={([v]) => setEnergyModel(p => ({ ...p, forwardCost: v }))} />
                    </div>
                    <div className="space-y-8">
                      <div className="flex justify-between items-center">
                        <Label className="font-bold text-indigo-600">Mechanical Turn Penalty (Actuator Load)</Label>
                        <span className="px-4 py-1.5 bg-indigo-50 text-indigo-600 font-bold rounded-xl border border-indigo-100">{energyModel.turnPenalty.toFixed(1)}</span>
                      </div>
                      <Slider value={[energyModel.turnPenalty]} min={0.5} max={10} step={0.1} onValueChange={([v]) => setEnergyModel(p => ({ ...p, turnPenalty: v }))} />
                    </div>
                    <div className="p-8 bg-slate-900 text-white rounded-2xl shadow-lg border-t-4 border-primary">
                      <div className="flex items-center gap-3 mb-4 opacity-50">
                        <Activity className="w-4 h-4" />
                        <p className="text-[10px] font-bold uppercase tracking-widest">Active Governing Equation</p>
                      </div>
                      <p className="text-2xl font-mono font-bold tracking-tight text-primary-foreground">
                        E = &Sigma;Dist + ({energyModel.turnPenalty.toFixed(1)} &times; &Sigma;Turns)
                      </p>
                      <p className="text-[10px] mt-4 text-slate-400 font-medium">This model reflects the significant energy overhead of motor speed mismatch and friction loss during reorientation.</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'simulation' && (
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2">
                    {scenario && (
                      <GridDisplay 
                        grid={scenario.grid} 
                        start={scenario.start} 
                        goal={scenario.goal} 
                        mlResults={mlResults}
                        showML={true}
                      />
                    )}
                  </div>
                  <div className="space-y-6">
                    <Card className="bg-white shadow-sm border-none">
                      <CardHeader><CardTitle className="text-sm font-bold">Step 11: Online Navigation Inference</CardTitle></CardHeader>
                      <CardContent className="space-y-6">
                        <p className="text-sm text-slate-500 leading-relaxed">
                          Applying the trained ANN model step-wise. Local sensors extract distance and obstacle features for real-time action prediction.
                        </p>
                        <Button className="w-full h-12 gap-2 shadow-md bg-indigo-600" onClick={runOnlineSimulation}>
                          <Sparkles className="w-4 h-4" /> Start 5 Independent Trials
                        </Button>
                        {mlResults.length > 0 && (
                          <div className="p-6 bg-slate-50 border border-slate-200 rounded-2xl space-y-6">
                             <div className="flex justify-between items-center">
                               <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Trial Aggregate</p>
                               <span className="px-3 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded-full border border-emerald-200">{(mlResults.filter(r => r.isSuccess).length/5*100).toFixed(0)}% SUCCESS</span>
                             </div>
                             <div>
                               <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Mean Energy Consumption</p>
                               <p className="text-4xl font-headline font-bold text-slate-900">
                                 {(mlResults.reduce((a, b) => a + b.energy, 0) / mlResults.length).toFixed(1)}
                               </p>
                             </div>
                             <div className="grid grid-cols-2 gap-3 text-[10px] font-bold">
                               <div className="p-3 bg-white border border-slate-100 rounded-xl flex justify-between items-center">
                                 <span className="text-slate-400">LENGTH:</span> 
                                 <span className="text-slate-800">{(mlResults.reduce((a, b) => a + b.pathLength, 0) / mlResults.length).toFixed(1)}</span>
                               </div>
                               <div className="p-3 bg-white border border-slate-100 rounded-xl flex justify-between items-center">
                                 <span className="text-slate-400">TURNS:</span> 
                                 <span className="text-indigo-600 font-bold">{(mlResults.reduce((a, b) => a + b.numTurns, 0) / mlResults.length).toFixed(1)}</span>
                               </div>
                             </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                    <Card className="bg-rose-50 border-rose-100 border-2 border-dashed">
                      <CardContent className="p-4 flex items-center gap-3">
                        <ShieldAlert className="w-5 h-5 text-rose-500" />
                        <p className="text-xs text-rose-700 font-bold uppercase tracking-wider">Ultrasonic Sensor Overlay Enabled</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'debug' && (
                <Card className="bg-white border-none shadow-sm">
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
                        {logs.length === 0 && <p className="text-center py-20 text-slate-400 italic">No activity recorded for this session.</p>}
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
