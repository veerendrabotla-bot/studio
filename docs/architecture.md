# RoboPath AI: Technology Stack & Infrastructure Architecture
## Version 1.0 - Academic Research Platform

---

## 1. Executive Summary
This document outlines the technical infrastructure of the RoboPath AI platform. The system is designed for high-fidelity robotic simulation, comparing classical A* search algorithms against Artificial Neural Network (ANN) agents. 

**Data Integrity Policy**: This platform strictly avoids hardcoded "mock" data. All paths, energy metrics, and AI analyses are generated in real-time through deterministic search algorithms (A*), heuristic-based ML simulations, and live Generative AI (Genkit).

---

## 2. Technology Stack
### 2.1 Frontend & Core Framework
- **Framework**: Next.js 15.5.9 (App Router Architecture).
- **Language**: TypeScript (Strict Type Safety).
- **Styling**: Tailwind CSS (Utility-first styling).
- **UI Components**: Radix UI + ShadCN (Accessible, production-quality primitives).
- **Icons**: Lucide-React.
- **Charts**: Recharts (SVG-based research visualization).

### 2.2 The Research Engine (TypeScript vs. Python)
While Python is standard for offline data science, this platform utilizes a **TypeScript Research Engine** to provide an interactive, zero-installation environment for researchers and professors.
- **Why TypeScript?**: Enables real-time visualization of the 20x20 grid, interactive obstacle toggling, and instant feedback without requiring a Python backend or local environment setup.
- **Performance**: High-efficiency array processing in TypeScript handles the 600-run experimental protocol in seconds.

### 2.3 Artificial Intelligence (GenAI)
- **Framework**: Genkit AI (Firebase SDK for AI).
- **Model**: Gemini 2.5 Flash (via Google Generative AI plugin).
- **Prompting**: Logic-less Handlebars templates for structured research analysis.

### 2.4 Deployment & Infrastructure
- **Hosting**: Firebase App Hosting (Next.js SSR optimized).
- **Persistence**: Firebase Firestore (Blueprint ready in `docs/backend.json`).
- **Authentication**: Firebase Auth.

---

## 3. System Architecture & Workflow
### 3.1 Folder Structure & File Responsibilities

| Directory | Purpose | Key Files |
| :--- | :--- | :--- |
| `src/app/` | Routing & Layout | `page.tsx`, `layout.tsx`, `globals.css` |
| `src/ai/` | Genkit AI Logic | `genkit.ts`, `flows/analyze-path-planning-performance.ts` |
| `src/lib/` | Research Logic | `pathfinding.ts`, `grid-utils.ts`, `stats-utils.ts`, `types.ts` |
| `src/components/` | UI Modules | `robo-path/analysis-dashboard.tsx`, `robo-path/grid-display.tsx` |
| `src/firebase/` | Backend Config | `config.ts`, `index.ts` |

### 3.2 Real-time Algorithms (The "Engine")
Unlike platforms that use pre-recorded data, RoboPath AI executes live computations:
1.  **Classical Search (`src/lib/pathfinding.ts`)**: Implements a priority-queue based A* algorithm. It computes $g(n)$ (cost) and $h(n)$ (heuristic) for every node in real-time.
2.  **ML Inference Simulation (`src/lib/pathfinding.ts`)**: Mimics a Supervised Learning Agent. It extracts a local feature vector `[Distance, ObsF, ObsL, ObsR]` at every step and uses a scoring matrix to predict the optimal action.
3.  **Energy Modeling**: A live accumulation of $E = \sum distance + (penalty \times \sum turns)$ performed during path traversal.

---

## 4. Endpoints & Server Actions
The application utilizes Next.js Server Actions for secure, server-side AI processing.

### 4.1 AI Analysis Endpoint
- **File**: `src/ai/flows/analyze-path-planning-performance.ts`
- **Function**: `analyzePathPlanningPerformance`
- **Workflow**:
    1.  Receives raw path data (Energy, Length, Turns) from the client.
    2.  Transmits data to Gemini 2.5 Flash via Genkit.
    3.  Returns a structured JSON object containing:
        - `summary`: Executive academic summary.
        - `tradeOffs`: Technical performance trade-off analysis.
        - `mlImprovementInsights`: Hypotheses for model refinement.

---

## 5. Data Flow Diagram
1.  **Input**: User configures map architecture (A-E) in `GridDisplay`.
2.  **Execution**: `aStar()` or `mlAgent()` is called from `pathfinding.ts`.
3.  **Metric Extraction**: `calculateEnergy()` and `countTurns()` process the raw point array.
4.  **Batch Processing**: `runFullProtocol()` executes 600 iterations, pushing real results into `batchResults` state.
5.  **Analytics**: `calculateStats()` in `stats-utils.ts` generates Mean ± SD.
6.  **AI Narrative**: Server Action triggers Genkit to interpret the data.
7.  **Export**: `handleExport()` converts live state to `.csv` or `.json` for download.

---

## 6. Verification of Real-time Operation
To verify that no mock data is used, researchers can:
- **Change the Map Seed**: Observe that paths and energy values update instantly to the new environment.
- **Modify Turn Penalty**: Observe that A* recalculates a "Smoother" path when the penalty increases.
- **Add Manual Obstacles**: The "Safety Layer" in the simulation will dynamically adjust the ML agent's path to avoid the new collision point.

---
*End of Document*