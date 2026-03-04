# Product Requirements Document (PRD): RoboPath AI
## Version 1.0 - Energy-Aware Robotic Navigation Research Platform

---

## 1. Executive Summary
RoboPath AI is a high-fidelity simulation and analysis platform designed to validate the hypothesis that supervised Artificial Neural Networks (ANN) can outperform classical path planning algorithms (A*) in "Energy-Aware" navigation scenarios. Traditional algorithms focus on minimizing Euclidean distance, which often results in frequent mechanical turns that consume significant battery power. This platform implements a strict energy model: `Energy = Distance + (2.0 × Turns)` and provides a 16-step automated research workflow.

---

## 2. Project Goals & Objectives
### 2.1 Core Research Objectives
- **Energy Optimization**: Prioritize path smoothness (fewer turns) over absolute distance.
- **Algorithm Comparison**: Provide a side-by-side baseline between distance-optimal A* and energy-aware ML models.
- **Automated Research Protocol**: Enable the execution of 600 standardized experimental runs.
- **Academic Reporting**: Automatically generate Mean ± Standard Deviation (SD) tables and AI-powered narratives.

---

## 3. Mathematical Specifications
### 3.1 Energy Consumption (Primary Success Metric)
The simulation calculates energy ($E$) as a function of discrete movement steps ($d$) and turning reorientations ($t$) weighted by a turning penalty ($P$):
$$E = \sum d + (P \times \sum t)$$

---

## 4. Functional Requirements (The 16-Step Workflow)

### 4.1 Module 1: Authentication (Step 1)
- Secure login for research team members using Firebase Auth.

### 4.2 Module 2: Environment Configuration (Steps 2-3)
- **Grid World**: A 20x20 discrete grid.
- **Map Architectures**: Map-A (Sparse), Map-B (Medium), Map-C (Dense), Map-D (Corridor), and Map-E (Mixed).
- **Interaction**: Manual toggle of obstacles, start point (Robot), and goal point (Node).

### 4.3 Module 3: A* Baseline Planning (Steps 4-5)
- **Algorithms**: Shortest A*, Weighted A*, and Energy-Aware A*.
- **Visualization**: Multi-color path overlays (Sky Blue, Emerald, Amber).

### 4.4 Module 4: Energy Modeling (Steps 6-7)
- **Mathematical Model**: $E = \sum d + (P \times \sum t)$
- **Evaluation**: Comparative table showing Joules per path for all A* variants.

### 4.5 Module 5: Training Data Preparation (Steps 8-9)
- **Scenario Generator**: Automated generation of distinct start-goal pairs.
- **Dataset Factory**: Extraction of local feature vectors `[DistanceToGoal, ObsF, ObsL, ObsR]`.

### 4.6 Module 6: ANN Development (Steps 10-11)
- **Hyperparameters**: Layers, Neurons, Learning Rate, Epochs, and Batch Size.
- **Training Monitor**: Real-time LineChart showing Loss and Accuracy convergence.

### 4.7 Module 7: Live Simulation (Step 12)
- **Online Inference**: Step-wise movement where the model predicts the next action.
- **Safety Layer**: Ultrasonic safety override preventing collisions.

### 4.8 Module 8: Research Analytics (Steps 13-14)
- **Performance Dashboard**: Bar charts comparing A* vs ML across energy metrics.
- **Genkit AI Analysis**: Automated performance summary and trade-off analysis.

### 4.9 Module 9: Data Management (Steps 15-16)
- **Statistics**: Consolidated table of Mean ± SD for all map types.
- **Export**: Full experimental dataset in CSV and JSON.

---

## 5. Technical Architecture
- **Frontend**: Next.js 15, ShadCN UI, Tailwind.
- **AI**: Genkit with Gemini 2.5 Flash.
- **Logic**: Real-time TypeScript Pathfinding Engine (No mock data).

---
*End of Document*