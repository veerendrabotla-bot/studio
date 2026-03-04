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

### 2.2 The Research Engine: Why TypeScript vs. Python?
A common question in robotics research is the choice of language. While Python is standard for offline processing, this platform utilizes a **TypeScript Research Engine** for the following reasons:
- **Zero-Installation Environment**: Unlike Python, which requires environment management (venv/conda), this platform runs in any modern browser, ensuring **Research Accessibility**.
- **Real-Time Visualization**: TypeScript enables high-performance synchronization between the pathfinding logic and the 20x20 Grid UI, allowing for step-wise "Online Inference" visualization that is difficult to achieve in standard Python scripts.
- **Mathematical Parity**: The A* and Energy algorithms implemented here are mathematically identical to Python-based implementations.
- **Python Integration**: The platform includes a **Data Export Module** (CSV/JSON), allowing researchers to export raw simulation data for secondary analysis in Python tools like Matplotlib or SciPy.

---

## 3. Mathematical Foundations
### 3.1 Energy Consumption Model
The primary metric for battery longevity evaluation:
$$Energy = Distance + (Penalty \times Turns)$$

### 3.2 A* Search Cost Function
$$f(n) = g(n) + (w \times h(n))$$
Where $h(n)$ is the Manhattan Distance heuristic: $|x_1 - x_2| + |y_1 - y_2|$.

---

## 4. System Architecture
| Directory | Purpose |
| :--- | :--- |
| `src/ai/` | Genkit AI flows for performance narrative generation. |
| `src/lib/pathfinding.ts` | The core "Brain" containing A* and ML Agent logic. |
| `src/lib/grid-utils.ts` | Seed-based deterministic environment generation. |
| `src/components/robo-path/` | High-fidelity React components for research interaction. |

---
*End of Document*