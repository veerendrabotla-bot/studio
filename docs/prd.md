# Product Requirements Document (PRD): RoboPath AI
## Version 1.0 - Energy-Aware Robotic Navigation Research Platform

---

## 1. Executive Summary
RoboPath AI is a high-fidelity simulation and analysis platform designed to validate the hypothesis that supervised Artificial Neural Networks (ANN) can outperform classical path planning algorithms (A*) in "Energy-Aware" navigation scenarios. Traditional algorithms focus on minimizing Euclidean distance, which often results in frequent mechanical turns that consume significant battery power and increase wear on robotic actuators. This platform implements a strict energy model: `Energy = Distance + (2.0 × Turns)` and provides a 16-step automated research workflow to evaluate, train, and compare navigation agents across diverse environments.

---

## 2. Project Goals & Objectives
### 2.1 Core Research Objectives
- **Energy Optimization**: Prioritize path smoothness (fewer turns) over absolute distance to maximize mechanical longevity.
- **Algorithm Comparison**: Provide a side-by-side baseline between distance-optimal A* and energy-aware ML models.
- **Automated Research Protocol**: Enable the execution of 600 standardized experimental runs (100 scenarios × 1 Baseline + 5 ML Trials).
- **Academic Reporting**: Automatically generate Mean ± Standard Deviation (SD) tables and Genkit AI-powered performance narratives.

### 2.2 Success Metrics
- **Success Rate**: % of trials where the agent reaches the goal without collision.
- **Energy Efficiency**: Average Joules consumed per successful run.
- **Path Smoothness**: Average number of turns per 20-cell traversal.
- **Model Convergence**: Achievement of >85% validation accuracy during supervised training.

---

## 3. User Personas
### 3.1 Lead Researcher (Admin)
- **Goal**: Configure environments, define energy penalties, and execute the full protocol.
- **Requirement**: Needs deep access to hyperparameter tuning and raw data exports (CSV/JSON).

### 3.2 Lab Technician
- **Goal**: Run simulations and verify real-time inference behavior.
- **Requirement**: Needs an intuitive visualization of the 20x20 grid and live inference logs.

---

## 4. Functional Requirements (The 16-Step Workflow)

### 4.1 Module 1: Authentication (Step 1)
- **Requirement**: Secure login/register system for multiple research team members.
- **Feature**: Session persistence and activity logging (Audit Trail).

### 4.2 Module 2: Environment Configuration (Steps 2-3)
- **Grid World**: A 20x20 discrete grid.
- **Map Architectures**:
  - **Map-A (Sparse)**: 10-15% obstacle density.
  - **Map-B (Medium)**: 20-25% obstacle density.
  - **Map-C (Dense)**: 30-35% obstacle density.
  - **Map-D (Corridor)**: Structured linear passages.
  - **Map-E (Mixed)**: Clustered and random obstacles.
- **Interaction**: Manual toggle of obstacles, start point (Robot), and goal point (Node).

### 4.3 Module 3: A* Baseline Planning (Steps 4-5)
- **Algorithms**:
  - **Shortest A***: Distance weight = 1.0, Turn Penalty = 0.
  - **Weighted A***: Distance weight = 1.5 (Alternative pathing).
  - **Energy-Aware A***: Distance weight = 1.0, Turn Penalty = 2.0 (Reference for ML).
- **Visualization**: Multi-color path overlays (Sky Blue, Emerald, Amber).

### 4.4 Module 4: Energy Modeling (Steps 6-7)
- **Mathematical Model**: $E = \sum d + (P \times \sum t)$
  - $d$: Unit distance (1.0 J).
  - $P$: Turn Penalty (Adjustable 0.0 - 5.0 J).
  - $t$: Count of 90-degree changes in orientation.
- **Evaluation**: Comparative table showing J/path for all A* variants.

### 4.5 Module 5: Training Data Preparation (Steps 8-9)
- **Scenario Generator**: Automated generation of 5-10 distinct start-goal pairs on the current map.
- **Dataset Factory**: Extraction of local feature vectors from the "Smooth A*" reference path.
- **Feature Matrix**:
  1. `DistanceToGoal`: Manhattan distance.
  2. `ObstacleFront`: Binary (0/1).
  3. `ObstacleLeft`: Binary (0/1).
  4. `ObstacleRight`: Binary (0/1).
- **Label**: Optimal action (`Forward`, `Left`, `Right`).

### 4.6 Module 6: ANN Development (Steps 10-11)
- **Hyperparameters**: Adjustable Hidden Layers, Neurons, Learning Rate, Epochs, and Batch Size.
- **Training Monitor**: Real-time LineChart showing Loss, Training Accuracy, and Validation Accuracy.
- **Persistence**: Capability to save trained weights for the inference phase.

### 4.7 Module 7: Live Simulation (Step 12)
- **Online Inference**: Step-wise movement where the model predicts the next action based on local sensing.
- **Safety Layer**: Ultrasonic safety override that prevents the robot from moving into an obstacle even if the ML model predicts it.
- **Visualization**: Animated "Robot" moving on the grid with a trail.

### 4.8 Module 8: Research Analytics (Steps 13-14)
- **Performance Dashboard**: Bar charts comparing A* vs ML across energy, length, and turns.
- **Genkit AI Analysis**: Automated generation of:
  - Executive summary of performance.
  - Trade-off analysis (e.g., "ML agent saves energy but increases path length by 8%").
  - Improvement hypotheses.

### 4.9 Module 9: Data Management (Steps 15-16)
- **Statistics**: Consolidated table of Mean ± SD for all 5 map types.
- **Export**: Full experimental dataset in CSV (for SPSS/Python) and JSON.
- **System Logs**: Detailed debug view of every state change and calculation.

---

## 5. Technical Architecture

### 5.1 Frontend Stack
- **Framework**: Next.js 15 (App Router).
- **Styling**: Tailwind CSS + ShadCN UI.
- **Icons**: Lucide-React.
- **Visuals**: Recharts (for training and comparison metrics).

### 5.2 AI Implementation (Genkit)
- **Model**: Gemini 2.5 Flash.
- **Prompting**: Structured Handlebars templates for academic performance summaries.
- **Output**: JSON Schema-validated analysis objects.

### 5.3 Pathfinding & Research Engine (TypeScript)
The platform utilizes a native TypeScript engine for all real-time robotic navigation research. 
- **A* Engine**: Priority-queue based implementation with configurable heuristics.
- **ML Agent Simulator**: A heuristic-driven supervised learning inference engine that extracted local feature vectors at every step.
- **No Mock Data**: All data is computed live; no static JSON files or pre-recorded paths are used in the research workflow.

---

## 6. UI/UX Design Specifications
### 6.1 Layout
- **Sidebar Navigation**: Grouped by "Workflow Modules" (1-16).
- **Main Content**: Large 20x20 Grid display (Aspect-Ratio Square) for visualization.
- **Metric Cards**: Real-time digital readouts for Energy (J) and Step Count.

### 6.2 Visual Hierarchy
- **Primary Color**: Blue (`hsl(221, 71%, 46%)`) for active research actions.
- **Success State**: Emerald for goal reach.
- **Warning State**: Amber for turns/energy consumption.
- **Danger State**: Red for collisions/safety overrides.

---

## 7. Mathematical Constraints & Logic
### 7.1 Grid Constraints
- Grid Size: 20x20 fixed.
- Diagonal Movement: Forbidden (Manhattan distance only).
- Turn Definition: Change in current velocity vector $\{dx, dy\}$.

### 7.2 Energy Model Verification
- A straight path of 10 cells must equal exactly 10.0 J (assuming Penalty=0).
- A path of 10 cells with 2 turns at 2.0 J penalty must equal 14.0 J.

---

## 8. Development Roadmap
### 8.1 Phase 1: Environment & Baselines (Completed)
- Implementation of Grid, Seeded RNG, and A* Planning algorithms.

### 8.2 Phase 2: Learning & Dataset (Completed)
- Implementation of the Dataset Factory and ANN Training visualization.

### 8.3 Phase 3: Live Simulation & Safety (Completed)
- Implementation of the Online Inference Engine and Ultrasonic Safety Overrides.

### 8.4 Phase 4: AI Analysis & Export (Finalized)
- Integration of Genkit for narrative summaries and CSV/JSON export modules.

---

## 9. Appendix: Research Standard Definitions
- **Map-A (Sparse)**: Used for initial calibration of the ANN.
- **Map-D (Corridor)**: The "Gold Standard" for testing turn minimization, as it forces specific mechanical choices.
- **Standard Protocol**: Total of 600 data points collected per research cycle.

---
*End of Document*