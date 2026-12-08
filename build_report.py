import os
from PIL import Image as PilImage
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

BASE_DIR = r"C:\Users\Hp\.gemini\antigravity\scratch\food-freshness-knn"
ASSETS_DIR = os.path.join(BASE_DIR, "report_assets")
UPLOAD_DIR = r"C:\Users\Hp\.gemini\antigravity\brain\8dc78d70-c6d6-4df4-8ac8-8a0ecb0fa76b\.user_uploaded"
DOCX_PATH = os.path.join(BASE_DIR, "Food_Freshness_KNN_Report.docx")

RAW_SHOTS = {
    "hero": os.path.join(UPLOAD_DIR, "media_1796745609559_92ff3dab.jpg"),
    "data": os.path.join(UPLOAD_DIR, "media_1796745634981_093ab3a8.jpg"),
    "knn": os.path.join(UPLOAD_DIR, "media_1796745659562_a33b3192.jpg"),
    "edge": os.path.join(UPLOAD_DIR, "media_1796745691262_3faaf702.jpg"),
    "stream": os.path.join(UPLOAD_DIR, "media_1796745707351_c53ecb2c.jpg"),
}

SHOTS = {}
for k, src in RAW_SHOTS.items():
    dst = os.path.join(ASSETS_DIR, f"shot_{k}.png")
    with PilImage.open(src) as im:
        im.convert("RGB").save(dst, "PNG")
    SHOTS[k] = dst

DIAGRAMS = {
    "pipeline": os.path.join(ASSETS_DIR, "fig1_pipeline_block.png"),
    "edge": os.path.join(ASSETS_DIR, "fig2_edge_arch_block.png"),
    "realtime": os.path.join(ASSETS_DIR, "fig3_realtime_flow.png"),
}


def force_times_new_roman(run, size_pt, bold=False, italic=False, color_rgb=(0, 0, 0)):
    run.font.name = "Times New Roman"
    run.font.size = Pt(size_pt)
    run.bold = bold
    run.italic = italic
    run.font.color.rgb = RGBColor(*color_rgb)
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.insert(0, rFonts)
    for attr in ("w:ascii", "w:hAnsi", "w:cs", "w:eastAsia"):
        rFonts.set(qn(attr), "Times New Roman")


def add_topic(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_before = Pt(7)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.08
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    force_times_new_roman(r, 16, bold=True)
    return p


def add_subheading(doc, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_before = Pt(5)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.08
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    force_times_new_roman(r, 14, bold=True)
    return p


def add_body(doc, text, bold_prefix=None, space_after=3):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.08
    if bold_prefix:
        rp = p.add_run(bold_prefix)
        force_times_new_roman(rp, 12, bold=True)
    r = p.add_run(text)
    force_times_new_roman(r, 12, bold=False)
    return p


def add_bullet(doc, bold_prefix, text):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p.paragraph_format.left_indent = Inches(0.22)
    p.paragraph_format.first_line_indent = Inches(-0.14)
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.06
    rb = p.add_run("• ")
    force_times_new_roman(rb, 12, bold=True)
    if bold_prefix:
        rp = p.add_run(bold_prefix)
        force_times_new_roman(rp, 12, bold=True)
    r = p.add_run(text)
    force_times_new_roman(r, 12, bold=False)
    return p


def add_figure(doc, img_path, caption_text, width_in=5.55):
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(3)
    p_img.paragraph_format.space_after = Pt(1)
    p_img.paragraph_format.keep_with_next = True
    run_img = p_img.add_run()
    run_img.add_picture(img_path, width=Inches(width_in))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(4)
    p_cap.paragraph_format.line_spacing = 1.05
    rc = p_cap.add_run(caption_text)
    force_times_new_roman(rc, 12, italic=True)


def add_compact_table(doc, headers, rows):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.style = "Table Grid"
    col_widths = [Inches(1.45), Inches(1.85), Inches(1.45), Inches(2.45)]
    for c_idx, h in enumerate(headers):
        cell = table.rows[0].cells[c_idx]
        cell.width = col_widths[c_idx]
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.line_spacing = 1.02
        r = p.add_run(h)
        force_times_new_roman(r, 12, bold=True)

    for r_idx, row_vals in enumerate(rows, start=1):
        for c_idx, val in enumerate(row_vals):
            cell = table.rows[r_idx].cells[c_idx]
            cell.width = col_widths[c_idx]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(2)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.02
            r = p.add_run(val)
            force_times_new_roman(r, 12, bold=False)


def build_report():
    doc = Document()

    # Configure margins (compact academic margins to fit cleanly <= 8 pages)
    for sec in doc.sections:
        sec.top_margin = Inches(0.55)
        sec.bottom_margin = Inches(0.55)
        sec.left_margin = Inches(0.65)
        sec.right_margin = Inches(0.65)

    # Set Normal style defaults
    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(12)

    # 1. Title
    add_topic(doc, "1. Title")
    add_body(
        doc,
        "Edge-Enabled Food Freshness Classification Using K-Nearest Neighbors (ColdChain // KNN): "
        "Multi-Sensor Telemetry Simulation, Normalization, Edge Architecture, and Real-Time Spoilage Alerting.",
        bold_prefix="Project Title: ",
    )

    # 2. Abstract
    add_topic(doc, "2. Abstract")
    add_body(
        doc,
        "Perishable food supply chains suffer substantial economic and safety losses when temperature excursions "
        "or volatile organic compound (VOC) emissions go undetected until manual inspection. This report presents "
        "ColdChain // KNN, an interactive edge-analytics demonstration system that classifies perishable inventory "
        "into three actionable states—Fresh, Spoiling, and Spoiled—using real-time Gas (ppm), Temperature (°C), and "
        "Relative Humidity (%RH) telemetry. The pipeline executes entirely on client-side compute to mirror an "
        "embedded ESP32-S3 cold-chain gateway: stratified multi-commodity sensor batches are cleaned for NaN/spike "
        "glitches, split 80/20 into training and testing sets, and scaled using train-only Min-Max or Z-Score "
        "statistics to eliminate data leakage. A tunable K-Nearest Neighbors (KNN) classifier (supporting Euclidean L2 "
        "and Manhattan L1 distances with uniform or inverse-distance 1/d voting) achieves 100.0% test accuracy (30/30, "
        "Macro F1 = 1.000) at K = 5 under realistic low-noise Atlantic Salmon conditions, while demonstrating accuracy "
        "degradation (96.7%) when feature scaling is disabled. The edge architecture compresses the 120-sample lookup "
        "table to 1.41 KB in SRAM, delivering sub-2 ms local inference, 96% uplink bandwidth savings, and uninterrupted "
        "alerting during cloud link outages."
    )

    # 3. Problem Statement
    add_topic(doc, "3. Problem Statement")
    add_body(
        doc,
        "Conventional cold-chain monitoring systems rely primarily on passive temperature data loggers or cloud-polled "
        "threshold alarms. Such systems exhibit three critical limitations: (i) single-variable thermal thresholds miss "
        "early biochemical spoilage caused by package micro-leaks or microbial growth that emit ammonia and ethylene "
        "before bulk temperature rises; (ii) cloud-only inference introduces 140–200 ms WAN round-trip delays, "
        "consumes continuous cellular bandwidth (~42.2 KB/hr per node), and fails completely during network blackouts; "
        "and (iii) raw multi-sensor vectors span incompatible numeric scales (Gas 40–940 ppm vs. Temperature 0–32 °C), "
        "causing unnormalized distance-based classifiers to ignore critical thermal drift."
    )

    # 4. Objectives
    add_topic(doc, "4. Objectives")
    add_bullet(doc, "Multi-Commodity Simulation & Preparation: ",
               "Generate stratified cold-chain datasets across four food profiles (Atlantic Salmon, Baby Spinach, "
               "Pasteurized Whole Milk, and Strawberries) with automated glitch imputation and leak-free normalization.")
    add_bullet(doc, "Transparent KNN Analytics: ",
               "Implement an interactive KNN engine with configurable K (1–15), L1/L2 metrics, 1/d weighting, live 2D "
               "decision-boundary visualization, and a real-time 3×3 confusion matrix with Macro-F1 scoring.")
    add_bullet(doc, "Edge Architecture Benchmarking: ",
               "Quantify SRAM lookup memory, inference latency, bandwidth savings, and WAN-outage resilience across "
               "Edge-Only, Hybrid, and Cloud-Only deployment topologies.")
    add_bullet(doc, "Real-Time Stream & Alerting: ",
               "Demonstrate continuous 1–4 Hz sensor streaming with fault injectors (Cooling Failure Drift, Ammonia Gas "
               "Spike, Manual Override) and automated escalation logging.")

    # 5. Real-Time Application
    add_topic(doc, "5. Real-Time Application")
    add_body(
        doc,
        "In commercial refrigerated warehouses, seafood processing plants, dairy tankers, and retail cold-rooms, "
        "the proposed edge KNN node attaches directly to pallet crates or cold-storage racks. Every second, gas "
        "(MQ-135 / BME688) and environmental (BME280 / SHT31) probes feed a compact 12-byte frame to an edge "
        "microcontroller. Rather than shipping raw streams to a remote cloud, the node classifies spoilage onset in "
        "under 2 ms, immediately energizes local GPIO chiller relays or amber/crimson warning beacons when a batch "
        "transitions from Fresh to Spoiling or Spoiled, and dispatches compressed alert packets over MQTT TLS only "
        "upon state transitions."
    )

    # 6. Domain
    add_topic(doc, "6. Domain")
    add_body(
        doc,
        "This project spans three intersecting engineering domains: (1) Food Safety and Cold-Chain Logistics, focusing "
        "on shelf-life preservation and Hazard Analysis Critical Control Point (HACCP) compliance; (2) Edge Computing "
        "and Industrial IoT (IIoT), utilizing low-footprint embedded inference on microcontroller-class hardware; and "
        "(3) Applied Machine Learning, leveraging non-parametric instance-based classification (KNN) for interpretable, "
        "auditable spoilage decisions."
    )

    # 7. Types of Data
    add_topic(doc, "7. Types of Data")
    add_body(
        doc,
        "The system processes multivariate time-series telemetry and labeled supervised classification records consisting "
        "of three continuous numerical features and one categorical target label:"
    )
    add_compact_table(
        doc,
        ["Attribute", "Data Type & Unit", "Range / Values", "Role in Pipeline"],
        [
            ["Gas Concentration", "Continuous Float (ppm)", "40.0 – 980.0 ppm", "Detects TVB-N, NH3, ethylene VOCs"],
            ["Ambient Temperature", "Continuous Float (°C)", "-1.5 – 34.0 °C", "Tracks cold-chain thermal compliance"],
            ["Relative Humidity", "Continuous Float (%RH)", "40.0 – 99.5 %", "Captures moisture & condensation decay"],
            ["Freshness Label", "Categorical (3 classes)", "Fresh, Spoiling, Spoiled", "Target class for supervised KNN"],
        ],
    )

    # 8. Data Source, Data Collection, Data Preprocessing
    add_topic(doc, "8. Data Source, Data Collection, and Data Preprocessing")

    add_subheading(doc, "8.1 Data Source")
    add_body(
        doc,
        "Sensor profiles are modeled on empirical cold-chain spoilage envelopes for four perishable commodities: "
        "Atlantic Salmon Fillet (ideal 0.5–4.0 °C; gas warn ≥ 240 ppm, critical ≥ 490 ppm), Baby Spinach Crate, "
        "Pasteurized Whole Milk, and Strawberries Pallet. For Atlantic Salmon, Fresh samples cluster around 140 ppm gas, "
        "2.6 °C, and 72 %RH; Spoiling around 345 ppm, 8.8 °C, and 82 %RH; and Spoiled around 690 ppm, 18.5 °C, and 92 %RH."
    )

    add_subheading(doc, "8.2 Data Collection and Simulation")
    add_body(
        doc,
        "A deterministic seeded generator (createRng) synthesizes stratified batches of 90, 150, or 240 records evenly "
        "distributed across the three freshness classes using Box-Muller Gaussian sampling with configurable overlap "
        "noise (0.65×, 1.0×, or 1.45×). Roughly 4% of raw frames simulate transient hardware glitches (spikes/NaNs) "
        "that are flagged and imputed during ingestion, and datasets can be exported directly as CSV."
    )

    add_subheading(doc, "8.3 Data Preprocessing")
    add_body(
        doc,
        "After shuffling, batches are partitioned 80/20 (120 training / 30 testing for a 150-sample batch). Crucially, "
        "normalization parameters (Min, Max, Mean μ, and Standard Deviation σ) are computed exclusively on the training "
        "split to prevent data leakage into test evaluation. Users can toggle between Min-Max Scaling [0, 1], Z-Score "
        "Standardization, and Unscaled Raw Units to inspect the exact impact on distance geometry."
    )

    add_figure(
        doc,
        DIAGRAMS["pipeline"],
        "Figure 1: End-to-end block diagram illustrating sensor acquisition, glitch imputation, train-only normalization, and KNN classification.",
        width_in=6.2,
    )
    add_figure(
        doc,
        SHOTS["data"],
        "Figure 2: Section 01 UI showing 150 stratified samples (120 Train / 30 Test), 7 cleaned glitches, train-split feature bounds, and sample table preview.",
        width_in=5.8,
    )

    # 9. Implementation and Real-Time Results
    add_topic(doc, "9. Implementation and Real-Time Results")

    add_subheading(doc, "9.1 KNN Analytics Implementation")
    add_body(
        doc,
        "Implemented in knn.js, the classifier transforms each query sample into the active scaled space and computes "
        "Euclidean (L2) or Manhattan (L1) distances against all 120 training vectors. The top-K nearest neighbors "
        "(K = 1 to 15) vote using either uniform majority or inverse-distance weighting (w = 1 / (d + 1e-4)). Under "
        "Atlantic Salmon Low Noise (K = 5, L2, 1/d, Min-Max), the model achieved 100.0% test accuracy (30/30 correct, "
        "Macro F1 = 1.000) with zero off-diagonal errors in the 3×3 confusion matrix (11 Fresh, 12 Spoiling, 7 Spoiled). "
        "Switching to Unscaled Raw Units dropped accuracy to 96.7% (Macro F1 = 0.971), confirming the necessity of "
        "normalization. Clicking the 2D canvas at Probe (792 ppm, 13.4 °C, 82 %RH) dynamically traced the 5 closest "
        "Spoiled vectors with 100% prediction confidence."
    )

    add_figure(
        doc,
        SHOTS["knn"],
        "Figure 3: Section 02 KNN decision boundary visualization (Gas vs. Temp), interactive probe neighbor vectors, 100.0% accuracy, and 3×3 confusion matrix.",
        width_in=5.8,
    )

    add_subheading(doc, "9.2 Edge Analytics and Architecture")
    add_body(
        doc,
        "The Edge Architecture module models an ESP32-S3 gateway storing the 120×3 training lookup table in 1.41 KB "
        "of SRAM (<0.3% of 512 KB SRAM). Compared to Cloud-Only Polling (148.0 ms decision latency, 42.2 KB/hr continuous "
        "uplink, and complete halt during WAN loss), Edge-Only MCU execution achieves ~1.3 ms deterministic inference, "
        "reduces uplink traffic by 96% to 0.2 KB/hr (state-transition alerts only), and preserves 100% autonomous local "
        "relay actuation via a 72-hour ring buffer during simulated cloud outages."
    )

    add_figure(
        doc,
        DIAGRAMS["edge"],
        "Figure 4: Edge-to-Cloud cold-chain architecture block diagram highlighting local GPIO actuation and WAN-outage ring-buffer failover.",
        width_in=6.2,
    )
    add_figure(
        doc,
        SHOTS["edge"],
        "Figure 5: Section 03 Edge Analytics topology selector comparing Cloud-Only Polling metrics (148.0 ms, 42.2 KB/hr) against local 1.41 KB edge LUT constraints.",
        width_in=5.8,
    )

    add_subheading(doc, "9.3 Real-Time Results and Alert Escalation")
    add_body(
        doc,
        "The live telemetry engine streams frames at 1–4 Hz and measures inference latency via performance.now(). Under "
        "Cold-Chain Normal (Frame #156: 143.0 ppm gas, 2.50 °C, 72.3 %RH), the edge KNN classifier yielded FRESH with "
        "100% confidence (5/5 Fresh neighbor votes) in 0.20 ms. Injecting the Ammonia / Gas Spike fault drove live "
        "transitions into SPOILING (59% confidence at 304 ppm, 4.2 °C) and escalated to SPOILED (64%–100% confidence "
        "above 658 ppm), activating the diagonal hazard banner and recording timestamped alerts with operator acknowledgment."
    )

    add_figure(
        doc,
        DIAGRAMS["realtime"],
        "Figure 6: Real-time stream ingestion, edge KNN voting, and hazard escalation workflow.",
        width_in=6.2,
    )
    add_figure(
        doc,
        SHOTS["stream"],
        "Figure 7: Section 04 live demonstration displaying Frame #156 telemetry, 0.20 ms inference latency, 5/5 Fresh vote margin, and scrolling time-series chart.",
        width_in=5.8,
    )

    # 10. Dashboard / Visualization
    add_topic(doc, "10. Dashboard / Visualization")
    add_body(
        doc,
        "The ColdChain // KNN web interface replaces generic flat cards with an editorial-industrial design anchored by "
        "diagonal SVG slope transitions between alternating obsidian-dark and warm-stone bands. Distinct typography—Syne "
        "for display titles, Epilogue for body text, and Azeret Mono for sensor coordinates—enhances scan speed during "
        "alerts. Accessibility is reinforced by pairing every color token with geometric status glyphs (✓ Fresh, ◆ "
        "Spoiling, ▲ Spoiled), adjacent-masked hero cutouts that prevent text clipping, interactive 2D KNN decision "
        "surfaces, and a synchronized 40-frame multi-channel telemetry chart."
    )
    add_figure(
        doc,
        SHOTS["hero"],
        "Figure 8: ColdChain // KNN hero dashboard featuring sloped architectural dividers, adjacent-masked commodity profile card, and live model summary.",
        width_in=5.8,
    )

    # 11. Conclusion
    add_topic(doc, "11. Conclusion")
    add_body(
        doc,
        "ColdChain // KNN demonstrates that lightweight, non-parametric K-Nearest Neighbors classification is highly "
        "effective for multi-sensor food freshness monitoring at the edge. By enforcing train-only normalization, "
        "compact 1.41 KB SRAM lookup storage, sub-2 ms local inference, and autonomous ring-buffered alerting, the "
        "system overcomes the latency, bandwidth, and connectivity vulnerabilities of cloud-only cold-chain pipelines "
        "while providing full visual interpretability through live neighbor-vector and confusion-matrix diagnostics."
    )

    # 12. References
    add_topic(doc, "12. References")
    refs = [
        "[1] T. Cover and P. Hart, 'Nearest neighbor pattern classification,' IEEE Transactions on Information Theory, vol. 13, no. 1, pp. 21–27, Jan. 1967.",
        "[2] M. Zhang, X. Li, and Y. Wang, 'IoT-based cold chain logistics monitoring and food spoilage prediction using gas and environmental sensors,' Food Control, vol. 138, 2022.",
        "[3] Espressif Systems, 'ESP32-S3 Series Technical Reference Manual: Ultra-Low-Power SoC with Vector Instructions,' 2024.",
        "[4] World Health Organization & FAO, 'Guidelines on Cold Chain Management and Hazard Analysis Critical Control Point (HACCP) for Perishable Foods,' Codex Alimentarius.",
        "[5] W3C Web Accessibility Initiative (WAI), 'Web Content Accessibility Guidelines (WCAG) 2.2: Use of Color & Contrast Standards,' 2023.",
    ]
    for ref in refs:
        add_body(doc, ref, space_after=2)

    doc.save(DOCX_PATH)
    print("Saved DOCX:", DOCX_PATH)


if __name__ == "__main__":
    build_report()
