import math

class TrajectoryAnalyzer:
    """
    Shaxslarning harakat yo'li va yo'nalishini tahlil qiluvchi sinf.
    """

    @staticmethod
    def calculate_direction(points: list[tuple[float, float]], min_distance: float = 20.0) -> str:
        """
        Berilgan (x, y) nuqtalar ro'yxatidan umumiy harakat yo'nalishini aniqlaydi.
        
        Args:
            points: [(x1, y1), (x2, y2), ...] vaqt bo'yicha saralangan nuqtalar.
            min_distance: Yo'nalishni aniqlash uchun minimal siljish masofasi (piksellarda).
        
        Returns:
            "Noma'lum", "To'xtagan", "Chapga", "O'ngga", "Tepaga", "Pastga" yoki oraliq yo'nalishlar.
        """
        if len(points) < 2:
            return "Noma'lum"

        # Boshlang'ich va oxirgi nuqtalarni yoki o'rtacha siljishni olamiz
        # Shovqinni kamaytirish uchun boshlang'ich 10% va oxirgi 10% nuqtalar o'rtachasini olamiz
        n = len(points)
        window = max(1, n // 10)
        
        start_x = sum(p[0] for p in points[:window]) / window
        start_y = sum(p[1] for p in points[:window]) / window
        
        end_x = sum(p[0] for p in points[-window:]) / window
        end_y = sum(p[1] for p in points[-window:]) / window

        dx = end_x - start_x
        dy = end_y - start_y  # Y o'qi pastga qarab o'sadi (rasmlarda)

        distance = math.sqrt(dx**2 + dy**2)
        if distance < min_distance:
            return "To'xtagan"

        angle = math.degrees(math.atan2(dy, dx))
        
        # Burchaklarni (degrees) tahlil qilish:
        # 0: O'ngga, 90: Pastga (ekran kordinatalari), +/- 180: Chapga, -90: Tepaga
        if -22.5 <= angle < 22.5:
            return "O'ngga"
        elif 22.5 <= angle < 67.5:
            return "Pastga-O'ngga"
        elif 67.5 <= angle < 112.5:
            return "Pastga"
        elif 112.5 <= angle < 157.5:
            return "Pastga-Chapga"
        elif angle >= 157.5 or angle < -157.5:
            return "Chapga"
        elif -157.5 <= angle < -112.5:
            return "Tepaga-Chapga"
        elif -112.5 <= angle < -67.5:
            return "Tepaga"
        elif -67.5 <= angle < -22.5:
            return "Tepaga-O'ngga"
            
        return "Noma'lum"
