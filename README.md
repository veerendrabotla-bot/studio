# RoboPath AI: Energy-Aware Robotic Navigation

RoboPath AI is a production-quality simulation and analysis platform for comparing traditional path planning algorithms (A*) against supervised machine learning agents. It focuses on **energy-aware navigation**, evaluating paths based on base movement cost and the energy overhead of mechanical turns.

## Features

- **Dynamic Environment Generator**: 20x20 grid world with 5 distinct architectures: Open Field, Random Scatters, Narrow Corridors, Dense Maze, and Clustered Blocks.
- **Reproducible Simulations**: Global random seed support ensures maps and start-goal scenarios can be reconstructed for consistent benchmarking.
- **Path Planning Engine**:
    - **A* Search**: Provably optimal baseline for shortest path.
    - **ML Agent**: A stochastic agent simulating a supervised model trained to navigate obstacles with energy efficiency trade-offs.
- **Automated Experiment Protocol**: One-click execution of 1 A* baseline and 5 independent ML trials per scenario.
- **Real-Time Statistical Aggregation**: Automatic calculation of Mean, Standard Deviation, and Success Rate for Energy, Path Length, and Smoothness (Turns).
- **AI Insights (Genkit)**: Leverages LLM analysis to synthesize performance trade-offs and provide actionable improvement roadmaps for the ML model.
- **Data Portability**: Export full experiment results in machine-readable JSON format.

## Architecture & Tech Stack

- **Frontend**: Next.js 15 (App Router), React 19, Tailwind CSS.
- **UI Components**: Radix UI, ShadCN UI, Lucide Icons.
- **AI/LLM**: Genkit with Google Gemini 2.5 Flash for expert performance analysis.
- **Logic Modules**:
    - `grid-utils.ts`: Map generation and point validation.
    - `pathfinding.ts`: Core algorithm implementations (A* and simulated ML).
    - `stats-utils.ts`: Result aggregation and standard deviation calculations.

## Getting Started

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Setup Environment**:
   Ensure a `.env` file exists with your `GOOGLE_GENAI_API_KEY` for AI insights.
3. **Run Development Server**:
   ```bash
   npm run dev
   ```
4. **Access UI**: Open `http://localhost:9002` in your browser.

## Using the Application

1. **Configure Scenario**: Choose a Map Architecture and a Seed in the Configuration sidebar.
2. **Generate Map**: Click "Generate Map & Scenario".
3. **Run Baseline**: Click "Run A*".
4. **Run Experiments**: Click "Run ML (5 Trials)". This executes the full experiment protocol.
5. **Analyze Results**:
    - Switch to **Experiment Data** tab to view the tabular results and mean/std-dev metrics.
    - Switch to **AI Insights** tab to view the synthesized qualitative analysis.
6. **Export**: Click "Export JSON" in the header to save the raw data for external processing.

## Performance Metrics

- **Energy Cost**: Calculated as `1.0` per step + `0.5` per 90-degree turn.
- **Path Length**: Total number of cells visited.
- **Smoothness**: Total count of turns executed.
- **Success Rate**: Percentage of trials that reached the goal without hitting obstacles or timing out.

---
*Developed for robust robotic navigation research and simulation.*