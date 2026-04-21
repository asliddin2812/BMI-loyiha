import cv2
import numpy as np


# Ranglar palitasi — har bir track_id uchun rang (BGR)
_COLORS = [
    (0, 255, 0),    # yashil
    (255, 128, 0),  # to'q sariq
    (0, 128, 255),  # to'q ko'k
    (255, 0, 255),  # binafsha
    (0, 255, 255),  # moviy
    (255, 255, 0),  # sariq
    (128, 0, 255),  # qizil-binafsha
    (0, 200, 100),  # to'q yashil
]


def get_color(track_id: int) -> tuple[int, int, int]:
    """Track IDga mos rang qaytaradi (takrorlanuvchi)."""
    return _COLORS[track_id % len(_COLORS)]


def draw_detections(
    frame: np.ndarray,
    detections: list[dict],
    show_id: bool = True,
    show_conf: bool = False,
) -> np.ndarray:
    """
    Kadrga aniqlanish ramkalarini va ma'lumotlarini chizadi.

    Args:
        frame:       BGR numpy massivi
        detections:  [{"track_id", "bbox", "center", "conf", ...}]
        show_id:     track_id ni ko'rsatish
        show_conf:   Ishonch darajasini ko'rsatish

    Returns:
        Chizilgan kadr (o'zgartirilgan nusxa)
    """
    frame = frame.copy()

    for det in detections:
        tid = det["track_id"]
        x1, y1, x2, y2 = det["bbox"]
        color = get_color(tid)

        # Bounding box
        cv2.rectangle(frame, (x1, y1), (x2, y2), color, 2)

        # Matn tayyorlash
        label_parts = []
        if show_id:
            label_parts.append(f"ID:{tid}")
        if show_conf:
            label_parts.append(f"{det.get('conf', 0):.2f}")
        label = "  ".join(label_parts)

        if label:
            (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 1)
            cv2.rectangle(frame, (x1, y1 - th - 6), (x1 + tw + 4, y1), color, -1)
            cv2.putText(frame, label, (x1 + 2, y1 - 4),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1)

    return frame


def draw_trajectory(
    frame: np.ndarray,
    points: list[tuple[float, float]],
    track_id: int = 0,
    max_points: int = 50,
) -> np.ndarray:
    """
    Shaxsning harakat yo'lini kadrga chizadi.

    Args:
        frame:      BGR numpy massivi
        points:     [(x, y), ...] — trayektoriya nuqtalari
        track_id:   Rang tanlash uchun
        max_points: Oxirgi necha nuqtani chizish

    Returns:
        Chizilgan kadr
    """
    frame = frame.copy()
    pts = points[-max_points:]
    color = get_color(track_id)

    for i in range(1, len(pts)):
        p1 = (int(pts[i - 1][0]), int(pts[i - 1][1]))
        p2 = (int(pts[i][0]), int(pts[i][1]))
        # Qadimgi nuqtalar aniq bo'lmagan (alpha effekti)
        alpha = i / len(pts)
        thick = max(1, int(3 * alpha))
        cv2.line(frame, p1, p2, color, thick)

    if pts:
        cx, cy = int(pts[-1][0]), int(pts[-1][1])
        cv2.circle(frame, (cx, cy), 5, color, -1)

    return frame
