
# RoboPath AI: Energy-Aware Robotic Navigation Research Platform

RoboPath AI is a high-fidelity simulation and analysis platform designed to compare classical path planning (A*) against supervised artificial neural network (ANN) agents. The project focuses on **energy-aware navigation**, where the objective is to prioritize path smoothness (fewer turns) to maximize robotic battery longevity and mechanical reliability.

## 🚀 Research Problem Statement
Traditional algorithms minimize Euclidean distance, often resulting in complex maneuvers that consume excessive energy during motor reorientation. This project implements a strict energy model: `Energy = Distance + (2.0 × Turns)`, and evaluates how a local-feature ANN agent can outperform A* in terms of total energy efficiency across diverse environments.

## 🛠 Features & Capabilities
- **Standardized Environments**: Map-A (Sparse), Map-B (Medium), Map-C (Dense), Map-D (Corridor), and Map-E (Complex).
- **Automated Research Protocol**: One-click execution of 600 experimental runs (100 scenarios × 1 Baseline + 5 ML Trials).
- **Mandatory Reporting Suite**: Real-time generation of academic comparison tables (Mean ± SD) and % reduction metrics.
- **Local Feature Inference**: Step-wise navigation using [DistanceToGoal, ObstacleFront, ObstacleLeft, ObstacleRight].
- **Ultrasonic Safety Layer**: Real-time sensor-based collision override for ML trials.
- **AI Narrative Analysis**: Automated performance summarization and improvement hypotheses using Genkit AI.

## 🧪 Simulation Architecture
- **Environment**: 20x20 discrete grid world.
- **Decision Space**: Discrete actions (Forward, Turn Left, Turn Right).
- **Persistence**: Exportable JSON/CSV data for SPSS or Python validation.

## 📊 Evaluation Metrics
1. **Total Energy Consumption**: Primary metric for battery efficiency.
2. **Path Length**: Total cell traversals.
3. **Turn Frequency**: Count of direction changes.
4. **Success Rate**: Reliability across complex obstacle configurations.

---
*Developed for robust robotic navigation research based on standardized academic simulation requirements.*
