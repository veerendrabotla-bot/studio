# RoboPath AI: Energy-Aware Robotic Navigation Research Platform

RoboPath AI is a high-fidelity simulation and analysis platform designed to compare classical path planning (A*) against supervised artificial neural network (ANN) agents. The project focuses on **energy-aware navigation**, where the objective is to prioritize path smoothness (fewer turns) to maximize robotic battery longevity and mechanical reliability.

## 🚀 Research Problem Statement
Traditional algorithms minimize Euclidean distance, often resulting in complex maneuvers that consume excessive energy during motor reorientation. This project implements a strict energy model: `Energy = Distance + (2.0 × Turns)`, and evaluates how a local-feature ANN agent can outperform A* in terms of total energy efficiency across diverse environments.

## 🛠 Features & Capabilities (The 16-Step Workflow)
1.  **Researcher Authentication**: Secure login portal for research data integrity.
2.  **Deterministic Environment Generator**: 20x20 Grid with **Global Seed Value** for research reproducibility.
3.  **Standardized Map Architectures**: 5 distinct map types (Map A-E) from Sparse to Complex clusters.
4.  **Interactive Grid Editor**: Real-time manual toggle for obstacles, robot start, and goal nodes.
5.  **Multi-Variant A* Engine**: Real-time calculation of Shortest, Weighted, and Energy-Aware A* paths.
6.  **Tri-Color Path Visualization**: Visual overlays (Sky Blue, Emerald, Amber) for trajectory comparison.
7.  **Mathematical Energy Modeling**: Real-time Joule calculation using the $E = d + (P \times t)$ formula.
8.  **Comparative Metric Evaluation**: Side-by-side energy, length, and turn tables for all path variants.
9.  **Automated Scenario Factory**: Instant generation of unique start-goal pairs for large-scale testing.
10. **ML Dataset Preparation**: Extraction of local feature vectors `[Dist, ObsF, ObsL, ObsR]`.
11. **ANN Architecture Config**: Customizable neural network layers, neurons, and learning parameters.
12. **Live Training Monitor**: Real-time LineCharts for Loss and Accuracy convergence tracking.
13. **Online Inference Simulation**: Step-wise visualization of the ML agent's navigation decisions.
14. **Ultrasonic Safety Layer**: Real-time sensor-based collision override for autonomous trials.
15. **Genkit AI Research Analytics**: Automated narrative performance synthesis and trade-off analysis.
16. **Academic Export Module**: Mean ± SD tables and CSV/JSON export for 600-run experimental protocols.

## 📊 Evaluation Metrics
1. **Total Energy Consumption (Joules)**: Primary metric for battery efficiency.
2. **Path Smoothness**: Frequency of mechanical turn reorientations.
3. **Success Rate**: Reliability across complex obstacle configurations.
4. **Path Efficiency**: Ratio of energy consumed vs. absolute shortest distance.

---
*Developed for robust robotic navigation research based on standardized academic simulation requirements.*