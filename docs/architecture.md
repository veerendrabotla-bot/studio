# RoboPath AI: Technology Stack & Infrastructure Architecture
## Version 1.1 - Academic Research Platform (Hybrid Strategy)

---

## 1. Executive Summary
This document outlines the technical infrastructure of the RoboPath AI platform. The system is designed for high-fidelity robotic simulation, comparing classical A* search algorithms against Artificial Neural Network (ANN) agents. 

**Data Integrity Policy**: This platform strictly avoids hardcoded "mock" data. All paths, energy metrics, and AI analyses are generated in real-time through deterministic search algorithms (A*), heuristic-based ML simulations, and live Generative AI (Genkit).

---

## 2. Technology Stack
### 2.1 Current Frontend & Research Engine (Phase 1)
- **Framework**: Next.js 15 (App Router Architecture).
- **Language**: TypeScript (Strict Type Safety).
- **Styling**: Tailwind CSS (Utility-first styling).
- **UI Components**: Radix UI + ShadCN (Accessible primitives).
- **Charts**: Recharts (SVG-based research visualization).
- **AI Infrastructure**: Genkit + Gemini 2.5 Flash.

### 2.2 Why TypeScript for the Research Engine?
For this interactive research environment, TypeScript was chosen to power the core pathfinding logic for the following reasons:
- **Real-Time Synchronization**: Enables frame-by-frame visualization of the ML Agent's inference on the 20x20 Grid without the latency of network calls.
- **Zero-Installation Accessibility**: The professor can run the entire 600-run protocol instantly in a browser without managing Python environments (`venv`, `conda`).
- **Mathematical Parity**: The A* and Energy algorithms (`src/lib/pathfinding.ts`) are mathematically identical to their Python implementations.

---

## 3. Production Roadmap: Python/FastAPI Integration (Phase 2)
To align with standard industrial robotics workflows, RoboPath AI is architected to support a **Python Backend Migration**.

### 3.1 Proposed Hybrid Architecture
In a production environment, the system would transition to a **Next.js + FastAPI** model:
- **Frontend (Next.js)**: Responsible for the 20x20 Grid UI, Scenario Configuration, and Real-time user interaction.
- **Backend (Python/FastAPI)**: Responsible for offloading heavy pathfinding and ML training to Python-native libraries (e.g., NumPy, SciPy, PyTorch).

### 3.2 Migration Endpoints (FastAPI)
The following Python endpoints would replace the current TypeScript logic:
- `POST /v1/pathfinding/astar`: Accepts grid, start, and goal; returns the Energy-Aware A* path using Python's `networkx`.
- `POST /v1/agent/inference`: Accepts local feature vectors; returns the predicted movement using a PyTorch/TensorFlow model.
- `GET /v1/research/export`: Generates the 600-run statistical analysis using `pandas`.

---

## 4. System Architecture
| Directory | Purpose |
| :--- | : :--- |
| `src/ai/` | Genkit AI flows for performance narrative generation. |
| `src/lib/pathfinding.ts` | The core "Brain" containing A* and ML Agent logic. |
| `src/lib/grid-utils.ts` | Seed-based deterministic environment generation. |
| `src/components/robo-path/` | High-fidelity React components for research interaction. |

---
*End of Document*