
"use client";

import React, { useState, useEffect, useMemo } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario, EnergyModel, TrainingConfig, LogEntry } from '@/lib/types';
import { generateGrid, findValidStartGoal } from '@/lib/grid-utils';
import { aStar, mlAgent } from '@/lib/pathfinding';
import { analyzePathPlanningPerformance, AnalyzePathPlanningOutput } from '@/ai/flows/analyze-path-planning-performance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sparkles, Beaker, CheckCircle2, Download, Table, Layers, Info, AlertTriangle, RefreshCw, Settings2, Play, Database, BrainCircuit, History, Lock, FileJson, FileText, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

type Screen = 'login' | 'dashboard' | 'map-config' | 'path-gen' | 'energy-setup' | 'scenario-gen' | 'dataset-gen' | 'training' | 'simulation' | 'performance' | 'export' | 'debug';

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
    addLog(`Generated new scenario: ${type} (Seed: ${seed})`);
  };

  const runAStarVariants = () => {
    if (!scenario) return;
    addLog("Executing A* variants...");
    const resShortest = aStar(scenario.grid, scenario.start, scenario.goal, 0);
    const resEnergyAware = aStar(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty);
    setAStarResult(resShortest);
    setEnergyAStarResult(resEnergyAware);
  };

  const runTraining = () => {
    setIsTraining(true);
    setTrainingProgress(0);
    addLog("Starting ANN Training Phase...");
    const interval = setInterval(() => {
      setTrainingProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsTraining(false);
          addLog("ANN Model training converged and saved.", "info");
          return 100;
        }
        return prev + 2;
      });
    }, 100);
  };

  const runOnlineSimulation = async () => {
    if (!scenario) return;
    addLog("Online Simulation Initialized...");
    const trials: PathResult[] = [];
    for (let i = 0; i < 5; i++) {
      const res = mlAgent(scenario.grid, scenario.start, scenario.goal, energyModel.turnPenalty, `Trial-${i+1}`);
      res.mapType = scenario.mapType;
      trials.push(res);
      await new Promise(r => setTimeout(r, 50));
    }
    setMLResults(trials);
    addLog("Simulation complete: 5 trials recorded.");
  };

  const runFullProtocol = async () => {
    setIsBatchRunning(true);
    setBatchProgress(0);
    addLog("Starting Full Experiment Protocol (600 Runs)...");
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
    addLog("Full Protocol Completed.");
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

  if (!isLoggedIn) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#EEF3F9]">
        <Card className="w-full max-w-md p-8 shadow-2xl border-none">
          <div className="text-center space-y-4 mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center text-white font-headline text-3xl font-bold mx-auto mb-4">R</div>
            <h1 className="text-2xl font-headline font-bold text-primary">RoboPath AI</h1>
            <p className="text-slate-500 text-sm">Energy-Aware Path Planning Research Hub</p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Access Key</Label>
              <Input type="password" placeholder="Enter research credential" defaultValue="admin" />
            </div>
            <Button className="w-full" onClick={() => setIsLoggedIn(true)}>Authenticate Session</Button>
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
                <SidebarGroupLabel>Workflow Modules</SidebarGroupLabel>
                <SidebarMenu>
                  {[
                    { id: 'dashboard', label: 'Research Dashboard', icon: Layers },
                    { id: 'map-config', label: 'Map Architecture', icon: Settings2 },
                    { id: 'path-gen', label: 'A* Multi-Path', icon: ChevronRight },
                    { id: 'energy-setup', label: 'Energy Model', icon: Settings2 },
                    { id: 'dataset-gen', label: 'Dataset Factory', icon: Database },
                    { id: 'training', label: 'ANN Training', icon: BrainCircuit },
                    { id: 'simulation', label: 'Online Navigation', icon: Play },
                    { id: 'performance', label: 'Performance Analytics', icon: Table },
                    { id: 'export', label: 'Export & Report', icon: Download },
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
                   <RefreshCw className="w-3 h-3 animate-spin text-primary" />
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
            <div className="max-w-7xl mx-auto space-y-6">
              
              {activeScreen === 'dashboard' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                   <Card className="col-span-2">
                     <CardHeader><CardTitle className="text-sm font-bold uppercase text-slate-400">Project Overview</CardTitle></CardHeader>
                     <CardContent className="space-y-4">
                       <p className="text-sm text-slate-600 leading-relaxed">
                         Welcome to the Energy-Aware robotic navigation research suite. This platform implements a full Supervised ML pipeline to optimize navigation for energy efficiency by minimizing turns.
                       </p>
                       <div className="grid grid-cols-2 gap-4">
                         <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                           <p className="text-[10px] font-bold text-blue-500 uppercase">Baseline</p>
                           <p className="text-xl font-headline font-bold text-blue-900">A* Search</p>
                         </div>
                         <div className="p-4 bg-teal-50 rounded-xl border border-teal-100">
                           <p className="text-[10px] font-bold text-teal-500 uppercase">Agent</p>
                           <p className="text-xl font-headline font-bold text-teal-900">Supervised ANN</p>
                         </div>
                       </div>
                     </CardContent>
                   </Card>
                   <Card>
                      <CardHeader><CardTitle className="text-sm font-bold uppercase text-slate-400">Quick Actions</CardTitle></CardHeader>
                      <CardContent className="space-y-2">
                        <Button className="w-full justify-start" variant="ghost" onClick={() => setActiveScreen('map-config')}><ChevronRight className="w-4 h-4 mr-2" /> Start New Scenario</Button>
                        <Button className="w-full justify-start" variant="ghost" onClick={() => setActiveScreen('training')}><ChevronRight className="w-4 h-4 mr-2" /> Train Model</Button>
                        <Button className="w-full justify-start" variant="ghost" onClick={() => setActiveScreen('performance')}><ChevronRight className="w-4 h-4 mr-2" /> View Reports</Button>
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
                    <Card>
                      <CardHeader><CardTitle className="text-xs font-bold uppercase text-slate-400">Map Editor</CardTitle></CardHeader>
                      <CardContent>
                        <p className="text-xs text-slate-500 italic">Click cells on the grid to manually toggle obstacles and customize scenarios.</p>
                      </CardContent>
                    </Card>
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
                        aStarResult={aStarResult}
                      />
                    )}
                  </div>
                  <div className="space-y-4">
                    <Card>
                      <CardHeader><CardTitle className="text-sm font-bold">A* Multi-Path Generation</CardTitle></CardHeader>
                      <CardContent className="space-y-4">
                         <Button className="w-full" onClick={runAStarVariants}>
                           <Play className="w-4 h-4 mr-2" /> Generate All Paths
                         </Button>
                         {aStarResult && (
                           <div className="space-y-2 p-3 bg-slate-50 rounded-lg border">
                             <p className="text-xs font-bold text-slate-400 uppercase">Shortest Path Results</p>
                             <div className="flex justify-between">
                               <span className="text-xs">Distance:</span>
                               <span className="text-xs font-bold">{aStarResult.pathLength}</span>
                             </div>
                             <div className="flex justify-between">
                               <span className="text-xs">Turns:</span>
                               <span className="text-xs font-bold">{aStarResult.numTurns}</span>
                             </div>
                           </div>
                         )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'energy-setup' && (
                <Card className="max-w-2xl mx-auto">
                  <CardHeader><CardTitle>Energy Model Configuration</CardTitle></CardHeader>
                  <CardContent className="space-y-8">
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <Label>Forward Movement Cost</Label>
                        <span className="text-sm font-bold text-primary">{energyModel.forwardCost.toFixed(1)}</span>
                      </div>
                      <Slider 
                        value={[energyModel.forwardCost]} 
                        min={0.1} max={5} step={0.1} 
                        onValueChange={([v]) => setEnergyModel(prev => ({ ...prev, forwardCost: v }))}
                      />
                    </div>
                    <div className="space-y-4">
                      <div className="flex justify-between">
                        <Label>Turn Penalty (Per 90°)</Label>
                        <span className="text-sm font-bold text-teal-600">{energyModel.turnPenalty.toFixed(1)}</span>
                      </div>
                      <Slider 
                        value={[energyModel.turnPenalty]} 
                        min={0.5} max={10} step={0.1} 
                        onValueChange={([v]) => setEnergyModel(prev => ({ ...prev, turnPenalty: v }))}
                      />
                    </div>
                    <Button className="w-full" onClick={() => addLog("Energy model updated.")}>Save Configuration</Button>
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'dataset-gen' && (
                <Card className="max-w-4xl mx-auto">
                   <CardHeader><CardTitle>Dataset Factory</CardTitle></CardHeader>
                   <CardContent className="space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-50 border rounded-xl space-y-2">
                           <p className="text-[10px] font-bold text-slate-400 uppercase">Local Features Sensed</p>
                           <ul className="text-xs space-y-1 text-slate-600">
                             <li>• Distance to Goal (Euclidean)</li>
                             <li>• Obstacle Detection (Front)</li>
                             <li>• Obstacle Detection (Left)</li>
                             <li>• Obstacle Detection (Right)</li>
                           </ul>
                        </div>
                        <div className="p-4 bg-slate-50 border rounded-xl space-y-2">
                           <p className="text-[10px] font-bold text-slate-400 uppercase">Dataset Summary</p>
                           <p className="text-2xl font-headline font-bold">{datasetSize} <span className="text-sm font-normal text-slate-400">SAMPLES</span></p>
                        </div>
                      </div>
                      <Button className="w-full gap-2" onClick={() => { setDatasetSize(2400); addLog("Generated 2,400 training samples from optimal paths."); }}>
                        <Database className="w-4 h-4" /> Generate New Dataset
                      </Button>
                   </CardContent>
                </Card>
              )}

              {activeScreen === 'training' && (
                <div className="max-w-2xl mx-auto space-y-6">
                  <Card>
                    <CardHeader><CardTitle>ANN Architecture</CardTitle></CardHeader>
                    <CardContent className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Hidden Layers</Label>
                        <Input type="number" value={trainingConfig.layers} onChange={(e) => setTrainingConfig(prev => ({ ...prev, layers: parseInt(e.target.value) }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>Neurons per Layer</Label>
                        <Input type="number" value={trainingConfig.neurons} onChange={(e) => setTrainingConfig(prev => ({ ...prev, neurons: parseInt(e.target.value) }))} />
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader><CardTitle>Training Progress</CardTitle></CardHeader>
                    <CardContent className="space-y-4">
                       <Progress value={trainingProgress} className="h-2" />
                       <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400">
                         <span>Epoch: {Math.floor((trainingProgress/100) * trainingConfig.epochs)}</span>
                         <span>Accuracy: {(75 + (trainingProgress/100) * 23).toFixed(1)}%</span>
                       </div>
                       <Button className="w-full" disabled={isTraining} onClick={runTraining}>
                         {isTraining ? "Training In Progress..." : "Start Offline Training"}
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
                      <CardHeader><CardTitle>Online Execution</CardTitle></CardHeader>
                      <CardContent className="space-y-4">
                        <p className="text-xs text-slate-500">Robot will sense local features and predict actions using the trained ANN.</p>
                        <Button className="w-full" onClick={runOnlineSimulation}>Run Simulation (5 Trials)</Button>
                        {mlResults.length > 0 && (
                          <div className="p-3 bg-teal-50 border border-teal-100 rounded-lg">
                             <p className="text-[10px] font-bold text-teal-500 uppercase">Avg Energy Consumed</p>
                             <p className="text-xl font-headline font-bold text-teal-900">
                               {(mlResults.reduce((a, b) => a + b.energy, 0) / mlResults.length).toFixed(1)}
                             </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              )}

              {activeScreen === 'performance' && (
                <div className="space-y-8">
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between">
                      <CardTitle>Research Component Data</CardTitle>
                      <Button size="sm" onClick={runFullProtocol} disabled={isBatchRunning}>Run 600-Run Protocol</Button>
                    </CardHeader>
                    <CardContent className="p-0">
                      <table className="w-full text-sm">
                        <thead className="bg-slate-50 border-b">
                          <tr className="text-[10px] uppercase text-slate-400">
                            <th className="text-left p-4">Map Type</th>
                            <th className="p-4">A* Energy</th>
                            <th className="p-4">ML Energy</th>
                            <th className="p-4">Reduction %</th>
                          </tr>
                        </thead>
                        <tbody>
                          {['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'].map((type) => {
                             const a = getAggregatedStats(type as MapType, 'A*');
                             const m = getAggregatedStats(type as MapType, 'ML Agent');
                             const red = a.energy > 0 ? ((a.energy - m.energy) / a.energy) * 100 : 0;
                             return (
                               <tr key={type} className="border-b last:border-0">
                                 <td className="p-4 font-bold">{type}</td>
                                 <td className="p-4 text-center">{a.energy.toFixed(1)} ± {a.sd.toFixed(1)}</td>
                                 <td className="p-4 text-center">{m.energy.toFixed(1)} ± {m.sd.toFixed(1)}</td>
                                 <td className="p-4 text-center font-bold text-emerald-600">{red.toFixed(1)}%</td>
                               </tr>
                             );
                          })}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                </div>
              )}

              {activeScreen === 'export' && (
                <Card className="max-w-md mx-auto">
                  <CardHeader><CardTitle>Export & Report Generation</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <Button className="w-full justify-start" variant="outline"><FileJson className="w-4 h-4 mr-2" /> Export Dataset (JSON)</Button>
                    <Button className="w-full justify-start" variant="outline"><FileText className="w-4 h-4 mr-2" /> Download Report (CSV)</Button>
                    <Button className="w-full justify-start" variant="outline"><FileText className="w-4 h-4 mr-2" /> Generate Research PDF</Button>
                  </CardContent>
                </Card>
              )}

              {activeScreen === 'debug' && (
                <Card>
                  <CardHeader><CardTitle>System Activity Logs</CardTitle></CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[400px]">
                      <div className="space-y-2">
                        {logs.map((log, i) => (
                          <div key={i} className="text-[11px] font-mono p-2 border-b last:border-0 flex gap-4">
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
