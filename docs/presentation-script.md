# RoboPath AI: Research Presentation Script
## Topic: Energy-Aware Path Planning in Discrete Grid Worlds

---

### **1. Introduction & Research Problem (1 minute)**
"Good morning, Professor. Today I am presenting **RoboPath AI**, a research platform I developed to compare classical path planning against Supervised Machine Learning agents, with a specific focus on **Energy-Aware Navigation**."

"Traditional algorithms like A* are often configured to minimize Euclidean distance. However, in physical robotics, frequent turning is mechanically expensive and consumes significant battery power. Our research hypothesis is that a local-feature-based ML agent can achieve higher energy efficiency by prioritizing path smoothness over absolute shortest distance."

---

### **2. Technology Stack & The Python Roadmap (1 minute)**
"The platform is currently built using **Next.js 15 and TypeScript**. While Python is standard for offline analysis, I chose a browser-based stack for the **Initial Research Phase** to provide a zero-installation, interactive environment."

"**Important Note**: No mock data is used. Every path is calculated live by my search engine. However, the system is designed with a **Python/FastAPI Roadmap**. For Phase 2, we can easily offload the mathematical logic to a FastAPI backend to leverage libraries like PyTorch or ROS, while keeping this interactive frontend for visualization."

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