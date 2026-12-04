# Gamma Index Calculator

> **Cross-platform GUI application for radiation therapy QA**

A desktop application built with Python and PyQt6 for computing the **Gamma Index** — the gold standard metric in radiation therapy quality assurance for comparing dose distributions.

![Python](https://img.shields.io/badge/Python-3.9+-blue)
![Platform](https://img.shields.io/badge/Platform-macOS%20|%20Windows%20|%20Linux-green)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## ✨ Features

- **1-D Gamma Index calculation** for PDD and Profile data
- **Configurable parameters**: Dose difference (DD%), Distance-to-agreement (DTA mm), low-dose threshold
- **Global or Local normalisation** modes
- **4 interactive plot tabs**:
  - 📊 Input Data overlay (Reference vs Evaluation)
  - 🎯 Gamma Index with pass/fail coloring
  - 📉 Dose Difference plot
  - 📊 Gamma Histogram with distribution
- **Matplotlib interactive tools**: zoom, pan, save figures
- **Export results** to text file
- **Sample data generator** for testing
- **Multi-threaded computation** (UI stays responsive)

---

## 🚀 Quick Start

### Prerequisites
- Python 3.9 or higher

### Installation

```bash
# Clone or download this folder
cd GI_GUIapp

# Install dependencies
pip install -r requirements.txt

# Run the application
python gamma_index_app.py
```

Or use the shell script:
```bash
chmod +x run.sh
./run.sh
```

### Windows
```cmd
pip install -r requirements.txt
python gamma_index_app.py
```

---

## 📁 Data File Format

Data files are simple **tab-separated text files** with metadata headers.
Lines starting with `#` are comments/metadata.

### PDD (Percentage Depth Dose) Format

```
# Type: PDD
# Unit_Position: mm
# Unit_Dose: %
# Description: 6MV 10x10cm SSD100 - TPS Calculated
# Energy: 6MV
# FieldSize: 10x10
# SSD: 100cm
# Position(mm)	Dose(%)
0.0	45.12
5.0	78.34
10.0	95.67
15.0	100.00
20.0	99.12
...
```

### Profile (Cross-beam) Format

```
# Type: Profile
# Unit_Position: mm
# Unit_Dose: %
# Description: 6MV 10x10cm Crossline Profile at dmax
# Energy: 6MV
# FieldSize: 10x10
# Depth: 15mm
# Direction: Crossline
# Position(mm)	Dose(%)
-150.0	1.23
-140.0	1.56
...
0.0	100.00
...
150.0	1.23
```

### Required Header Fields
| Field | Description | Example |
|-------|-------------|---------|
| `Type` | Data type | `PDD` or `Profile` |
| `Unit_Position` | Position unit | `mm` or `cm` |
| `Unit_Dose` | Dose unit | `%` or `cGy` |

### Optional Header Fields
| Field | Description |
|-------|-------------|
| `Description` | Free-text description |
| `Energy` | Beam energy |
| `FieldSize` | Field size |
| `SSD` | Source-to-surface distance |
| `Depth` | Measurement depth (for profiles) |
| `Direction` | Profile direction |

---

## 🔬 Gamma Index Theory

The Gamma Index (γ) combines **dose difference** and **distance-to-agreement** (DTA) into a single metric:

$$\gamma(\mathbf{r}_r) = \min_{\mathbf{r}_e} \left\{ \sqrt{ \frac{|\mathbf{r}_e - \mathbf{r}_r|^2}{\Delta d^2} + \frac{|D_e(\mathbf{r}_e) - D_r(\mathbf{r}_r)|^2}{\Delta D^2} } \right\}$$

Where:
- **r_r** = reference position, **r_e** = evaluation position
- **ΔD** = dose-difference criterion (e.g., 3%)
- **Δd** = distance-to-agreement criterion (e.g., 3 mm)
- **γ ≤ 1** → **PASS** (within tolerance)
- **γ > 1** → **FAIL** (exceeds tolerance)

### Common Criteria
| Criteria | Use Case |
|----------|----------|
| 3%/3mm | Standard clinical tolerance |
| 2%/2mm | Tighter QA (IMRT/VMAT) |
| 1%/1mm | Commissioning / high-precision |

---

## 🖥 Application Screenshots

The application features 4 interactive plot tabs:

1. **Input Data** — Overlaid reference and evaluation curves
2. **Gamma Index** — γ values with pass (green) / fail (red) regions
3. **Dose Difference** — Point-by-point dose difference
4. **Gamma Histogram** — Distribution of γ values

All plots support **zoom**, **pan**, and **save** via the Matplotlib toolbar.

---

## 📂 Project Structure

```
GI_GUIapp/
├── gamma_index_app.py      # Main application (single file)
├── requirements.txt        # Python dependencies
├── run.sh                  # Shell launcher script
├── README.md               # This file
└── sample_data/            # Example data files
    ├── sample_pdd_reference.txt
    ├── sample_pdd_evaluation.txt
    ├── sample_profile_reference.txt
    └── sample_profile_evaluation.txt
```

---

## 🔧 Troubleshooting

| Problem | Solution |
|---------|----------|
| `ModuleNotFoundError` | Run `pip install -r requirements.txt` |
| Blank window on macOS | Ensure PyQt6 is installed for ARM (`pip install PyQt6`) |
| DPI scaling issues | The app uses Qt "Fusion" style for consistency |

---

## 📄 License

MIT License — free for academic and clinical use.
