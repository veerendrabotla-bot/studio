# RoboPath AI: Energy-Aware Robotic Navigation

RoboPath AI is a high-fidelity simulation and analysis platform for comparing traditional path planning algorithms (A*) against supervised machine learning agents. The core research focus is **energy-aware navigation**, evaluating paths based on base movement cost and the significant energy overhead of mechanical turns.

## 🚀 Core Research Problem

Traditional algorithms like A* minimize **distance**, but ignore the physical reality of robotics: **turns consume more energy than straight paths.** Frequent turns degrade battery life and stress mechanical actuators. This project uses Supervised ML to prioritize "smooth" paths that balance distance and energy efficiency.

## 🛠 Features

- **Standardized Map Categories**: Sparse (Map-A), Medium (Map-B), Dense (Map-C), Corridor (Map-D), and Complex (Map-E).
- **Energy-Aware Model**: Strict implementation of `Energy = Distance + (2.0 × Turns)`.
- **Supervised ML Agent**: Decision-making via discrete action prediction (Forward, Left, Right) based on local features.
- **Ultrasonic Safety Layer**: Real-time sensor-based collision override for ML trials.
- **Automated Research Protocol**: One-click execution of 600 experimental runs (100 scenarios × 1 A* + 5 ML trials).
- **Mandatory Reporting**: Real-time generation of comparison tables including Mean, Standard Deviation, and % Reduction.

## 🧪 Simulation Architecture

- **Grid System**: 20x20 discrete world.
- **ML Features**: The agent senses Distance to Goal, Obstacle Front, Obstacle Left, and Obstacle Right.
- **Safety**: An integrated safety layer mimics ultrasonic sensors to prevent collisions if the ML model predicts an unsafe move.

## 📊 Evaluation Metrics

1. **Total Energy Consumption**: Primary metric for battery longevity.
2. **Path Length**: Total number of cells traversed.
3. **Smoothness (Turns)**: Count of direction changes.
4. **Success Rate**: Reliability across complex maps.

---
*Developed for robust robotic navigation research and simulation based on prescribed academic requirements.*
