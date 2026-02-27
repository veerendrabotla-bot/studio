'use server';
/**
 * @fileOverview A Genkit flow for analyzing and comparing path planning performance between A* and an ML agent.
 *
 * - analyzePathPlanningPerformance - A function that handles the analysis process.
 * - AnalyzePathPlanningInput - The input type for the analyzePathPlanningPerformance function.
 * - AnalyzePathPlanningOutput - The return type for the analyzePathPlanningPerformance function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

const AnalyzePathPlanningInputSchema = z.object({
  scenarioId: z.string().describe('Unique identifier for the planning scenario.'),
  mapType: z.string().describe('Type of map (e.g., random, corridor, maze).'),
  aStarResult: z.object({
    energy: z.number().describe('Energy cost for the A* path.'),
    pathLength: z.number().describe('Length of the A* path.'),
    numTurns: z.number().describe('Number of turns in the A* path.'),
    isSuccess: z.boolean().describe('Whether the A* path planning was successful.'),
  }).describe('Results from the A* path planning algorithm for this scenario.'),
  mlAgentResults: z.array(z.object({
    trialId: z.string().describe('Unique identifier for the ML agent trial.'),
    energy: z.number().describe('Energy cost for the ML agent path.'),
    pathLength: z.number().describe('Length of the ML agent path.'),
    numTurns: z.number().describe('Number of turns in the ML agent path.'),
    isSuccess: z.boolean().describe('Whether the ML agent path planning was successful.'),
  })).describe('Results from multiple trials of the ML agent for this scenario.'),
});
export type AnalyzePathPlanningInput = z.infer<typeof AnalyzePathPlanningInputSchema>;

const AnalyzePathPlanningOutputSchema = z.object({
  summary: z.string().describe('A natural language summary of the performance differences and trade-offs between A* and the ML agent.'),
  tradeOffs: z.string().describe('Detailed explanation of observed trade-offs, e.g., if ML saves energy but takes longer paths, or vice versa.'),
  mlImprovementInsights: z.string().describe('Actionable insights or hypotheses for improving the ML model\'s performance, focusing on energy, path length, and turns.'),
  mlSuccessRate: z.number().describe('The success rate of the ML agent across the provided trials for this scenario (0-1).'),
});
export type AnalyzePathPlanningOutput = z.infer<typeof AnalyzePathPlanningOutputSchema>;

export async function analyzePathPlanningPerformance(input: AnalyzePathPlanningInput): Promise<AnalyzePathPlanningOutput> {
  return analyzePathPlanningPerformanceFlow(input);
}

const analyzePerformancePrompt = ai.definePrompt({
  name: 'analyzePerformancePrompt',
  input: { schema: AnalyzePathPlanningInputSchema },
  output: { schema: AnalyzePathPlanningOutputSchema },
  prompt: `You are an expert robotics engineer and machine learning analyst specializing in mobile robot path planning. Your task is to analyze the performance of a supervised ML-based navigation agent compared to the A* search algorithm for a given scenario.\n\nAnalyze the provided data for scenario "{{scenarioId}}" on a "{{mapType}}" map.\n\nHere are the results for the A* algorithm:\n- Success: {{#if aStarResult.isSuccess}}Yes{{else}}No{{/if}}\n- Energy Cost: {{aStarResult.energy}}\n- Path Length: {{aStarResult.pathLength}}\n- Number of Turns: {{aStarResult.numTurns}}\n\nHere are the results for the ML-based navigation agent across multiple trials:\n{{#each mlAgentResults}}\nTrial {{trialId}}:\n- Success: {{#if isSuccess}}Yes{{else}}No{{/if}}\n- Energy Cost: {{energy}}\n- Path Length: {{pathLength}}\n- Number of Turns: {{numTurns}}\n{{/each}}\n\nBased on the above data, provide a detailed analysis using the following structure:\n\n1.\t**Summary of Performance Differences**: Provide a concise summary of how the ML agent\'s average performance (considering all trials) compares to A* in terms of energy cost, path length, and number of turns. Include general observations about success rates.\n2.\t**Observed Trade-offs**: Describe any significant trade-offs evident in the ML agent\'s behavior compared to A*. For example, does it consistently optimize for one metric at the expense of another?\n3.\t**Actionable ML Model Improvement Insights**: Offer specific, actionable hypotheses or recommendations for improving the ML model. Suggest what aspects of the model (e.g., training data, feature engineering, neural network architecture, loss function, hyperparameters) might be adjusted to address the observed differences or trade-offs and guide future development efforts.\n\nEnsure your output is structured to directly populate the 'summary', 'tradeOffs', and 'mlImprovementInsights' fields of the output JSON object. The 'mlSuccessRate' field should be calculated programmatically based on the provided ML agent trials.`,
});

const analyzePathPlanningPerformanceFlow = ai.defineFlow(
  {
    name: 'analyzePathPlanningPerformanceFlow',
    inputSchema: AnalyzePathPlanningInputSchema,
    outputSchema: AnalyzePathPlanningOutputSchema,
  },
  async (input) => {
    // Calculate ML success rate
    const successfulMLTrials = input.mlAgentResults.filter(result => result.isSuccess).length;
    const mlSuccessRate = input.mlAgentResults.length > 0 ? successfulMLTrials / input.mlAgentResults.length : 0;

    const { output } = await analyzePerformancePrompt(input);

    if (!output) {
      throw new Error('Failed to get output from the prompt.');
    }

    return {
      ...output,
      mlSuccessRate,
    };
  }
);
