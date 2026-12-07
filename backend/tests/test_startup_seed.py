"""Unit tests for the startup seed and the allowed CORS origins."""

import unittest
from unittest.mock import MagicMock, patch

from app.core.config import PRODUCTION_FRONTEND_ORIGIN, Settings
from app.services.startup_seed import seed_if_empty


@patch("scripts.seed_romania_hubs.seed_romania_hubs", return_value=7)
@patch("app.services.startup_seed.SessionLocal")
@patch("app.services.startup_seed.engine")
class TestSeedIfEmpty(unittest.TestCase):
    @staticmethod
    def _arrange(engine: MagicMock, session_cls: MagicMock, lock: bool, first_site) -> None:
        engine.begin.return_value.__enter__.return_value.execute.return_value.scalar.return_value = lock
        session_cls.return_value.__enter__.return_value.scalars.return_value.first.return_value = first_site

    def test_seeds_when_empty(self, engine, session_cls, seed) -> None:
        self._arrange(engine, session_cls, lock=True, first_site=None)
        self.assertEqual(seed_if_empty(), 7)
        seed.assert_called_once_with(use_live_gee=False)

    def test_skips_when_sites_exist(self, engine, session_cls, seed) -> None:
        self._arrange(engine, session_cls, lock=True, first_site="some-id")
        self.assertEqual(seed_if_empty(), 0)
        seed.assert_not_called()

    def test_skips_when_another_instance_is_seeding(self, engine, session_cls, seed) -> None:
        self._arrange(engine, session_cls, lock=False, first_site=None)
        self.assertEqual(seed_if_empty(), 0)
        seed.assert_not_called()


class TestCorsOrigins(unittest.TestCase):
    def test_production_frontend_survives_env_override(self) -> None:
        settings = Settings(
            _env_file=None, GEE_PROJECT_ID="test", BACKEND_CORS_ORIGINS=["https://other.example/"]
        )
        self.assertEqual(settings.cors_origins, ["https://other.example", PRODUCTION_FRONTEND_ORIGIN])


if __name__ == "__main__":
    unittest.main()
