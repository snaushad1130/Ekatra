from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.modules.catalog.service import load_explore_listings

router = APIRouter(tags=["listings"])


@router.get("/listings")
def read_listings(
    q: str = "",
    city: str = "",
    locality: str = "",
    category: str = "",
    config: str = "",
    min_budget: int | None = Query(default=None, ge=0),
    max_budget: int | None = Query(default=None, ge=0),
    min_area: int | None = Query(default=None, ge=0),
    min_plot: int | None = Query(default=None, ge=0),
    beds: int | None = Query(default=None, ge=0),
    baths: int | None = Query(default=None, ge=0),
    status: str = "",
    possession: str = "",
    builder: str = "",
    rera: bool = False,
    amenities: list[str] = Query(default=[]),
    group: bool = False,
    min_interested: int | None = Query(default=None, ge=0),
    max_group_min: int | None = Query(default=None, ge=0),
    sort: str = "relevance",
    offset: int = Query(default=0, ge=0, le=10000),
    db: Session = Depends(get_db),
) -> dict:
    return load_explore_listings(
        db,
        {
            "q": q,
            "city": city,
            "locality": locality,
            "category": category,
            "config": config,
            "min_budget": min_budget,
            "max_budget": max_budget,
            "min_area": min_area,
            "min_plot": min_plot,
            "beds": beds,
            "baths": baths,
            "status": status,
            "possession": possession,
            "builder": builder,
            "rera": rera,
            "amenities": amenities,
            "group": group,
            "min_interested": min_interested,
            "max_group_min": max_group_min,
            "sort": sort,
            "offset": offset,
        },
    )
