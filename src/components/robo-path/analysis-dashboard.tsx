
"use client";

import React, { useState, useEffect } from 'react';
import { SidebarProvider, SidebarInset, Sidebar, SidebarContent, SidebarHeader, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar';
import { GridDisplay } from './grid-display';
import { ScenarioControls } from './scenario-controls';
import { PathResult, MapType, PlanningScenario } from '@/lib/types';
import { generateGrid, findValidStartGoal } from '@/lib/grid-utils';
import { aStar, mlAgent } from '@/lib/pathfinding';
import { calculateStats } from '@/lib/stats-utils';
import { analyzePathPlanningPerformance, AnalyzePathPlanningOutput } from '@/ai/flows/analyze-path-planning-performance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Sparkles, Beaker, CheckCircle2, Download, Table, Layers, Info, AlertTriangle, RefreshCw } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

export default function AnalysisDashboard() {
  const [scenario, setScenario] = useState<PlanningScenario | null>(null);
  const [aStarResult, setAStarResult] = useState<PathResult | undefined>();
  const [mlResults, setMLResults] = useState<PathResult[]>([]);
  const [isPlanning, setIsPlanning] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AnalyzePathPlanningOutput | null>(null);
  const [activeTab, setActiveTab] = useState('simulation');
  const [activeMLTrial, setActiveMLTrial] = useState(0);
  
  const [batchResults, setBatchResults] = useState<PathResult[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);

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
    setMLResults([]);
    setAnalysis(null);
  };

  const runAStar = () => {
    if (!scenario) return;
    setIsPlanning(true);
    setTimeout(() => {
      const res = aStar(scenario.grid, scenario.start, scenario.goal);
      res.mapType = scenario.mapType;
      setAStarResult(res);
      setIsPlanning(false);
    }, 100);
  };

  const runMLTrials = async () => {
    if (!scenario) return;
    setIsPlanning(true);
    const trials: PathResult[] = [];
    for (let i = 0; i < 5; i++) {
      const res = mlAgent(scenario.grid, scenario.start, scenario.goal, `trial-${i+1}`);
      res.mapType = scenario.mapType;
      trials.push(res);
    }
    setMLResults(trials);
    setIsPlanning(false);

    if (aStarResult) {
      triggerAnalysis(aStarResult, trials);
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
        const seed = s * 100 + 42;
        const grid = generateGrid(20, type, seed);
        const { start, goal } = findValidStartGoal(grid, seed);
        
        const astar = aStar(grid, start, goal);
        astar.mapType = type;
        results.push(astar);

        for (let t = 0; t < 5; t++) {
          const ml = mlAgent(grid, start, goal, `T${t+1}`);
          ml.mapType = type;
          results.push(ml);
        }
        completed++;
        setBatchProgress((completed / totalScenarios) * 100);
        await new Promise(r => setTimeout(r, 0));
      }
    }
    setBatchResults(results);
    setIsBatchRunning(false);
    setActiveTab('results');
  };

  const triggerAnalysis = async (aStarRes: PathResult, mlRes: PathResult[]) => {
    if (!scenario) return;
    setIsAnalyzing(true);
    try {
      const result = await analyzePathPlanningPerformance({
        scenarioId: scenario.id,
        mapType: scenario.mapType,
        aStarResult: {
          energy: aStarRes.energy,
          pathLength: aStarRes.pathLength,
          numTurns: aStarRes.numTurns,
          isSuccess: aStarRes.isSuccess,
        },
        mlAgentResults: mlRes.map(m => ({
          trialId: m.trialId || 'unknown',
          energy: m.energy,
          pathLength: m.pathLength,
          numTurns: m.numTurns,
          isSuccess: m.isSuccess,
        })),
      });
      setAnalysis(result);
    } catch (error) {
      console.error("Analysis failed", error);
    } finally {
      setIsAnalyzing(false);
    }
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

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(batchResults.length > 0 ? batchResults : { aStarResult, mlResults }));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "experiment_results.json");
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const mapTypes: MapType[] = ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'];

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
            <SidebarGroup>
              <SidebarGroupLabel>Experiment Hub</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive={activeTab === 'simulation'} onClick={() => setActiveTab('simulation')}>
                    <Layers className="w-4 h-4" />
                    <span>Inference Engine</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive={activeTab === 'results'} onClick={() => setActiveTab('results')}>
                    <Table className="w-4 h-4" />
                    <span>Research Data</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive={activeTab === 'insights'} onClick={() => setActiveTab('insights')}>
                    <Sparkles className="w-4 h-4" />
                    <span>Expert Analysis</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>

        <SidebarInset className="flex-1 flex flex-col overflow-hidden">
          <header className="h-16 border-b border-border/40 bg-white/40 backdrop-blur-sm flex items-center justify-between px-8">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-headline font-semibold uppercase tracking-wider text-slate-500">
                {activeTab === 'simulation' ? 'Inference Engine' : activeTab === 'results' ? 'Research Component' : 'Performance Synthesis'}
              </h2>
            </div>
            <div className="flex items-center gap-3">
               {isBatchRunning && (
                 <div className="flex items-center gap-3 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
                   <RefreshCw className="w-3 h-3 animate-spin text-primary" />
                   <span className="text-xs font-medium">Batch Protocol: {batchProgress.toFixed(0)}%</span>
                   <Progress value={batchProgress} className="w-20 h-1" />
                 </div>
               )}
               <Button variant="outline" size="sm" onClick={handleExport} className="h-8 gap-2">
                 <Download className="w-3.5 h-3.5" />
                 Export JSON
               </Button>
            </div>
          </header>

          <main className="flex-1 overflow-auto p-8 bg-[#F8FAFC]">
            <div className="max-w-7xl mx-auto">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsContent value="simulation" className="m-0 space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 flex flex-col items-center gap-6">
                      {scenario && (
                        <GridDisplay 
                          grid={scenario.grid} 
                          start={scenario.start} 
                          goal={scenario.goal} 
                          aStarResult={aStarResult}
                          mlResults={mlResults}
                          activeMLIndex={activeMLTrial}
                        />
                      )}
                      
                      <div className="w-full max-w-[600px] grid grid-cols-2 gap-4">
                        <Card className="border-none shadow-sm bg-white">
                          <CardHeader className="py-3">
                            <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-blue-500" />
                              Baseline (A*)
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {aStarResult ? (
                              <div className="space-y-1">
                                <p className="text-2xl font-headline font-bold text-slate-800">{aStarResult.energy.toFixed(1)} <span className="text-xs font-normal text-slate-400">E-UNITS</span></p>
                                <p className="text-[10px] font-medium text-slate-500">{aStarResult.numTurns} TURNS • {aStarResult.pathLength} STEPS</p>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">Awaiting baseline...</p>
                            )}
                          </CardContent>
                        </Card>
                        <Card className="border-none shadow-sm bg-white">
                          <CardHeader className="py-3">
                            <CardTitle className="text-[10px] uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-teal-500" />
                              Supervised Agent (ML)
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {mlResults.length > 0 ? (
                              <div className="space-y-1">
                                <p className="text-2xl font-headline font-bold text-slate-800">{mlResults[activeMLTrial].energy.toFixed(1)} <span className="text-xs font-normal text-slate-400">E-UNITS</span></p>
                                <p className="text-[10px] font-medium text-slate-500">{mlResults[activeMLTrial].numTurns} TURNS • {mlResults[activeMLTrial].pathLength} STEPS</p>
                                <div className="flex gap-1 pt-3">
                                  {mlResults.map((_, i) => (
                                    <button 
                                      key={i} 
                                      onClick={() => setActiveMLTrial(i)}
                                      className={cn("h-1 flex-1 rounded-full transition-all", activeMLTrial === i ? "bg-teal-500" : "bg-teal-100")}
                                    />
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">Awaiting trials...</p>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <ScenarioControls 
                        onGenerate={handleGenerate}
                        onRunAStar={runAStar}
                        onRunMLTrials={runMLTrials}
                        onRunFullProtocol={runFullProtocol}
                        isGenerating={false}
                        isPlanning={isPlanning}
                      />
                      
                      <Card className="border-none shadow-sm bg-blue-50">
                        <CardContent className="pt-6">
                          <div className="flex gap-3">
                            <Info className="w-5 h-5 text-blue-600 shrink-0" />
                            <div className="space-y-1">
                              <h4 className="text-sm font-bold text-blue-900">Energy Model</h4>
                              <p className="text-xs text-blue-700 leading-relaxed">
                                Energy = Distance + (2.0 × Turns). Straight motion consumes 1 unit, while 90° turns consume a penalty of 2.0 units.
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="results" className="m-0 space-y-8">
                  <div className="grid grid-cols-1 gap-8">
                    {/* Table 1: Energy Consumption */}
                    <Card className="border-none shadow-md overflow-hidden bg-white">
                      <CardHeader className="border-b bg-slate-50/50">
                        <CardTitle className="text-sm font-headline font-bold flex items-center gap-2">
                          <Beaker className="w-4 h-4 text-primary" />
                          TABLE 1: ENERGY CONSUMPTION COMPARISON (MEAN ± SD)
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 border-b">
                            <tr className="text-slate-500 text-[11px] uppercase tracking-wider">
                              <th className="text-left p-4 font-bold">Map Type</th>
                              <th className="text-left p-4 font-bold">A* Energy (Mean ± SD)</th>
                              <th className="text-left p-4 font-bold">ML Energy (Mean ± SD)</th>
                              <th className="text-left p-4 font-bold">% Reduction</th>
                            </tr>
                          </thead>
                          <tbody>
                            {mapTypes.map(type => {
                              const a = getAggregatedStats(type, 'A*');
                              const m = getAggregatedStats(type, 'ML Agent');
                              const reduction = a.energy > 0 ? ((a.energy - m.energy) / a.energy) * 100 : 0;
                              return (
                                <tr key={type} className="border-b last:border-0 hover:bg-slate-50/50 transition-colors">
                                  <td className="p-4 font-bold text-slate-700">{type}</td>
                                  <td className="p-4 text-slate-600">{a.energy.toFixed(1)} ± {a.sd.toFixed(2)}</td>
                                  <td className="p-4 text-slate-600">{m.energy.toFixed(1)} ± {m.sd.toFixed(2)}</td>
                                  <td className="p-4 font-bold text-emerald-600">
                                    {reduction > 0 ? (
                                      <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {reduction.toFixed(1)}%</span>
                                    ) : '0.0%'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      {/* Table 2: Path Length */}
                      <Card className="border-none shadow-md bg-white">
                        <CardHeader className="border-b bg-slate-50/50">
                          <CardTitle className="text-xs font-headline font-bold text-slate-500 uppercase tracking-widest">Table 2: Path Length Comparison</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b">
                              <tr className="text-[10px] uppercase text-slate-400"><th className="text-left p-4">Map</th><th className="p-4">A* (Steps)</th><th className="p-4">ML (Steps)</th></tr>
                            </thead>
                            <tbody>
                              {mapTypes.map(t => (
                                <tr key={t} className="border-b last:border-0"><td className="p-4 font-medium">{t}</td><td className="p-4 text-center">{getAggregatedStats(t, 'A*').length.toFixed(1)}</td><td className="p-4 text-center">{getAggregatedStats(t, 'ML Agent').length.toFixed(1)}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>

                      {/* Table 3: Number of Turns */}
                      <Card className="border-none shadow-md bg-white">
                        <CardHeader className="border-b bg-slate-50/50">
                          <CardTitle className="text-xs font-headline font-bold text-slate-500 uppercase tracking-widest">Table 3: Number of Turns</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b">
                              <tr className="text-[10px] uppercase text-slate-400"><th className="text-left p-4">Map</th><th className="p-4">A* Turns</th><th className="p-4">ML Turns</th></tr>
                            </thead>
                            <tbody>
                              {mapTypes.map(t => (
                                <tr key={t} className="border-b last:border-0"><td className="p-4 font-medium">{t}</td><td className="p-4 text-center text-blue-600">{getAggregatedStats(t, 'A*').turns.toFixed(1)}</td><td className="p-4 text-center text-teal-600">{getAggregatedStats(t, 'ML Agent').turns.toFixed(1)}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>
                    </div>

                    {/* Table 4: Success Rate */}
                    <Card className="border-none shadow-md bg-white overflow-hidden">
                      <CardHeader className="border-b bg-slate-50/50">
                        <CardTitle className="text-xs font-headline font-bold text-slate-500 uppercase tracking-widest">Table 4: Reliability & Success Rate</CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 border-b">
                            <tr className="text-[10px] uppercase text-slate-400">
                              <th className="text-left p-4">Method</th>
                              {mapTypes.map(t => <th key={t} className="p-4">{t}</th>)}
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="border-b">
                              <td className="p-4 font-bold text-blue-600">A* Baseline</td>
                              {mapTypes.map(t => <td key={t} className="p-4 text-center font-medium">{getAggregatedStats(t, 'A*').successRate.toFixed(0)}%</td>)}
                            </tr>
                            <tr className="last:border-0">
                              <td className="p-4 font-bold text-teal-600">ML Supervised</td>
                              {mapTypes.map(t => <td key={t} className="p-4 text-center font-medium">{getAggregatedStats(t, 'ML Agent').successRate.toFixed(1)}%</td>)}
                            </tr>
                          </tbody>
                        </table>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="insights" className="m-0 space-y-6">
                   {isAnalyzing ? (
                     <Card className="border-none shadow-lg py-20 flex flex-col items-center justify-center space-y-4 bg-white">
                       <RefreshCw className="w-12 h-12 text-primary animate-spin" />
                       <p className="text-lg font-headline font-bold text-primary">Synthesizing Qualitative Metrics...</p>
                     </Card>
                   ) : analysis ? (
                     <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                       <Card className="border-none shadow-lg bg-white">
                         <CardHeader><CardTitle className="flex items-center gap-2 text-primary font-headline"><Sparkles className="w-5 h-5" /> Synthesis Summary</CardTitle></CardHeader>
                         <CardContent>
                            <ScrollArea className="h-[400px] pr-4">
                              <div className="prose prose-slate max-w-none space-y-6">
                                <div>
                                  <h4 className="text-xs font-bold uppercase text-slate-400 mb-2 tracking-widest">Technical Performance Analysis</h4>
                                  <p className="text-slate-700 leading-relaxed text-sm">{analysis.summary}</p>
                                </div>
                                <div className="p-4 bg-emerald-50 rounded-lg border-l-4 border-emerald-500">
                                  <h4 className="text-xs font-bold uppercase text-emerald-700 mb-2 tracking-widest">Energy Efficiency Logic</h4>
                                  <p className="text-emerald-800 text-sm italic">{analysis.tradeOffs}</p>
                                </div>
                              </div>
                            </ScrollArea>
                         </CardContent>
                       </Card>

                       <Card className="border-none shadow-lg bg-gradient-to-br from-primary to-blue-700 text-white">
                         <CardHeader><CardTitle className="flex items-center gap-2 font-headline"><AlertTriangle className="w-5 h-5 text-teal-300" /> Research Roadmap</CardTitle></CardHeader>
                         <CardContent>
                            <div className="p-6 bg-white/10 rounded-xl backdrop-blur-md border border-white/20">
                              <p className="text-white/90 leading-relaxed text-sm font-medium">{analysis.mlImprovementInsights}</p>
                            </div>
                            <div className="mt-8 flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/10">
                              <div className="space-y-1">
                                <p className="text-[10px] uppercase font-bold text-teal-300 tracking-tighter">Observed Success Rate</p>
                                <p className="text-2xl font-headline font-bold">{(analysis.mlSuccessRate * 100).toFixed(1)}%</p>
                              </div>
                              <CheckCircle2 className="w-8 h-8 text-teal-300 opacity-50" />
                            </div>
                         </CardContent>
                       </Card>
                     </div>
                   ) : (
                     <Card className="border-none shadow-lg py-20 bg-white flex flex-col items-center justify-center text-center">
                        <Info className="w-12 h-12 text-slate-200 mb-4" />
                        <h3 className="text-xl font-headline font-bold text-slate-800">No Experiment Data Found</h3>
                        <p className="text-slate-500 text-sm max-w-md mt-2 leading-relaxed">Please run a local simulation trial or execute the full protocol to generate real-time AI performance analysis.</p>
                     </Card>
                   )}
                </TabsContent>
              </Tabs>
            </div>
          </main>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
