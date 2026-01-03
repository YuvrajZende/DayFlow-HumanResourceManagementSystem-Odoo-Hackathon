"""
Application configuration using Pydantic Settings.

Loads environment variables from .env file and provides type-safe access.
"""

from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional


class Settings(BaseSettings):
    """Application settings loaded from environment variables"""

    # ===========================================
    # DATABASE - Supabase PostgreSQL
    # ===========================================
    SUPABASE_DB_URL: str

    # ===========================================
    # AUTH.JS AUTHENTICATION
    # ===========================================
    # The secret used by Auth.js to sign JWT tokens
    # Must match the AUTH_SECRET in your Next.js .env
    AUTH_SECRET: str

    # Optional: Auth.js URL (for API calls to frontend)
    NEXTAUTH_URL: Optional[str] = "http://localhost:3000"

    # ===========================================
    # APPLICATION SETTINGS
    # ===========================================
    APP_NAME: str = "HRMS API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = True
    
    # CORS Origins (comma-separated)
    ALLOWED_ORIGINS: str = "http://localhost:3000"

    class Config:
        env_file = ".env"
        case_sensitive = True
        extra = "ignore"  # Ignore extra env vars

    @property
    def cors_origins(self) -> list[str]:
        """Parse comma-separated CORS origins into a list"""
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",")]


@lru_cache
def get_settings() -> Settings:
    """
    Get cached settings instance.
    
    Uses lru_cache to ensure settings are only loaded once.
    """
    return Settings()
