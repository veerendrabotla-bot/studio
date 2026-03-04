# RoboPath AI: Research Presentation Script
## Topic: Energy-Aware Path Planning in Discrete Grid Worlds

---

### **1. Introduction & Research Problem (1 minute)**
"Good morning, Professor. Today I am presenting **RoboPath AI**, a research platform I developed to compare classical path planning against Supervised Machine Learning agents, with a specific focus on **Energy-Aware Navigation**."

"Traditional algorithms like A* are often configured to minimize Euclidean distance. However, in physical robotics, frequent turning is mechanically expensive and consumes significant battery power. Our research hypothesis is that a local-feature-based ML agent can achieve higher energy efficiency by prioritizing path smoothness over absolute shortest distance."

---

### **2. Technology Stack & The Python Question (1 minute)**
"Technically, the platform is built using **Next.js 15 and TypeScript**. I chose this over a traditional Python stack for two specific reasons:
1. **Accessibility**: It provides a zero-installation, interactive environment that runs instantly in any browser.
2. **High-Fidelity Visualization**: It allows us to watch the ML agent perform step-wise inference in real-time on a 20x20 grid, which is much more effective for demonstrating navigation behavior than static Python plots."

"**Important Note**: No mock data is used. Every path is calculated live by my A* engine, and all energy metrics are derived from a strict mathematical model. If further offline analysis is needed, the platform can export all 600 trials directly to CSV for use in Python's Matplotlib or SPSS."

---

### **3. The Research Workflow (3 minutes)**

#### **Module 1-4: Environment & Reproducibility**
"We begin with environment configuration. A key feature here is the **Global Seed Value**. This ensures **Research Reproducibility**. By sharing a fixed seed, any peer reviewer can recreate the exact same obstacle configuration to verify my findings."

#### **Module 5-7: A* Baseline & Energy Modeling**
"We generate three A* baselines: Shortest, Alternative, and Smooth. We apply our energy formula: **Energy = Distance + (Penalty × Turns)**. By adjusting the turning penalty, we see exactly how Joules are consumed by each path variant."

#### **Module 8-12: ML Training & Online Simulation**
"We then extract local feature vectors—Distance to Goal and Obstacle proximity—to train our agent. In the **Live Simulation**, the ML agent performs 'Online Inference.' We've even included an **Ultrasonic Safety Layer** to prevent collisions during the learning phase."

#### **Module 13-16: Analytics & Export**
"Finally, we use **Genkit AI** to generate a performance narrative. We calculate **Mean ± Standard Deviation** for all 600 runs across 5 map types, which can then be exported for academic review."

---

### **4. Conclusion**
"In summary, RoboPath AI proves that prioritizing energy efficiency over distance can significantly extend robotic battery life. Thank you, Professor. I am now open for any technical questions."