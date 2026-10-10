"""Domain constants shared by models, routers and validation."""

CATEGORIES: list[str] = [
    "health",
    "travel",
    "books",
    "art",
    "cinema",
    "animals",
    "extreme",
    "lifestyle",
    "edu",
    "games",
]

ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
}

ROLES = ("author", "reader")
