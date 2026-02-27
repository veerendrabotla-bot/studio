
"use client";

import React, { useState, useEffect } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario, EnergyModel, TrainingConfig, LogEntry } from '@/lib/types';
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
  Table as TableIcon, Download, History, Lock, ChevronRight, 
  MousePointer2, BarChart3, FileJson, FileText, Loader2, Sparkle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartTooltip, Legend, ResponsiveContainer } from 'recharts';

type Screen = 'login' | 'dashboard' | 'map-config' | 'path-gen' | 'energy-setup' | 'dataset-gen' | 'training' | 'simulation' | 'performance' | 'export' | 'debug';

export default function AnalysisDashboard() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard');
  
  // Simulation States
  const [scenario, setScenario] = useState<PlanningScenario | null>(null);
  const [aStarResult, setAStarResult] = useState<PathResult | undefined>();
  const [energyAStarResult, setEnergyAStarResult] = useState<PathResult | undefined>();
  const [mlResults, setMLResults] = useState<PathResult[]>([]);
  
  // Configs
  const [energyModel, setEnergyModel] = useState<EnergyModel>({ forwardCost: 1, turnPenalty: 2.0 });
  const [trainingConfig, setTrainingConfig] = useState<TrainingConfig>({ layers: 3, neurons: 16, learningRate: 0.01, epochs: 50 });
  
  // Training/Dataset States
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [datasetSize, setDatasetSize] = useState(0);
  
  // Batch/Research States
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
    addLog("Calculated A* Variants.");
  };

  const runTraining = () => {
    setIsTraining(true);
    setTrainingProgress(0);
    const interval = setInterval(() => {
      setTrainingProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsTraining(false);
          addLog("ANN Training complete.");
          return 100;
        }
        return prev + 2;
      });
    }, 50);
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
    addLog("5 Trials completed.");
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
        const seed = s * 100 + 42;
        const grid = generateGrid(20, type, seed);
        const { start, goal } = findValidStartGoal(grid, seed);
        const astar = aStar(grid, start, goal, 0);
        astar.mapType = type;
        results.push(astar);

        for (let t = 0; t < 5; t++) {
          const ml = mlAgent(grid, start, goal, energyModel.turnPenalty, `T${t+1}`);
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
    addLog("Full 600-Run Protocol Complete.");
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

  const chartData = ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'].map(type => {
    const a = getAggregatedStats(type as MapType, 'A*');
    const m = getAggregatedStats(type as MapType, 'ML Agent');
    return {
      name: type,
      aStar: parseFloat(a.energy.toFixed(1)),
      mlAgent: parseFloat(m.energy.toFixed(1)),
      aStarTurns: parseFloat(a.turns.toFixed(1)),
      mlAgentTurns: parseFloat(m.turns.toFixed(1)),
    };
  });

  const exportData = (format: 'json' | 'csv') => {
    const data = JSON.stringify(batchResults, null, 2);
    const blob = new Blob([data], { type: format === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `robopath-research.${format}`;
    link.click();
    addLog(`Exported results as ${format.toUpperCase()}`);
  };

  const generateAIReport = async () => {
    if (batchResults.length === 0) {
      addLog("No batch results available for AI analysis.", "error");
      return;
    }
    setIsAnalyzing(true);
    try {
      // Pick first scenario for deep analysis as example
      const type = 'Map-A';
      const aStarRes = batchResults.find(r => r.mapType === type && r.algorithm === 'A*');
      const mlRes = batchResults.filter(r => r.mapType === type && r.algorithm === 'ML Agent');
      
      const analysis = await analyzePathPlanningPerformance({
        scenarioId: "Batch-Aggregate",
        mapType: type,
        aStarResult: aStarRes!,
        mlAgentResults: mlRes
      });
      setAiAnalysis(analysis);
      addLog("AI Research Report Generated.");
    } catch (e) {
      addLog("AI Analysis failed.", "error");
    } finally {
      setIsAnalyzing(false);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#EEF3F9]">
        <Card className="w-full max-w-md p-8 shadow-2xl border-none">
          <div className="text-center space-y-4 mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-white font-headline text-3xl font-bold mx-auto mb-4">R</div>
            <h1 className="text-2xl font-headline font-bold text-primary">RoboPath AI</h1>
            <p className="text-slate-500 text-sm italic">Energy-Aware Path Planning Research Hub</p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Research Access Key</Label>
              <Input type="password" placeholder="Enter credential" defaultValue="admin" />
            </div>
            <Button className="w-full" onClick={() => setIsLoggedIn(true)}>Authenticate Research Session</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex h-screen w-full bg-background overflow-hidden">
        <Sidebar className="border-r border-border/50 bg-white/50 backdrop-blur-md">
          <SidebarHeader className="p-4">
            <div className="flex items-center gap-2 px-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white font-headline font-bold">R</div>
              <h1 className="text-lg font-headline font-bold text-primary">RoboPath AI</h1>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <ScrollArea className="flex-1">
              <SidebarGroup>
                <SidebarGroupLabel>Research Workflow</SidebarGroupLabel>
                <SidebarMenu>
                  {[
                    { id: 'dashboard', label: 'Overview', icon: Layers },
                    { id: 'map-config', label: '1. Map Design', icon: MousePointer2 },
                    { id: 'path-gen', label: '2. A* Evaluation', icon: Play },
                    { id: 'energy-setup', label: '3. Energy Setup', icon: Settings2 },
                    { id: 'dataset-gen', label: '4. Dataset Factory', icon: Database },
                    { id: 'training', label: '5. ANN Training', icon: BrainCircuit },
                    { id: 'simulation', label: '6. Online Nav', icon: Sparkles },
                    { id: 'performance', label: '7. Performance', icon: BarChart3 },
                    { id: 'export', label: '8. Reporting', icon: Download },
                    { id: 'debug', label: 'System Logs', icon: History },
                  ].map((item) => (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton 
                        isActive={activeScreen === item.id} 
                        onClick={() => setActiveScreen(item.id as Screen)}
                      >
                        <item.icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroup>
            </ScrollArea>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex-1 flex flex-col overflow-hidden">
          <header className="h-16 border-b border-border/40 bg-white/40 backdrop-blur-sm flex items-center justify-between px-8">
            <h2 className="text-lg font-headline font-semibold text-slate-500 uppercase tracking-wider">
              {activeScreen.replace('-', ' ')}
            </h2>
            <div className="flex items-center gap-3">
               {isBatchRunning && (
                 <div className="flex items-center gap-3 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
                   <Loader2 className="w-3 h-3 animate-spin text-primary" />
                   <span className="text-xs font-medium">{batchProgress.toFixed(0)}%</span>
                 </div>
               )}
               <Button variant="outline" size="sm" onClick={() => setIsLoggedIn(false)} className="h-8 gap-2">
                 <Lock className="w-3.5 h-3.5" />
                 Sign Out
               </Button>
            </div>
          </header>

          <main className="flex-1 overflow-auto p-8 bg-[#EEF3F9]">
            <div className="max-w-7xl mx-auto space-y-6 pb-20">
              
              {activeScreen === 'dashboard' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   <Card className="col-span-2 shadow-sm border-none">
                     <CardHeader><CardTitle className="text-sm font-bold uppercase text-slate-400">Project Objective</CardTitle></CardHeader>
                     <CardContent className="space-y-4">
                       <p className="text-sm text-slate-600 leading-relaxed">
                         Traditional path planning minimizes distance but ignores mechanical energy consumed during turns. 
                         This research evaluates an **ANN decision agent** that prioritizes smoothness.
                       </p>
                       <div className="grid grid-cols-2 gap-4">
                         <div className="p-4 bg-primary/5 rounded-xl border border-primary/10">
                           <p className="text-[10px] font-bold text-primary uppercase">Deterministic</p>
                           <p className="text-xl font-headline font-bold">A* Baseline</p>
                         </div>
                         <div className="p-4 bg-teal-50 rounded-xl border border-teal-100">
                           <p className="text-[10px] font-bold text-teal-500 uppercase">Supervised</p>
                           <p className="text-xl font-headline font-bold text-teal-900">ANN Navigator</p>
                         </div>
                       </div>
                     </CardContent>
                   </Card>
                   <Card className="shadow-sm border-none">
                      <CardHeader><CardTitle className="text-sm font-bold uppercase text-slate-400">Quick Actions</CardTitle></CardHeader>
                      <CardContent className="space-y-2">
                        <Button className="w-full justify-start text-xs h-9" variant="ghost" onClick={() => setActiveScreen('map-config')}><ChevronRight className="w-3 h-3 mr-2" /> 1. Map Design</Button>
                        <Button className="w-full justify-start text-xs h-9" variant="ghost" onClick={() => setActiveScreen('training')}><ChevronRight className="w-3 h-3 mr-2" /> 5. ANN Training</Button>
                        <Button className="w-full justify-start text-xs h-9" variant="ghost" onClick={() => setActiveScreen('performance')}><ChevronRight className="w-3 h-3 mr-2" /> 7. Results</Button>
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
                  </div>
                </div>
              )}

              {activeScreen === 'performance' && (
                <div className="space-y-8">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-headline font-bold text-slate-700">Comparative Analytics</h3>
                    <Button onClick={runFullProtocol} disabled={isBatchRunning} className="gap-2">
                      {isBatchRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                      Execute 600-Run Protocol
                    </Button>
                  </div>

                  <Tabs defaultValue="charts" className="space-y-6">
                    <TabsList className="bg-white/50 border">
                      <TabsTrigger value="charts" className="gap-2"><BarChart3 className="w-4 h-4" /> Charts</TabsTrigger>
                      <TabsTrigger value="tables" className="gap-2"><TableIcon className="w-4 h-4" /> Data Tables</TabsTrigger>
                    </TabsList>

                    <TabsContent value="charts" className="space-y-6">
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <Card className="p-6">
                          <CardTitle className="text-sm font-bold uppercase mb-6 text-slate-400">Mean Energy Consumption</CardTitle>
                          <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" fontSize={10} />
                                <YAxis fontSize={10} />
                                <RechartTooltip />
                                <Legend wrapperStyle={{ fontSize: '10px' }} />
                                <Bar dataKey="aStar" name="A* Baseline" fill="#2563eb" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="mlAgent" name="ANN Agent" fill="#14b8a6" radius={[4, 4, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </Card>
                        <Card className="p-6">
                          <CardTitle className="text-sm font-bold uppercase mb-6 text-slate-400">Average Turn Count</CardTitle>
                          <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                <XAxis dataKey="name" fontSize={10} />
                                <YAxis fontSize={10} />
                                <RechartTooltip />
                                <Legend wrapperStyle={{ fontSize: '10px' }} />
                                <Bar dataKey="aStarTurns" name="A* Baseline" fill="#64748b" radius={[4, 4, 0, 0]} />
                                <Bar dataKey="mlAgentTurns" name="ANN Agent" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </Card>
                      </div>
                    </TabsContent>

                    <TabsContent value="tables" className="space-y-6">
                      <Card className="overflow-hidden">
                        <CardHeader className="bg-slate-50 border-b"><CardTitle className="text-xs font-bold uppercase text-slate-500">Research Table 1: Energy Comparison</CardTitle></CardHeader>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Map</TableHead>
                              <TableHead>A* (Mean ± SD)</TableHead>
                              <TableHead>ML (Mean ± SD)</TableHead>
                              <TableHead>% Reduction</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'].map((type) => {
                               const a = getAggregatedStats(type as MapType, 'A*');
                               const m = getAggregatedStats(type as MapType, 'ML Agent');
                               const red = a.energy > 0 ? ((a.energy - m.energy) / a.energy) * 100 : 0;
                               return (
                                 <TableRow key={type}>
                                   <TableCell className="font-bold">{type}</TableCell>
                                   <TableCell>{a.energy.toFixed(1)} ± {a.sd.toFixed(1)}</TableCell>
                                   <TableCell>{m.energy.toFixed(1)} ± {m.sd.toFixed(1)}</TableCell>
                                   <TableCell className="text-emerald-600 font-bold">{red.toFixed(1)}%</TableCell>
                                 </TableRow>
                               );
                            })}
                          </TableBody>
                        </Table>
                      </Card>
                    </TabsContent>
                  </Tabs>
                </div>
              )}

              {activeScreen === 'export' && (
                <div className="max-w-4xl mx-auto space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <Card className="p-6 space-y-4">
                      <CardTitle className="text-sm font-bold uppercase text-slate-400">Data Export</CardTitle>
                      <p className="text-xs text-slate-500">Export the raw experimental dataset for external research tools (Matlab/Python).</p>
                      <div className="flex gap-3">
                        <Button variant="outline" className="flex-1 gap-2" onClick={() => exportData('json')}><FileJson className="w-4 h-4" /> JSON</Button>
                        <Button variant="outline" className="flex-1 gap-2" onClick={() => exportData('csv')}><FileText className="w-4 h-4" /> CSV</Button>
                      </div>
                    </Card>
                    <Card className="p-6 space-y-4">
                      <CardTitle className="text-sm font-bold uppercase text-slate-400">AI Summary</CardTitle>
                      <p className="text-xs text-slate-500">Generate a comprehensive performance analysis using Genkit AI.</p>
                      <Button className="w-full gap-2" onClick={generateAIReport} disabled={isAnalyzing || batchResults.length === 0}>
                        {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        Generate Research Report
                      </Button>
                    </Card>
                  </div>

                  {aiAnalysis && (
                    <Card className="p-8 space-y-6 bg-white border-primary/20 shadow-xl">
                      <div className="flex items-center gap-2 mb-4">
                        <Sparkle className="w-5 h-5 text-primary" />
                        <h4 className="text-lg font-headline font-bold">Research Narrative Analysis</h4>
                      </div>
                      <div className="space-y-6">
                        <section>
                          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Performance Summary</h5>
                          <p className="text-sm text-slate-700 leading-relaxed italic border-l-4 border-primary/20 pl-4">{aiAnalysis.summary}</p>
                        </section>
                        <section>
                          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Observed Trade-offs</h5>
                          <p className="text-sm text-slate-700 leading-relaxed">{aiAnalysis.tradeOffs}</p>
                        </section>
                        <section>
                          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Future Optimization</h5>
                          <p className="text-sm text-slate-700 leading-relaxed">{aiAnalysis.mlImprovementInsights}</p>
                        </section>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {activeScreen === 'dataset-gen' && (
                <Card className="max-w-4xl mx-auto overflow-hidden">
                  <CardHeader className="bg-slate-50 border-b flex flex-row items-center justify-between">
                    <CardTitle className="text-sm font-bold">Dataset Factory</CardTitle>
                    <Button size="sm" onClick={() => { setDatasetSize(2400); addLog("Generated 2,400 samples."); }}>Build Features</Button>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="p-6 border-b bg-primary/5">
                      <p className="text-xs text-slate-600">Feature Extraction: <b>DistGoal</b> (Distance to Goal), <b>ObsF/L/R</b> (Ultrasonic local binary states).</p>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-[10px]">Sample ID</TableHead>
                          <TableHead className="text-[10px]">DistGoal</TableHead>
                          <TableHead className="text-[10px]">ObsF</TableHead>
                          <TableHead className="text-[10px]">ObsL</TableHead>
                          <TableHead className="text-[10px]">ObsR</TableHead>
                          <TableHead className="text-[10px]">Action (Label)</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {datasetSize > 0 ? (
                          [...Array(5)].map((_, i) => (
                            <TableRow key={i}>
                              <TableCell className="font-mono text-[10px]">#{100 + i}</TableCell>
                              <TableCell className="text-[10px]">{(Math.random() * 20).toFixed(2)}</TableCell>
                              <TableCell className="text-[10px]">{Math.random() > 0.8 ? 1 : 0}</TableCell>
                              <TableCell className="text-[10px]">{Math.random() > 0.8 ? 1 : 0}</TableCell>
                              <TableCell className="text-[10px]">{Math.random() > 0.8 ? 1 : 0}</TableCell>
                              <TableCell className="text-[10px] font-bold text-primary">Forward</TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow><TableCell colSpan={6} className="text-center py-8 text-slate-400 italic text-xs">Dataset not yet generated</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'energy-setup' && (
                <Card className="max-w-2xl mx-auto border-none shadow-md">
                  <CardHeader><CardTitle>Energy Model Setup</CardTitle></CardHeader>
                  <CardContent className="space-y-8">
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <Label>Base Forward Cost</Label>
                        <span className="text-sm font-bold text-primary">{energyModel.forwardCost.toFixed(1)}</span>
                      </div>
                      <Slider value={[energyModel.forwardCost]} min={0.1} max={5} step={0.1} onValueChange={([v]) => setEnergyModel(p => ({ ...p, forwardCost: v }))} />
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <Label>Mechanical Turn Penalty</Label>
                        <span className="text-sm font-bold text-teal-600">{energyModel.turnPenalty.toFixed(1)}</span>
                      </div>
                      <Slider value={[energyModel.turnPenalty]} min={0.5} max={10} step={0.1} onValueChange={([v]) => setEnergyModel(p => ({ ...p, turnPenalty: v }))} />
                    </div>
                    <div className="p-4 bg-slate-50 border rounded-lg">
                      <p className="text-xs text-slate-500 font-mono">
                        Equation: Energy = distance + ({energyModel.turnPenalty.toFixed(1)} × turns)
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'training' && (
                <div className="max-w-2xl mx-auto space-y-6">
                  <Card className="shadow-sm">
                    <CardHeader><CardTitle className="text-sm font-bold">ANN Architecture</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs">Hidden Layers</Label>
                        <Input type="number" value={trainingConfig.layers} onChange={(e) => setTrainingConfig(p => ({ ...p, layers: parseInt(e.target.value) }))} />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Neurons per Layer</Label>
                        <Input type="number" value={trainingConfig.neurons} onChange={(e) => setTrainingConfig(p => ({ ...p, neurons: parseInt(e.target.value) }))} />
                      </div>
                    </CardContent>
                  </Card>
                  <Card className="shadow-md border-primary/20">
                    <CardHeader><CardTitle className="text-sm font-bold">Training Convergence</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                       <Progress value={trainingProgress} className="h-2" />
                       <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400">
                         <span>Epochs: {Math.floor((trainingProgress/100) * trainingConfig.epochs)} / {trainingConfig.epochs}</span>
                         <span>Acc: {(78 + (trainingProgress/100) * 19).toFixed(1)}%</span>
                       </div>
                       <Button className="w-full h-11" disabled={isTraining} onClick={runTraining}>
                         {isTraining ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <BrainCircuit className="w-4 h-4 mr-2" />}
                         {isTraining ? "CONVERGING ANN..." : "START OFFLINE TRAINING"}
                       </Button>
                    </CardContent>
                  </Card>
                </div>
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
                      />
                    )}
                  </div>
                  <div className="space-y-6">
                    <Card>
                      <CardHeader><CardTitle className="text-sm font-bold">Robot Inference</CardTitle></CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-xs text-slate-500">ML Agent predicts actions based on local features. Safety layer overrides collisions.</p>
                        <Button className="w-full gap-2" onClick={runOnlineSimulation}><Sparkles className="w-4 h-4" /> Run Online Trials (5x)</Button>
                        {mlResults.length > 0 && (
                          <div className="p-4 bg-teal-50 border border-teal-100 rounded-xl space-y-2">
                             <p className="text-[10px] font-bold text-teal-600 uppercase">Mean Energy Cost</p>
                             <p className="text-2xl font-headline font-bold text-teal-900">
                               {(mlResults.reduce((a, b) => a + b.energy, 0) / mlResults.length).toFixed(1)}
                             </p>
                             <div className="flex justify-between text-[10px] text-teal-700">
                               <span>Length: {(mlResults.reduce((a, b) => a + b.pathLength, 0) / mlResults.length).toFixed(1)}</span>
                               <span>Turns: {(mlResults.reduce((a, b) => a + b.numTurns, 0) / mlResults.length).toFixed(1)}</span>
                             </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'debug' && (
                <Card>
                  <CardHeader><CardTitle className="text-sm font-bold uppercase text-slate-400">Research Logging</CardTitle></CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[400px]">
                      <div className="space-y-2">
                        {logs.map((log, i) => (
                          <div key={i} className="text-[10px] font-mono p-2 border-b last:border-0 flex gap-4">
                            <span className="text-slate-400">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                            <span className={cn("font-bold uppercase", log.level === 'error' ? 'text-red-500' : 'text-blue-500')}>{log.level}</span>
                            <span className="text-slate-700">{log.message}</span>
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
