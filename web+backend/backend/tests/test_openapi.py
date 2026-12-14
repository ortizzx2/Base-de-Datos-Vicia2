from pathlib import Path

import yaml
from openapi_spec_validator import validate_spec


def test_repository_openapi_contract_is_valid():
    contract = Path(__file__).resolve().parents[2] / "Vicia2_API_openapi.yaml"
    with contract.open(encoding="utf-8") as source:
        spec = yaml.safe_load(source)
    validate_spec(spec)
