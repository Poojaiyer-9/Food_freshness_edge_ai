import os
import matplotlib.pyplot as plt
import matplotlib.patches as patches

OUT_DIR = r"C:\Users\Hp\.gemini\antigravity\scratch\food-freshness-knn\report_assets"
os.makedirs(OUT_DIR, exist_ok=True)

plt.rcParams["font.family"] = "Times New Roman"


def draw_box(ax, x, y, w, h, title, body, fc="#F7F5EE", ec="#111815", lw=1.6, title_color="#111815"):
    box = patches.FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.02,rounding_size=0.025",
        facecolor=fc, edgecolor=ec, linewidth=lw
    )
    ax.add_patch(box)
    ax.text(x + w / 2, y + h * 0.68, title, ha="center", va="center",
            fontsize=10.5, fontweight="bold", color=title_color, family="Times New Roman")
    ax.text(x + w / 2, y + h * 0.30, body, ha="center", va="center",
            fontsize=8.8, color="#24302B", family="Times New Roman")


def draw_arrow(ax, x1, y1, x2, y2, label="", color="#111815"):
    ax.annotate(
        "", xy=(x2, y2), xytext=(x1, y1),
        arrowprops=dict(arrowstyle="-|>,head_width=0.28,head_length=0.45", lw=1.6, color=color)
    )
    if label:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        ax.text(mx, my + 0.04, label, ha="center", va="bottom",
                fontsize=8.2, fontweight="bold", color=color, family="Times New Roman",
                bbox=dict(boxstyle="round,pad=0.12", fc="white", ec="none", alpha=0.85))


def make_pipeline_diagram():
    fig, ax = plt.subplots(figsize=(10, 2.7), dpi=300)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 2.7)
    ax.axis("off")

    draw_box(ax, 0.15, 0.55, 2.0, 1.55, "1. Sensor Acquisition",
             "MQ-135 Gas (ppm)\nBME280 Temp (°C) & RH (%)\n4 Commodity Profiles", fc="#EAF6F0", ec="#066E45")
    draw_box(ax, 2.65, 0.55, 2.15, 1.55, "2. Data Preparation",
             "4% Glitch Imputation\n80/20 Train-Test Split\nTrain-Only Min-Max / Z-Score", fc="#F3EFE4", ec="#111815")
    draw_box(ax, 5.30, 0.55, 2.15, 1.55, "3. KNN Analytics",
             "L2 / L1 Distance Scan\nTop-K Neighbors (K=1..15)\nInverse Distance (1/d) Vote", fc="#FEF6E6", ec="#9A5800")
    draw_box(ax, 7.95, 0.55, 1.90, 1.55, "4. Output Decision",
             "Fresh / Spoiling / Spoiled\nConfidence Score (%)\nConfusion Matrix & F1", fc="#FDECEC", ec="#A61B1B")

    draw_arrow(ax, 2.19, 1.32, 2.61, 1.32, "Raw Frame")
    draw_arrow(ax, 4.84, 1.32, 5.26, 1.32, "Scaled [0,1]")
    draw_arrow(ax, 7.49, 1.32, 7.91, 1.32, "Class Vote")

    ax.text(5.0, 2.45, "End-to-End Data Collection, Preprocessing & KNN Classification Pipeline",
            ha="center", va="center", fontsize=11, fontweight="bold", family="Times New Roman", color="#111815")
    plt.tight_layout(pad=0.2)
    fig.savefig(os.path.join(OUT_DIR, "fig1_pipeline_block.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def make_edge_arch_diagram():
    fig, ax = plt.subplots(figsize=(10, 3.2), dpi=300)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 3.2)
    ax.axis("off")

    draw_box(ax, 0.15, 0.95, 2.0, 1.5, "Cold-Room Probe",
             "MQ-135 + BME280\n12 Bytes/Frame @ 1 Hz\nI²C / ADC Bus", fc="#F3EFE4", ec="#111815")
    draw_box(ax, 2.75, 0.95, 2.35, 1.5, "ESP32-S3 Edge Node",
             "Train-Fit Scaler LUT\n1.41 KB Quantized SRAM\nKNN Inference (< 2 ms)", fc="#E3F8EE", ec="#066E45", lw=2.2)
    draw_box(ax, 5.75, 1.75, 1.95, 1.05, "Local Actuation",
             "Chiller Relay Boost\nBeacon & Quarantine", fc="#FEF6E6", ec="#9A5800")
    draw_box(ax, 5.75, 0.35, 1.95, 1.05, "Ring Buffer Failover",
             "72-Hr Local Event Log\nZero Data Loss Offline", fc="#EAE3D2", ec="#111815")
    draw_box(ax, 8.20, 0.95, 1.65, 1.5, "Cloud Broker",
             "MQTT TLS Sync\n0.2 KB/hr Alerts\nFleet Dashboard", fc="#EEF3FA", ec="#1E3A8A")

    draw_arrow(ax, 2.19, 1.70, 2.71, 1.70, "SPI / I²C")
    draw_arrow(ax, 5.14, 2.02, 5.71, 2.28, "GPIO")
    draw_arrow(ax, 5.14, 1.35, 5.71, 0.88, "WAN Down")
    draw_arrow(ax, 7.74, 0.92, 8.16, 1.42, "MQTT")
    ax.annotate(
        "", xy=(8.16, 1.57), xytext=(5.14, 1.57),
        arrowprops=dict(arrowstyle="-|>,head_width=0.25,head_length=0.4", lw=1.5, color="#066E45")
    )
    ax.text(6.72, 1.57, "State Alerts", ha="center", va="center",
            fontsize=8.0, fontweight="bold", color="#066E45", family="Times New Roman",
            bbox=dict(boxstyle="round,pad=0.14", fc="white", ec="none", alpha=0.95))

    ax.text(5.0, 3.00, "Edge-to-Cloud Cold-Chain Architecture with Offline Ring-Buffer Resilience",
            ha="center", va="center", fontsize=11, fontweight="bold", family="Times New Roman", color="#111815")
    plt.tight_layout(pad=0.2)
    fig.savefig(os.path.join(OUT_DIR, "fig2_edge_arch_block.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


def make_realtime_flow_diagram():
    fig, ax = plt.subplots(figsize=(10, 2.8), dpi=300)
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 2.8)
    ax.axis("off")

    draw_box(ax, 0.15, 0.65, 2.0, 1.45, "Live Stream (1–4 Hz)",
             "Normal / Cooling Drift\nGas Spike / Manual Probe\n40-Frame Rolling Chart", fc="#F3EFE4", ec="#111815")
    draw_box(ax, 2.65, 0.65, 2.15, 1.45, "Edge KNN Classifier",
             "Normalize Query Vector\nCompute K=5 Distances\nMargin & Confidence (%)", fc="#E3F8EE", ec="#066E45")
    draw_box(ax, 5.30, 1.45, 2.0, 0.95, "Fresh (Nominal)",
             "Keep Cold Storage\nRelay Idle", fc="#EAF6F0", ec="#066E45")
    draw_box(ax, 5.30, 0.25, 2.0, 0.95, "Spoiling / Spoiled",
             "Amber Warning / Red Crit\nQuarantine + Audio Alert", fc="#FDECEC", ec="#A61B1B")
    draw_box(ax, 7.80, 0.65, 2.05, 1.45, "Escalation & Audit",
             "Timestamped Alert Log\nOperator Ack Control\nCloud Telemetry Sync", fc="#FEF6E6", ec="#9A5800")

    draw_arrow(ax, 2.19, 1.38, 2.61, 1.38, "Telemetry")
    draw_arrow(ax, 4.84, 1.55, 5.26, 1.90, "Safe")
    draw_arrow(ax, 4.84, 1.15, 5.26, 0.72, "Breach")
    draw_arrow(ax, 7.34, 0.72, 7.76, 1.25, "Log Event")

    ax.text(5.0, 2.58, "Real-Time Telemetry Streaming, Decision Classification & Escalation Flow",
            ha="center", va="center", fontsize=11, fontweight="bold", family="Times New Roman", color="#111815")
    plt.tight_layout(pad=0.2)
    fig.savefig(os.path.join(OUT_DIR, "fig3_realtime_flow.png"), dpi=300, bbox_inches="tight")
    plt.close(fig)


if __name__ == "__main__":
    make_pipeline_diagram()
    make_edge_arch_diagram()
    make_realtime_flow_diagram()
    print("Diagrams generated successfully.")
