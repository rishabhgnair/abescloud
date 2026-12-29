"""Generate docs/architecture.png for AbesCloud (Problem 1: NimbusLab)."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

WIDTH, HEIGHT = 1280, 720
BG = "#F8FAFC"
DARK = "#0F172A"
MUTED = "#475569"
BLUE = "#2563EB"
BLUE_BG = "#EFF6FF"
GREEN = "#15803D"
GREEN_BG = "#F0FDF4"
PURPLE = "#6D28D9"
PURPLE_BG = "#F5F3FF"
AMBER = "#B45309"
AMBER_BG = "#FFFBEB"
BORDER = "#CBD5E1"

def load_font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()

def draw_box(draw, xy, fill, outline, title, lines, title_color, title_font, body_font):
    x1, y1, x2, y2 = xy
    draw.rounded_rectangle(xy, radius=16, fill=fill, outline=outline, width=3)
    draw.text((x1 + 22, y1 + 18), title, fill=title_color, font=title_font)
    y = y1 + 54
    for line in lines:
        draw.text((x1 + 22, y), line, fill=DARK, font=body_font)
        y += 25

def draw_arrow(draw, start, end, label, font):
    x1, y1 = start
    x2, y2 = end
    draw.line([start, end], fill=DARK, width=3)
    # Arrowhead
    if x2 > x1:
        draw.polygon([(x2, y2), (x2 - 14, y2 - 8), (x2 - 14, y2 + 8)], fill=DARK)
    elif x2 < x1:
        draw.polygon([(x2, y2), (x2 + 14, y2 - 8), (x2 + 14, y2 + 8)], fill=DARK)
    elif y2 > y1:
        draw.polygon([(x2, y2), (x2 - 8, y2 - 14), (x2 + 8, y2 - 14)], fill=DARK)
    mx, my = (x1 + x2) // 2, (y1 + y2) // 2
    bbox = draw.textbbox((0, 0), label, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.rounded_rectangle((mx - tw // 2 - 8, my - th - 10, mx + tw // 2 + 8, my - 2), radius=6, fill="#FFFFFF", outline=BORDER, width=1)
    draw.text((mx - tw // 2, my - th - 7), label, fill=MUTED, font=font)

def main():
    img = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(img)

    h1 = load_font(34, bold=True)
    h2 = load_font(20, bold=True)
    sub = load_font(17, bold=False)
    body = load_font(16, bold=False)
    small = load_font(14, bold=False)

    # Header
    draw.text((48, 30), "AbesCloud — Technical Architecture", fill=DARK, font=h1)
    draw.text((48, 76), "Problem 1: NimbusLab  |  Roll No: 2500320100916  |  100% Free-Tier Stack (No Card)", fill=MUTED, font=sub)

    # Layer 1: Browser / Users
    draw_box(
        draw,
        (48, 140, 290, 398),
        AMBER_BG,
        AMBER,
        "Users (Browser)",
        [
            "• Admin user",
            "  - Toggle policy",
            "  - Live migrate",
            "  - Consolidate hosts",
            "• Tenant users",
            "  - Own VMs & bill",
            "  - Own events only",
        ],
        AMBER,
        h2,
        body,
    )

    # Layer 2: Frontend (Vercel)
    draw_box(
        draw,
        (355, 140, 625, 398),
        BLUE_BG,
        BLUE,
        "Frontend (Vercel)",
        [
            "React + Vite (JS)",
            "• Login & JWT store",
            "• Host dashboard",
            "• VM create & actions",
            "• Event log & Heatmap",
            "• Billing breakdown",
            "• Waking-server UX",
        ],
        BLUE,
        h2,
        body,
    )

    # Layer 3: Backend (Render)
    draw_box(
        draw,
        (690, 140, 965, 398),
        PURPLE_BG,
        PURPLE,
        "Backend API (Render)",
        [
            "Node.js + Express (JS)",
            "• config.js (single src)",
            "• JWT + bcrypt auth",
            "• Best-Fit / First-Fit",
            "• Lifecycle & migrate",
            "• Event-log billing",
            "• GET /health",
        ],
        PURPLE,
        h2,
        body,
    )

    # Layer 4: Database (Neon Postgres)
    draw_box(
        draw,
        (1030, 140, 1232, 398),
        GREEN_BG,
        GREEN,
        "Neon Postgres",
        [
            "Plain SQL (pg)",
            "• users / tenants",
            "• settings / hosts",
            "• vms",
            "• vm_events",
            "• host_snapshots",
            "• FOR UPDATE locks",
        ],
        GREEN,
        h2,
        body,
    )

    # Arrows between main layers
    draw_arrow(draw, (292, 270), (353, 270), "HTTPS", small)
    draw_arrow(draw, (627, 270), (688, 270), "REST + JWT", small)
    draw_arrow(draw, (967, 270), (1028, 270), "SQL (TLS)", small)

    # Bottom band: Simulated IaaS Cluster
    draw.rounded_rectangle((48, 455, 1232, 665), radius=16, fill="#FFFFFF", outline=BORDER, width=2)
    draw.text((70, 474), "Simulated IaaS Host Cluster (defined once in backend/src/config.js)", fill=DARK, font=h2)
    draw.text((70, 504), "CPU Overcommit: 1.5x (16 physical cores -> 24 vCPU)   |   RAM Overcommit: None (32 GB)   |   Pricing: INR 3/vCPU-hr, INR 0.50/GB-hr", fill=MUTED, font=small)

    for i in range(4):
        x1 = 70 + i * 288
        x2 = x1 + 266
        draw.rounded_rectangle((x1, 536, x2, 642), radius=12, fill=BLUE_BG, outline=BLUE, width=2)
        draw.text((x1 + 16, 550), f"host-{i + 1}", fill=BLUE, font=h2)
        draw.text((x1 + 16, 582), "16 cores | 24 vCPU", fill=DARK, font=body)
        draw.text((x1 + 16, 608), "32 GB RAM | Power State", fill=DARK, font=body)

    # Connect backend down to cluster concept
    draw_arrow(draw, (828, 400), (828, 453), "Row-locked transactions", small)

    out = Path(__file__).parent / "architecture.png"
    img.save(out, "PNG")
    print(f"Saved {out} ({WIDTH}x{HEIGHT})")

if __name__ == "__main__":
    main()
