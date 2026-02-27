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
import { Sparkles, MapIcon, Beaker, BarChart, Info, AlertTriangle, CheckCircle2, Download, Table } from 'lucide-react';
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

  useEffect(() => {
    handleGenerate('random', 42);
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
    }, 500);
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

  const downloadResults = () => {
    if (!scenario) return;
    const data = {
      scenario: {
        id: scenario.id,
        mapType: scenario.mapType,
        seed: scenario.seed,
        start: scenario.start,
        goal: scenario.goal
      },
      baseline: aStarResult,
      experiments: mlResults,
      analysis: analysis,
      timestamp: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `robopath-experiment-${scenario.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mlStats = calculateStats(mlResults);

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
              <SidebarGroupLabel>Navigation</SidebarGroupLabel>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive={activeTab === 'simulation'} onClick={() => setActiveTab('simulation')}>
                    <MapIcon className="w-4 h-4" />
                    <span>Planning Engine</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive={activeTab === 'results'} onClick={() => setActiveTab('results')}>
                    <Table className="w-4 h-4" />
                    <span>Experiment Data</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton isActive={activeTab === 'insights'} onClick={() => setActiveTab('insights')}>
                    <Sparkles className="w-4 h-4" />
                    <span>AI Insights</span>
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
                {activeTab === 'simulation' ? 'Planning Engine' : activeTab === 'results' ? 'Experiment Data' : 'AI Performance Insights'}
              </h2>
              {scenario && (
                <Badge variant="secondary" className="font-mono bg-blue-100 text-blue-700 hover:bg-blue-100">
                  SEED: {scenario.seed} | {scenario.mapType.toUpperCase()}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
               {mlResults.length > 0 && (
                 <Button variant="outline" size="sm" onClick={downloadResults} className="h-8">
                   <Download className="w-3 h-3 mr-2" />
                   Export JSON
                 </Button>
               )}
               {isPlanning && <Badge variant="outline" className="animate-pulse flex gap-1 items-center"><Info className="w-3 h-3"/> Simulating...</Badge>}
               {isAnalyzing && <Badge variant="outline" className="animate-pulse flex gap-1 items-center"><Sparkles className="w-3 h-3"/> AI Analyzing...</Badge>}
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
                              A* Search (Baseline)
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {aStarResult ? (
                              <div className="space-y-1">
                                <p className="text-2xl font-headline font-bold">{aStarResult.energy.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">units</span></p>
                                <p className="text-xs text-muted-foreground">{aStarResult.numTurns} Turns • {aStarResult.pathLength} Steps</p>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">Ready to simulate...</p>
                            )}
                          </CardContent>
                        </Card>
                        <Card className="border-none shadow-sm">
                          <CardHeader className="py-3">
                            <CardTitle className="text-xs uppercase text-muted-foreground flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full bg-teal-500" />
                              ML Agent (Trial {activeMLTrial + 1})
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            {mlResults.length > 0 ? (
                              <div className="space-y-1">
                                <p className="text-2xl font-headline font-bold">{mlResults[activeMLTrial].energy.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">units</span></p>
                                <p className="text-xs text-muted-foreground">{mlResults[activeMLTrial].numTurns} Turns • {mlResults[activeMLTrial].pathLength} Steps</p>
                                <div className="flex gap-1 pt-2">
                                  {mlResults.map((_, i) => (
                                    <button 
                                      key={i} 
                                      onClick={() => setActiveMLTrial(i)}
                                      className={cn(
                                        "w-full h-1 rounded-full transition-all",
                                        activeMLTrial === i ? "bg-teal-500" : "bg-teal-100 hover:bg-teal-200"
                                      )}
                                    />
                                  ))}
                                </div>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground italic">Pending experiments...</p>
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
                        isGenerating={false}
                        isPlanning={isPlanning}
                      />

                      {aStarResult && mlResults.length > 0 && mlStats && (
                        <Card className="border-none shadow-md bg-white">
                          <CardHeader>
                            <CardTitle className="text-md font-headline flex items-center gap-2">
                              <Beaker className="w-4 h-4 text-primary" />
                              Experiment Aggregation
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div className="space-y-2">
                              <div className="flex justify-between text-xs font-medium">
                                <span>Avg Energy Cost</span>
                                <span className="font-bold">{mlStats.energy?.mean.toFixed(1)} ±{mlStats.energy?.stdDev.toFixed(1)}</span>
                              </div>
                              <Progress value={Math.max(10, Math.min(100, (aStarResult.energy / (mlStats.energy?.mean || 1)) * 100))} className="h-2 bg-slate-100" />
                            </div>
                            <div className="space-y-2">
                              <div className="flex justify-between text-xs font-medium">
                                <span>Avg Turns</span>
                                <span className="font-bold">{mlStats.numTurns?.mean.toFixed(1)} ±{mlStats.numTurns?.stdDev.toFixed(1)}</span>
                              </div>
                              <Progress value={Math.max(10, Math.min(100, (aStarResult.numTurns / (mlStats.numTurns?.mean || 1)) * 100))} className="h-2 bg-slate-100" />
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="results" className="m-0">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                    <Card className="border-none shadow-sm">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-4">
                          <div className="p-2 bg-blue-100 rounded-lg"><Beaker className="w-6 h-6 text-blue-600"/></div>
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase">ML Success Rate</p>
                            <p className="text-2xl font-headline font-bold">{mlStats?.successRate.toFixed(0)}%</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="border-none shadow-sm">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-4">
                          <div className="p-2 bg-teal-100 rounded-lg"><Sparkles className="w-6 h-6 text-teal-600"/></div>
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase">Mean Energy</p>
                            <p className="text-2xl font-headline font-bold">
                              {mlStats?.energy?.mean.toFixed(1) || '-'}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="border-none shadow-sm">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-4">
                          <div className="p-2 bg-slate-100 rounded-lg"><BarChart className="w-6 h-6 text-slate-600"/></div>
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase">Energy Std Dev</p>
                            <p className="text-2xl font-headline font-bold">
                              {mlStats?.energy?.stdDev.toFixed(2) || '-'}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                    <Card className="border-none shadow-sm">
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-4">
                          <div className="p-2 bg-emerald-100 rounded-lg"><CheckCircle2 className="w-6 h-6 text-emerald-600"/></div>
                          <div>
                            <p className="text-xs text-muted-foreground font-medium uppercase">Status</p>
                            <p className="text-2xl font-headline font-bold">{mlResults.length > 0 ? 'Complete' : 'Pending'}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <Card className="border-none shadow-lg">
                    <CardHeader>
                      <CardTitle className="text-lg font-headline">Raw Experiment Protocol Results</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-md border overflow-hidden">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50 border-b">
                            <tr>
                              <th className="text-left p-4 font-semibold">Method</th>
                              <th className="text-left p-4 font-semibold">Trial ID</th>
                              <th className="text-left p-4 font-semibold">Success</th>
                              <th className="text-left p-4 font-semibold">Energy (Units)</th>
                              <th className="text-left p-4 font-semibold">Length (Steps)</th>
                              <th className="text-left p-4 font-semibold">Turns</th>
                            </tr>
                          </thead>
                          <tbody>
                            {aStarResult && (
                              <tr className="border-b bg-blue-50/50">
                                <td className="p-4 font-medium text-blue-700">A* Search (Baseline)</td>
                                <td className="p-4">N/A</td>
                                <td className="p-4"><Badge className="bg-emerald-500">Yes</Badge></td>
                                <td className="p-4">{aStarResult.energy.toFixed(2)}</td>
                                <td className="p-4">{aStarResult.pathLength}</td>
                                <td className="p-4">{aStarResult.numTurns}</td>
                              </tr>
                            )}
                            {mlResults.map((m, i) => (
                              <tr key={i} className="border-b last:border-0 hover:bg-slate-50">
                                <td className="p-4 font-medium">ML Agent</td>
                                <td className="p-4">{m.trialId}</td>
                                <td className="p-4">{m.isSuccess ? <Badge className="bg-emerald-500">Yes</Badge> : <Badge variant="destructive">No</Badge>}</td>
                                <td className="p-4">{m.energy.toFixed(2)}</td>
                                <td className="p-4">{m.pathLength}</td>
                                <td className="p-4">{m.numTurns}</td>
                              </tr>
                            ))}
                            {mlResults.length === 0 && (
                              <tr>
                                <td colSpan={6} className="p-8 text-center text-muted-foreground italic">Execute "Run ML (5 Trials)" to populate protocol data.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="insights" className="m-0 space-y-6">
                   {isAnalyzing ? (
                     <Card className="border-none shadow-lg py-20 flex flex-col items-center justify-center space-y-4">
                       <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                       <p className="text-lg font-headline text-primary animate-pulse">RoboPath AI is synthesizing insights...</p>
                       <p className="text-sm text-muted-foreground">Analyzing energy variance and path optimality.</p>
                     </Card>
                   ) : analysis ? (
                     <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                       <Card className="border-none shadow-lg bg-white">
                         <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-primary font-headline">
                              <Sparkles className="w-5 h-5" />
                              Synthesis Summary
                            </CardTitle>
                         </CardHeader>
                         <CardContent>
                            <ScrollArea className="h-[400px] pr-4">
                              <div className="prose prose-slate max-w-none">
                                <h4 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Executive Overview</h4>
                                <p className="text-slate-700 leading-relaxed mb-6">{analysis.summary}</p>
                                
                                <h4 className="text-sm font-semibold uppercase text-muted-foreground mb-2">Trade-off Analysis</h4>
                                <div className="bg-slate-50 p-4 rounded-lg border-l-4 border-primary italic text-slate-600">
                                  {analysis.tradeOffs}
                                </div>
                              </div>
                            </ScrollArea>
                         </CardContent>
                       </Card>

                       <Card className="border-none shadow-lg bg-gradient-to-br from-primary to-blue-700 text-white">
                         <CardHeader>
                            <CardTitle className="flex items-center gap-2 font-headline">
                              <AlertTriangle className="w-5 h-5 text-teal-300" />
                              Improvement Insights
                            </CardTitle>
                         </CardHeader>
                         <CardContent>
                            <div className="space-y-6">
                              <div className="p-4 bg-white/10 rounded-lg backdrop-blur-sm border border-white/20">
                                <p className="text-white/90 leading-relaxed">{analysis.mlImprovementInsights}</p>
                              </div>
                              
                              <div className="space-y-3">
                                <div className="flex justify-between items-center text-sm font-medium">
                                  <span>ML Reliability</span>
                                  <span>{(analysis.mlSuccessRate * 100).toFixed(0)}%</span>
                                </div>
                                <div className="w-full bg-white/20 h-2 rounded-full overflow-hidden">
                                  <div className="bg-teal-400 h-full transition-all duration-1000" style={{ width: `${analysis.mlSuccessRate * 100}%` }} />
                                </div>
                              </div>
                            </div>
                         </CardContent>
                       </Card>
                     </div>
                   ) : (
                     <Card className="border-none shadow-lg py-20 flex flex-col items-center justify-center space-y-4 text-center">
                        <div className="p-4 bg-slate-100 rounded-full"><Info className="w-8 h-8 text-slate-400" /></div>
                        <h3 className="text-xl font-headline font-bold">Awaiting Full Dataset</h3>
                        <p className="text-muted-foreground max-w-md">Compare A* and ML Agent trials to unlock AI-driven performance trade-off insights for this scenario.</p>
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
