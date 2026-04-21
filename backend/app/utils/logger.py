import logging
import sys


def get_logger(name: str) -> logging.Logger:
    """
    Loyiha uchun standart logger yaratadi.

    Args:
        name: Modul nomi (__name__ bilan ishlating)

    Returns:
        Sozlangan Logger ob'ekti

    Misol:
        from app.utils.logger import get_logger
        logger = get_logger(__name__)
        logger.info("Stream boshlandi")
        logger.error("Xato yuz berdi", exc_info=True)
    """
    logger = logging.getLogger(name)

    if logger.handlers:
        return logger  # Qayta sozlanmasin

    logger.setLevel(logging.DEBUG)

    # Konsol handler
    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(logging.DEBUG)

    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler.setFormatter(formatter)
    logger.addHandler(handler)

    return logger
