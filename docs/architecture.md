# RoboPath AI: Technology Stack & Infrastructure Architecture
## Version 1.0 - Academic Research Platform

---

## 1. Executive Summary
This document outlines the technical infrastructure of the RoboPath AI platform. The system is designed for high-fidelity robotic simulation, comparing classical A* search algorithms against Artificial Neural Network (ANN) agents. 

**Data Integrity Policy**: This platform strictly avoids hardcoded "mock" data. All paths, energy metrics, and AI analyses are generated in real-time through deterministic search algorithms (A*), heuristic-based ML simulations, and live Generative AI (Genkit).

---

## 2. Technology Stack
### 2.1 Frontend & Core Framework
- **Framework**: Next.js 15 (App Router Architecture).
- **Language**: TypeScript (Strict Type Safety).
- **Styling**: Tailwind CSS (Utility-first styling).
- **UI Components**: Radix UI + ShadCN (Accessible primitives).
- **Icons**: Lucide-React.
- **Charts**: Recharts (SVG-based research visualization).

### 2.2 The Research Engine (TypeScript vs. Python)
While Python is standard for offline data science, this platform utilizes a **TypeScript Research Engine** to provide an interactive, zero-installation environment for researchers.
- **Why TypeScript?**: Enables real-time visualization of the 20x20 grid and instant feedback without requiring a Python backend.
- **Performance**: High-efficiency array processing in TypeScript handles the 600-run experimental protocol in seconds.

### 2.3 Artificial Intelligence (GenAI)
- **Framework**: Genkit AI (Firebase SDK for AI).
- **Model**: Gemini 2.5 Flash (via Google Generative AI plugin).
- **Prompting**: Structured Handlebars templates for academic performance analysis.

---

## 3. Mathematical Foundations
### 3.1 Energy Consumption Model
The primary metric for battery longevity evaluation:
$$Energy = Distance + (Penalty \times Turns)$$

### 3.2 A* Search Cost Function
$$f(n) = g(n) + (w \times h(n))$$
Where $h(n)$ is the Manhattan Distance heuristic: $|x_1 - x_2| + |y_1 - y_2|$.

### 3.3 ML Inference Scoring
Action selection based on local feature vectors:
$$Score = \text{DistToGoal} + \text{ActionCost} + \text{SafetyMargin}$$

---

## 4. Core Research Concepts
### 4.1 Global Seed Value (Deterministic Randomness)
**Definition**: A Seed Value is the starting numeric input for the system's Pseudo-Random Number Generator (PRNG). 
- **Role in Research**: It ensures **Research Reproducibility**. By sharing a seed (e.g., `Seed: 42`), any other researcher can recreate the exact same obstacle configuration, allowing for independent verification of the algorithm's performance on that specific environment.
- **Implementation**: Used in `src/lib/grid-utils.ts` to generate repeatable grid layouts (`SeededRandom` class).

---

## 5. System Architecture & Workflow
### 5.1 Folder Structure & File Responsibilities

| Directory | Purpose | Key Files |
| :--- | : :--- | :--- |
| `src/app/` | Routing & Layout | `page.tsx`, `layout.tsx`, `globals.css` |
| `src/ai/` | Genkit AI Logic | `genkit.ts`, `flows/analyze-path-planning-performance.ts` |
| `src/lib/` | Research Logic | `pathfinding.ts`, `grid-utils.ts`, `stats-utils.ts`, `types.ts` |
| `src/components/` | UI Modules | `robo-path/analysis-dashboard.tsx`, `robo-path/grid-display.tsx` |

---
*End of Document*