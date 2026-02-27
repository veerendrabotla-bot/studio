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
import { Sparkles, MapIcon, Beaker, BarChart, Info, AlertTriangle, CheckCircle2, Download, Table, Layers } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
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
  
  // Batch experiment data
  const [batchResults, setBatchResults] = useState<PathResult[]>([]);
  const [isBatchRunning, setIsBatchRunning] = useState(false);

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
      setAStarResult(res);
      setIsPlanning(false);
    }, 300);
  };

  const runMLTrials = async () => {
    if (!scenario) return;
    setIsPlanning(true);
    const trials: PathResult[] = [];
    for (let i = 0; i < 5; i++) {
      trials.push(mlAgent(scenario.grid, scenario.start, scenario.goal, `trial-${i+1}`));
    }
    setMLResults(trials);
    setIsPlanning(false);

    if (aStarResult) {
      triggerAnalysis(aStarResult, trials);
    }
  };

  const runFullProtocol = async () => {
    setIsBatchRunning(true);
    setIsPlanning(true);
    const results: PathResult[] = [];
    const mapTypes: MapType[] = ['Map-A', 'Map-B', 'Map-C', 'Map-D', 'Map-E'];

    // 20 Scenarios per map = 100 Scenarios total
    for (const type of mapTypes) {
      for (let s = 0; s < 20; s++) {
        const seed = s * 100 + 42;
        const grid = generateGrid(20, type, seed);
        const { start, goal } = findValidStartGoal(grid, seed);
        
        // 1 A* run
        const astar = aStar(grid, start, goal);
        astar.mapType = type;
        results.push(astar);

        // 5 ML runs
        for (let t = 0; t < 5; t++) {
          const ml = mlAgent(grid, start, goal, `T${t+1}`);
          ml.mapType = type;
          results.push(ml);
        }
      }
    }
    setBatchResults(results);
    setIsBatchRunning(false);
    setIsPlanning(false);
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
    if (filtered.length === 0) return { energy: 0, length: 0, turns: 0, sd: 0, count: 0 };
    
    const energy = filtered.reduce((a, b) => a + b.energy, 0) / filtered.length;
    const length = filtered.reduce((a, b) => a + b.pathLength, 0) / filtered.length;
    const turns = filtered.reduce((a, b) => a + b.numTurns, 0) / filtered.length;
    
    const sd = Math.sqrt(filtered.reduce((a, b) => a + Math.pow(b.energy - energy, 2), 0) / filtered.length);
    
    return { energy, length, turns, sd, count: filtered.length };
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
              <h2 className="text-lg font-headline font-semibold">
                {activeTab === 'simulation' ? 'Inference Engine' : activeTab === 'results' ? 'Research Component' : 'AI Performance Synthesis'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
               {isBatchRunning && <Badge variant="outline" className="animate-pulse bg-slate-100"><RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Batch Processing...</Badge>}
               {isAnalyzing && <Badge variant="outline" className="animate-pulse"><Sparkles className="w-3 h-3 mr-1"/> Analyzing Metrics...</Badge>}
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
                        <Card className="border-none shadow-sm">
                          <CardHeader className="py-3">
                            <CardTitle className="text-xs uppercase text-muted-foreground flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-blue-500" />
                              Baseline (A*)
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {aStarResult ? (
                              <div className="space-y-1">
                                <p className="text-2xl font-headline font-bold">{aStarResult.energy.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">E-Units</span></p>
                                <p className="text-xs text-muted-foreground">{aStarResult.numTurns} Turns • {aStarResult.pathLength} Units</p>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">Pending baseline run...</p>
                            )}
                          </CardContent>
                        </Card>
                        <Card className="border-none shadow-sm">
                          <CardHeader className="py-3">
                            <CardTitle className="text-xs uppercase text-muted-foreground flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-teal-500" />
                              Energy-Aware (ML)
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {mlResults.length > 0 ? (
                              <div className="space-y-1">
                                <p className="text-2xl font-headline font-bold">{mlResults[activeMLTrial].energy.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">E-Units</span></p>
                                <p className="text-xs text-muted-foreground">{mlResults[activeMLTrial].numTurns} Turns • {mlResults[activeMLTrial].pathLength} Units</p>
                                <div className="flex gap-1 pt-2">
                                  {mlResults.map((_, i) => (
                                    <button 
                                      key={i} 
                                      onClick={() => setActiveMLTrial(i)}
                                      className={cn("w-full h-1 rounded-full transition-all", activeMLTrial === i ? "bg-teal-500" : "bg-teal-100")}
                                    />
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">Pending trials...</p>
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
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="results" className="m-0 space-y-8">
                  <div className="grid grid-cols-1 gap-8">
                    {/* Table 1: Energy Consumption */}
                    <Card className="border-none shadow-md overflow-hidden">
                      <CardHeader className="bg-white">
                        <CardTitle className="text-md font-headline flex items-center gap-2">
                          <Beaker className="w-4 h-4 text-primary" />
                          Table 1: Energy Consumption Comparison (Mean ± SD)
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-0">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 border-b">
                            <tr>
                              <th className="text-left p-4">Map Type</th>
                              <th className="text-left p-4">A* Energy (Mean ± SD)</th>
                              <th className="text-left p-4">ML Energy (Mean ± SD)</th>
                              <th className="text-left p-4">% Reduction</th>
                            </tr>
                          </thead>
                          <tbody>
                            {mapTypes.map(type => {
                              const a = getAggregatedStats(type, 'A*');
                              const m = getAggregatedStats(type, 'ML Agent');
                              const reduction = a.energy > 0 ? ((a.energy - m.energy) / a.energy) * 100 : 0;
                              return (
                                <tr key={type} className="border-b last:border-0">
                                  <td className="p-4 font-medium">{type}</td>
                                  <td className="p-4">{a.energy.toFixed(1)} ± {a.sd.toFixed(2)}</td>
                                  <td className="p-4">{m.energy.toFixed(1)} ± {m.sd.toFixed(2)}</td>
                                  <td className="p-4 font-bold text-emerald-600">{reduction.toFixed(1)}%</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      {/* Table 2: Path Length */}
                      <Card className="border-none shadow-md">
                        <CardHeader>
                          <CardTitle className="text-sm font-headline uppercase text-muted-foreground">Table 2: Path Length Comparison</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b">
                              <tr><th className="text-left p-4">Map</th><th className="p-4">A*</th><th className="p-4">ML</th></tr>
                            </thead>
                            <tbody>
                              {mapTypes.map(t => (
                                <tr key={t} className="border-b"><td className="p-4">{t}</td><td className="p-4 text-center">{getAggregatedStats(t, 'A*').length.toFixed(1)}</td><td className="p-4 text-center">{getAggregatedStats(t, 'ML Agent').length.toFixed(1)}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>

                      {/* Table 3: Turns */}
                      <Card className="border-none shadow-md">
                        <CardHeader>
                          <CardTitle className="text-sm font-headline uppercase text-muted-foreground">Table 3: Number of Turns</CardTitle>
                        </CardHeader>
                        <CardContent className="p-0">
                          <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b">
                              <tr><th className="text-left p-4">Map</th><th className="p-4">A*</th><th className="p-4">ML</th></tr>
                            </thead>
                            <tbody>
                              {mapTypes.map(t => (
                                <tr key={t} className="border-b"><td className="p-4">{t}</td><td className="p-4 text-center">{getAggregatedStats(t, 'A*').turns.toFixed(1)}</td><td className="p-4 text-center">{getAggregatedStats(t, 'ML Agent').turns.toFixed(1)}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="insights" className="m-0 space-y-6">
                   {isAnalyzing ? (
                     <Card className="border-none shadow-lg py-20 flex flex-col items-center justify-center space-y-4">
                       <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                       <p className="text-lg font-headline text-primary">Synthesizing Qualitative trade-offs...</p>
                     </Card>
                   ) : analysis ? (
                     <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                       <Card className="border-none shadow-lg bg-white">
                         <CardHeader><CardTitle className="flex items-center gap-2 text-primary font-headline"><Sparkles className="w-5 h-5" /> Synthesis Summary</CardTitle></CardHeader>
                         <CardContent>
                            <ScrollArea className="h-[400px] pr-4">
                              <div className="prose prose-slate max-w-none">
                                <h4 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Technical Analysis</h4>
                                <p className="text-slate-700 leading-relaxed mb-6">{analysis.summary}</p>
                                <h4 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Energy-Aware Contributions</h4>
                                <div className="bg-slate-50 p-4 rounded-lg border-l-4 border-primary italic text-slate-600">{analysis.tradeOffs}</div>
                              </div>
                            </ScrollArea>
                         </CardContent>
                       </Card>

                       <Card className="border-none shadow-lg bg-gradient-to-br from-primary to-blue-700 text-white">
                         <CardHeader><CardTitle className="flex items-center gap-2 font-headline"><AlertTriangle className="w-5 h-5 text-teal-300" /> Research Roadmap</CardTitle></CardHeader>
                         <CardContent>
                            <div className="p-4 bg-white/10 rounded-lg backdrop-blur-sm border border-white/20">
                              <p className="text-white/90 leading-relaxed">{analysis.mlImprovementInsights}</p>
                            </div>
                         </CardContent>
                       </Card>
                     </div>
                   ) : (
                     <Card className="border-none shadow-lg py-20 flex flex-col items-center justify-center text-center">
                        <Info className="w-12 h-12 text-slate-300 mb-4" />
                        <h3 className="text-xl font-headline font-bold">Awaiting Experiment Synthesis</h3>
                        <p className="text-muted-foreground max-w-md">Run a local simulation to generate real-time AI performance analysis.</p>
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
