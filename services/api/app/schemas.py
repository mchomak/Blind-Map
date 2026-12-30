from typing import Literal
from datetime import datetime
from pydantic import BaseModel

class Place(BaseModel):
    id: str
    name: str
    address: str
    category: str
    keywords: list[str]
    entrance: str | None = None

class Geometry(BaseModel):
    type: Literal['LineString']
    coordinates: list[tuple[float, float]]

class Step(BaseModel):
    id: str
    short: str
    standard: str
    detailed: str
    landmark: str
    distanceM: int
    warnings: list[str]
    requiresConfirmation: bool
    geometry: Geometry

class Route(BaseModel):
    id: str
    versionId: str
    name: str
    originLabel: str
    destinationId: str
    distanceM: int
    durationMin: int
    checkedAt: str
    validUntil: str
    isTest: bool
    warnings: list[str]
    entrance: str
    reason: str | None = None
    steps: list[Step]

class Receipt(BaseModel):
    id: str
    status: str
    createdAt: datetime | None = None
    updatedAt: datetime | None = None
