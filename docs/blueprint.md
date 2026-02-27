# **App Name**: RoboPath AI

## Core Features:

- Map & Scenario Generation Interface: Allows users to define grid dimensions, select map types (e.g., random, corridor, maze), set a global random seed for reproducibility, and automatically generate start-goal pairs. Triggers the backend API for creation.
- Interactive Map Visualization: Graphically renders the 20x20 grid world, obstacles, and the specified start and goal points. Provides toggleable display for A* and ML-generated paths with clear visual distinctions.
- Path Planning Execution Control: Enables users to initiate single runs of A* or the supervised ML navigation agent for a given map and scenario, providing real-time feedback and progress indicators.
- Detailed Path Metrics Display: Presents comprehensive metrics for computed paths, including energy cost, path length, and number of turns, in an easy-to-read comparison format for A* vs. ML results.
- AI Performance Analysis Tool: An AI tool that analyzes the quantitative metrics and visual characteristics of the ML agent's paths compared to A*'s, providing natural language insights into performance trade-offs and potential areas for model improvement or hyperparameter tuning.
- Experiment Automation & Reporting Dashboard: Provides an interface to configure and run the full experiment protocol (e.g., 1 A* run, 5 ML trials per scenario). Displays aggregated results like mean, standard deviation, and success rate in tabular and/or chart form.
- Map & Scenario Repository: Allows users to browse, load, and manage previously generated and saved maps and scenarios from the backend's file-based storage, ensuring full reproducibility of experiments.

## Style Guidelines:

- The visual design draws inspiration from concepts of technological precision and data efficiency. The primary color, evoking a sense of trust and depth, is a sophisticated deep blue (#2258CB).
- The background color is a heavily desaturated, light variant of the primary hue, providing a clean and professional canvas (#EEF3F9) that enhances content readability.
- An accent color, analogous to the primary but in the teal spectrum (#1C8FAC), is used for highlights and interactive elements, providing a refreshing contrast without overwhelming the primary palette.
- For a modern, scientific feel, headlines utilize 'Space Grotesk' (sans-serif), lending a distinctive tech aesthetic. Body text employs 'Inter' (sans-serif) for its neutral, highly legible characteristics, ideal for presenting data and detailed information.
- Employ a set of clean, minimalist line icons to represent actions and data types, aligning with a professional, tech-focused interface (e.g., gear for settings, robot outline for agents, arrow paths for navigation).
- A dashboard-style layout featuring a persistent left-hand navigation sidebar for different functional sections (Map Generation, Experiments, Results). The main content area dynamically displays interactive elements, visualizations, and data tables, prioritizing clear hierarchy and whitespace for an uncluttered user experience.
- Subtle, fluid animations will enhance user interaction, such as smooth transitions for path drawing on the grid, animated data updates in charts, and distinctive loading states or progress bars during computation processes to provide clear feedback.