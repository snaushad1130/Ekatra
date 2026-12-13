"""Guest home tables and the sample rows the landing page shows."""

import json

from alembic import op
import sqlalchemy as sa

revision = "0002_guest_home"
down_revision = "0001_identity"
branch_labels = None
depends_on = None

SAMPLE = r'''{"cities":["Hyderabad","Bengaluru","Chennai","Pune","Mumbai","Vijayawada","Visakhapatnam"],"categories":[{"name":"Apartment","icon":"building","kind":"apartment","group_name":"Residential"},{"name":"Flat","icon":"building","kind":"flat","group_name":"Residential"},{"name":"Villa","icon":"home","kind":"villa","group_name":"Residential"},{"name":"Independent house","icon":"home","kind":"house","group_name":"Residential"},{"name":"Residential plot","icon":"area","kind":"plot","group_name":"Land"},{"name":"Agricultural land","icon":"layers","kind":"agri","group_name":"Land"},{"name":"Farm land","icon":"layers","kind":"farm","group_name":"Land"},{"name":"Farmhouse","icon":"home","kind":"farmhouse","group_name":"Land"},{"name":"Commercial plot","icon":"area","kind":"commercial-plot","group_name":"Commercial"},{"name":"Office space","icon":"briefcase","kind":"office","group_name":"Commercial"},{"name":"Retail shop","icon":"tag","kind":"retail","group_name":"Commercial"},{"name":"Commercial building","icon":"building","kind":"building","group_name":"Commercial"},{"name":"Industrial property","icon":"layers","kind":"warehouse","group_name":"Industrial"},{"name":"Warehouse","icon":"layers","kind":"warehouse","group_name":"Industrial"}],"builders":[{"seed_key":"bd1","name":"Aurevia Developers","since_year":2009,"projects_delivered":18,"verification":"Approved","logo_tone":0},{"seed_key":"bd2","name":"Kalpavruksha Estates","since_year":2012,"projects_delivered":11,"verification":"Approved","logo_tone":1},{"seed_key":"bd3","name":"Silverbay Constructions","since_year":2005,"projects_delivered":26,"verification":"Approved","logo_tone":2},{"seed_key":"bd4","name":"Vanshika Infra","since_year":2016,"projects_delivered":6,"verification":"Approved","logo_tone":3},{"seed_key":"bd5","name":"Tarangini Realty","since_year":2011,"projects_delivered":14,"verification":"Approved","logo_tone":4},{"seed_key":"bd6","name":"Nirvana Spaces","since_year":2021,"projects_delivered":1,"verification":"Under review","logo_tone":0}],"projects":[{"seed_key":"pj1","builder_seed":"bd1","name":"Aurevia Skyline","city":"Hyderabad","locality":"Kokapet","kind":"apartment","art_seed":3,"construction":"Under construction","possession":"2028-06","status":"Published","rera":"P02400008841"},{"seed_key":"pj2","builder_seed":"bd2","name":"Kalpavruksha Greens","city":"Hyderabad","locality":"Tellapur","kind":"villa","art_seed":6,"construction":"Under construction","possession":"2027-09","status":"Published","rera":"P01100006120"},{"seed_key":"pj3","builder_seed":"bd3","name":"Silverbay Signature","city":"Hyderabad","locality":"Gachibowli","kind":"apartment","art_seed":9,"construction":"Ready to move","possession":"2026-12","status":"Published","rera":"P02400005512"},{"seed_key":"pj4","builder_seed":"bd4","name":"Vanshika Farmlands","city":"Hyderabad","locality":"Chevella","kind":"farm","art_seed":4,"construction":"Ready to move","possession":"2027-03","status":"Published","rera":"N/A (agricultural)"},{"seed_key":"pj5","builder_seed":"bd5","name":"Tarangini Business Bay","city":"Hyderabad","locality":"Financial District","kind":"office","art_seed":2,"construction":"Under construction","possession":"2027-12","status":"Published","rera":"P02400009077"},{"seed_key":"pj6","builder_seed":"bd3","name":"Silverbay Lakeside","city":"Bengaluru","locality":"Whitefield","kind":"apartment","art_seed":7,"construction":"Under construction","possession":"2027-06","status":"Published","rera":"PRM/KA/RERA/1251/446/PR/0001"},{"seed_key":"pj7","builder_seed":"bd1","name":"Aurevia Coastal","city":"Visakhapatnam","locality":"Rushikonda","kind":"apartment","art_seed":5,"construction":"Under construction","possession":"2027-03","status":"Published","rera":"P06120004410"},{"seed_key":"pj8","builder_seed":"bd2","name":"Kalpavruksha Riverfront Plots","city":"Vijayawada","locality":"Gollapudi","kind":"plot","art_seed":8,"construction":"Ready to move","possession":"2026-12","status":"Published","rera":"P06030002281"},{"seed_key":"pj9","builder_seed":"bd5","name":"Tarangini Kharadi Heights","city":"Pune","locality":"Kharadi","kind":"apartment","art_seed":10,"construction":"Under construction","possession":"2028-12","status":"Published","rera":"P52100051234"},{"seed_key":"pj10","builder_seed":"bd1","name":"Aurevia Arcade","city":"Hyderabad","locality":"Hitech City","kind":"retail","art_seed":11,"construction":"Under construction","possession":"2028-03","status":"Pending approval","rera":"P02400010022"},{"seed_key":"pj11","builder_seed":"bd5","name":"Tarangini Logistics Park","city":"Chennai","locality":"Sriperumbudur","kind":"warehouse","art_seed":12,"construction":"Under construction","possession":"2027-06","status":"Published","rera":"N/A (industrial)"}],"properties":[{"seed_key":"p1","project_seed":"pj1","builder_seed":"bd1","group_seed":"g1","title":"3 BHK Lake-view Residence","category":"Apartment","config":"3 BHK","city":"Hyderabad","locality":"Kokapet","price":8000000,"area":1850,"beds":3,"baths":3,"status":"Under construction","listing_status":"Published","art_seed":3},{"seed_key":"p2","project_seed":"pj1","builder_seed":"bd1","group_seed":null,"title":"4 BHK Sky Residence","category":"Apartment","config":"4 BHK","city":"Hyderabad","locality":"Kokapet","price":12500000,"area":2650,"beds":4,"baths":4,"status":"Under construction","listing_status":"Published","art_seed":13},{"seed_key":"p3","project_seed":"pj3","builder_seed":"bd3","group_seed":"g2","title":"2 BHK Ready Home","category":"Apartment","config":"2 BHK","city":"Hyderabad","locality":"Gachibowli","price":9200000,"area":1280,"beds":2,"baths":2,"status":"Ready to move","listing_status":"Published","art_seed":9},{"seed_key":"p4","project_seed":"pj3","builder_seed":"bd3","group_seed":null,"title":"3 BHK Signature Apartment","category":"Apartment","config":"3 BHK","city":"Hyderabad","locality":"Gachibowli","price":13800000,"area":1950,"beds":3,"baths":3,"status":"Ready to move","listing_status":"Published","art_seed":19},{"seed_key":"p5","project_seed":"pj2","builder_seed":"bd2","group_seed":"g3","title":"4 BHK Triplex Villa","category":"Villa","config":"4 BHK","city":"Hyderabad","locality":"Tellapur","price":32000000,"area":4200,"beds":4,"baths":5,"status":"Under construction","listing_status":"Published","art_seed":6},{"seed_key":"p6","project_seed":"pj4","builder_seed":"bd4","group_seed":"g4","title":"20 Gunta Managed Farm Plot","category":"Farm land","config":"20 guntas","city":"Hyderabad","locality":"Chevella","price":3500000,"area":21780,"beds":0,"baths":0,"status":"Ready to move","listing_status":"Published","art_seed":4},{"seed_key":"p7","project_seed":"pj5","builder_seed":"bd5","group_seed":"g5","title":"Grade-A Office Suite","category":"Office space","config":"2,400 sq ft","city":"Hyderabad","locality":"Financial District","price":26400000,"area":2400,"beds":0,"baths":0,"status":"Under construction","listing_status":"Published","art_seed":2},{"seed_key":"p8","project_seed":"pj6","builder_seed":"bd3","group_seed":"g7","title":"3 BHK Lake-facing Apartment","category":"Apartment","config":"3 BHK","city":"Bengaluru","locality":"Whitefield","price":15500000,"area":1720,"beds":3,"baths":3,"status":"Under construction","listing_status":"Published","art_seed":7},{"seed_key":"p9","project_seed":"pj7","builder_seed":"bd1","group_seed":"g8","title":"3 BHK Sea-view Apartment","category":"Apartment","config":"3 BHK","city":"Visakhapatnam","locality":"Rushikonda","price":9800000,"area":1680,"beds":3,"baths":3,"status":"Under construction","listing_status":"Published","art_seed":5},{"seed_key":"p10","project_seed":"pj8","builder_seed":"bd2","group_seed":"g9","title":"200 Sq Yd Residential Plot","category":"Residential plot","config":"200 sq yd","city":"Vijayawada","locality":"Gollapudi","price":5600000,"area":1800,"beds":0,"baths":0,"status":"Ready to move","listing_status":"Published","art_seed":8},{"seed_key":"p11","project_seed":"pj9","builder_seed":"bd5","group_seed":"g6","title":"2 BHK Smart Home","category":"Apartment","config":"2 BHK","city":"Pune","locality":"Kharadi","price":8900000,"area":1080,"beds":2,"baths":2,"status":"Under construction","listing_status":"Published","art_seed":10},{"seed_key":"p12","project_seed":"pj10","builder_seed":"bd1","group_seed":null,"title":"High-street Retail Shop","category":"Retail shop","config":"650 sq ft","city":"Hyderabad","locality":"Hitech City","price":11700000,"area":650,"beds":0,"baths":0,"status":"Under construction","listing_status":"Pending approval","art_seed":11},{"seed_key":"p13","project_seed":"pj11","builder_seed":"bd5","group_seed":null,"title":"30,000 Sq Ft Warehouse","category":"Warehouse","config":"30,000 sq ft","city":"Chennai","locality":"Sriperumbudur","price":78000000,"area":30000,"beds":0,"baths":0,"status":"Under construction","listing_status":"Published","art_seed":12},{"seed_key":"p14","project_seed":"pj3","builder_seed":"bd3","group_seed":null,"title":"3 BHK Premium Flat","category":"Flat","config":"3 BHK","city":"Hyderabad","locality":"Gachibowli","price":11900000,"area":1640,"beds":3,"baths":2,"status":"Ready to move","listing_status":"Published","art_seed":29}],"groups":[{"seed_key":"g1","property_seed":"p1","project_seed":"pj1","builder_seed":"bd1","name":"Kokapet Lake-view 3 BHK Buyers","group_type":"Public","status":"Minimum target reached","regular_price":8000000,"interested_count":16,"verified_count":12,"closing_on":"2026-12-20","tiers":[{"n":5,"price":7800000,"benefit":"Free covered parking","approved":true},{"n":10,"price":7600000,"benefit":"Modular kitchen","approved":true},{"n":20,"price":7400000,"benefit":"Waived club membership","approved":false}]},{"seed_key":"g2","property_seed":"p3","project_seed":"pj3","builder_seed":"bd3","name":"Gachibowli Ready 2 BHK Group","group_type":"Public","status":"Interest received","regular_price":9200000,"interested_count":7,"verified_count":5,"closing_on":"2026-12-10","tiers":[{"n":4,"price":9000000,"benefit":"","approved":true},{"n":8,"price":8800000,"benefit":"Semi-furnishing upgrade","approved":true},{"n":12,"price":8550000,"benefit":"Free 2-year maintenance","approved":true}]},{"seed_key":"g3","property_seed":"p5","project_seed":"pj2","builder_seed":"bd2","name":"Tellapur Villa Collective","group_type":"Public","status":"Open","regular_price":32000000,"interested_count":4,"verified_count":2,"closing_on":"2027-01-10","tiers":[{"n":3,"price":31200000,"benefit":"","approved":true},{"n":6,"price":30400000,"benefit":"Solar rooftop","approved":true},{"n":10,"price":29500000,"benefit":"Landscaping package","approved":false}]},{"seed_key":"g4","property_seed":"p6","project_seed":"pj4","builder_seed":"bd4","name":"Chevella Weekend Farmers","group_type":"Public","status":"Offer confirmed","regular_price":3500000,"interested_count":23,"verified_count":17,"closing_on":"2026-12-22","tiers":[{"n":10,"price":3350000,"benefit":"","approved":true},{"n":20,"price":3200000,"benefit":"1 year free farm management","approved":true},{"n":40,"price":3000000,"benefit":"Free farm-stay nights","approved":true}]},{"seed_key":"g5","property_seed":"p7","project_seed":"pj5","builder_seed":"bd5","name":"FD Office Owners Circle","group_type":"Public","status":"Interest received","regular_price":26400000,"interested_count":3,"verified_count":2,"closing_on":"2027-02-20","tiers":[{"n":3,"price":25800000,"benefit":"","approved":true},{"n":6,"price":25100000,"benefit":"Interior fit-out allowance","approved":true},{"n":10,"price":24300000,"benefit":"Extra car park","approved":false}]},{"seed_key":"g6","property_seed":"p11","project_seed":"pj9","builder_seed":"bd5","name":"Kharadi First Home Buyers","group_type":"Public","status":"Minimum target reached","regular_price":8900000,"interested_count":9,"verified_count":6,"closing_on":"2027-01-25","tiers":[{"n":5,"price":8700000,"benefit":"","approved":true},{"n":12,"price":8450000,"benefit":"Stamp duty assistance","approved":true},{"n":25,"price":8200000,"benefit":"Free modular kitchen","approved":false}]},{"seed_key":"g7","property_seed":"p8","project_seed":"pj6","builder_seed":"bd3","name":"Whitefield Lakeside Group","group_type":"Public","status":"Offer confirmed","regular_price":15500000,"interested_count":13,"verified_count":10,"closing_on":"2026-11-15","tiers":[{"n":5,"price":15100000,"benefit":"","approved":true},{"n":10,"price":14700000,"benefit":"Free car park","approved":true}]},{"seed_key":"g8","property_seed":"p9","project_seed":"pj7","builder_seed":"bd1","name":"Rushikonda Sea-view Buyers","group_type":"Public","status":"Booking in progress","regular_price":9800000,"interested_count":9,"verified_count":8,"closing_on":"2026-10-31","tiers":[{"n":5,"price":9500000,"benefit":"","approved":true},{"n":8,"price":9250000,"benefit":"Furnishing package","approved":true}]},{"seed_key":"g9","property_seed":"p10","project_seed":"pj8","builder_seed":"bd2","name":"Gollapudi Plot Owners","group_type":"Public","status":"Completed","regular_price":5600000,"interested_count":14,"verified_count":12,"closing_on":"2026-09-30","tiers":[{"n":6,"price":5400000,"benefit":"","approved":true},{"n":12,"price":5200000,"benefit":"Free compound wall","approved":true}]},{"seed_key":"g10","property_seed":"p1","project_seed":"pj1","builder_seed":"bd1","name":"Reddy Family & Friends — Skyline","group_type":"Friends & family","status":"Interest received","regular_price":8000000,"interested_count":3,"verified_count":2,"closing_on":"2026-12-20","tiers":[{"n":5,"price":7800000,"benefit":"Free covered parking","approved":true},{"n":10,"price":7600000,"benefit":"Modular kitchen","approved":true}]},{"seed_key":"g11","property_seed":"p5","project_seed":"pj2","builder_seed":"bd2","name":"Mehta Family Villa Plan","group_type":"Friends & family","status":"Open","regular_price":32000000,"interested_count":2,"verified_count":2,"closing_on":"2027-01-10","tiers":[{"n":3,"price":31200000,"benefit":"","approved":true},{"n":6,"price":30400000,"benefit":"Solar rooftop","approved":true}]},{"seed_key":"g12","property_seed":"p11","project_seed":"pj9","builder_seed":"bd5","name":"TCS Colleagues — Kharadi","group_type":"Private","status":"Minimum target reached","regular_price":8900000,"interested_count":6,"verified_count":5,"closing_on":"2027-01-25","tiers":[{"n":5,"price":8700000,"benefit":"","approved":true},{"n":12,"price":8450000,"benefit":"Stamp duty assistance","approved":true}]},{"seed_key":"g13","property_seed":"p4","project_seed":"pj3","builder_seed":"bd3","name":"Gachibowli Doctors Circle","group_type":"Private","status":"Open","regular_price":13800000,"interested_count":2,"verified_count":1,"closing_on":"2027-01-15","tiers":[{"n":4,"price":13400000,"benefit":"","approved":false},{"n":8,"price":13000000,"benefit":"Free maintenance 1 yr","approved":false}]},{"seed_key":"g14","property_seed":"p14","project_seed":"pj3","builder_seed":"bd3","name":"Miyapur Budget Homes","group_type":"Public","status":"Expired","regular_price":11900000,"interested_count":3,"verified_count":2,"closing_on":"2026-10-25","tiers":[{"n":5,"price":11500000,"benefit":"","approved":true}]},{"seed_key":"g15","property_seed":"p2","project_seed":"pj1","builder_seed":"bd1","name":"Kokapet 4 BHK Early Group","group_type":"Public","status":"Cancelled","regular_price":12500000,"interested_count":2,"verified_count":1,"closing_on":"2026-11-20","tiers":[{"n":4,"price":12100000,"benefit":"","approved":false}]},{"seed_key":"g16","property_seed":"p12","project_seed":"pj10","builder_seed":"bd1","name":"Aurevia Arcade Launch Offer","group_type":"Public","status":"Draft","regular_price":11700000,"interested_count":0,"verified_count":0,"closing_on":"2027-03-15","tiers":[{"n":4,"price":11300000,"benefit":"","approved":false},{"n":8,"price":10900000,"benefit":"Signage rights","approved":false}]}],"testimonials":[{"author_name":"Sample buyer, Hyderabad","role":"Placeholder testimonial","body":"Joining a group made the negotiation transparent — we all saw the same builder-approved tiers."},{"author_name":"Sample builder, Bengaluru","role":"Placeholder testimonial","body":"We filled a tower phase faster by offering clear volume pricing to verified buyers."},{"author_name":"Sample buyer, Pune","role":"Placeholder testimonial","body":"I liked that joining didn't commit me to anything until I accepted the final offer."}]}'''


def _id(bind, table, seed_key):
    if table not in {"builders", "projects", "properties", "groups"}:
        raise RuntimeError("unknown table")
    return bind.execute(
        sa.text(f"SELECT id FROM {table} WHERE seed_key = :seed_key"),
        {"seed_key": seed_key},
    ).scalar_one()


def upgrade() -> None:
    op.create_table(
        "cities",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("name", name="uq_cities_name"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_table(
        "categories",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("icon", sa.String(40), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("group_name", sa.String(40), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("name", name="uq_categories_name"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_table(
        "builders",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("since_year", sa.Integer(), nullable=False),
        sa.Column("projects_delivered", sa.Integer(), nullable=False),
        sa.Column("verification", sa.String(40), nullable=False),
        sa.Column("logo_tone", sa.Integer(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_builders_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_builders_verification", "builders", ["verification"])
    op.create_table(
        "projects",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), sa.ForeignKey("builders.id", name="fk_projects_builder_id"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("locality", sa.String(80), nullable=False),
        sa.Column("kind", sa.String(40), nullable=False),
        sa.Column("art_seed", sa.Integer(), nullable=False),
        sa.Column("construction", sa.String(40), nullable=False),
        sa.Column("possession", sa.String(7), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("rera", sa.String(80), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_projects_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_projects_city", "projects", ["city"])
    op.create_index("ix_projects_status", "projects", ["status"])
    op.create_index("ix_projects_builder_id", "projects", ["builder_id"])
    op.create_table(
        "properties",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("project_id", sa.BigInteger(), sa.ForeignKey("projects.id", name="fk_properties_project_id"), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), sa.ForeignKey("builders.id", name="fk_properties_builder_id"), nullable=False),
        sa.Column("group_id", sa.BigInteger(), nullable=True),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("category", sa.String(80), nullable=False),
        sa.Column("config", sa.String(40), nullable=False),
        sa.Column("city", sa.String(80), nullable=False),
        sa.Column("locality", sa.String(80), nullable=False),
        sa.Column("price", sa.BigInteger(), nullable=False),
        sa.Column("area", sa.Integer(), nullable=False),
        sa.Column("beds", sa.Integer(), nullable=False),
        sa.Column("baths", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(40), nullable=False),
        sa.Column("listing_status", sa.String(40), nullable=False),
        sa.Column("art_seed", sa.Integer(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_properties_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_properties_city", "properties", ["city"])
    op.create_index("ix_properties_category", "properties", ["category"])
    op.create_index("ix_properties_status", "properties", ["status"])
    op.create_index("ix_properties_listing_status", "properties", ["listing_status"])
    op.create_index("ix_properties_builder_id", "properties", ["builder_id"])
    op.create_table(
        "groups",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("seed_key", sa.String(16), nullable=False),
        sa.Column("property_id", sa.BigInteger(), sa.ForeignKey("properties.id", name="fk_groups_property_id"), nullable=False),
        sa.Column("project_id", sa.BigInteger(), sa.ForeignKey("projects.id", name="fk_groups_project_id"), nullable=False),
        sa.Column("builder_id", sa.BigInteger(), sa.ForeignKey("builders.id", name="fk_groups_builder_id"), nullable=False),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("group_type", sa.String(40), nullable=False),
        sa.Column("status", sa.String(60), nullable=False),
        sa.Column("regular_price", sa.BigInteger(), nullable=False),
        sa.Column("max_saving", sa.BigInteger(), nullable=False),
        sa.Column("interested_count", sa.Integer(), nullable=False),
        sa.Column("verified_count", sa.Integer(), nullable=False),
        sa.Column("closing_on", sa.Date(), nullable=False),
        sa.Column("tiers", sa.JSON(), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        sa.UniqueConstraint("seed_key", name="uq_groups_seed_key"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )
    op.create_index("ix_groups_status", "groups", ["status"])
    op.create_index("ix_groups_builder_id", "groups", ["builder_id"])
    op.create_index("ix_groups_type_status", "groups", ["group_type", "status"])
    op.create_foreign_key("fk_properties_group_id", "properties", "groups", ["group_id"], ["id"])
    op.create_table(
        "testimonials",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("author_name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(80), nullable=False),
        sa.Column("body", sa.String(500), nullable=False),
        sa.Column("sort_order", sa.Integer(), nullable=False),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
        mysql_collate="utf8mb4_unicode_ci",
    )

    data = json.loads(SAMPLE)
    bind = op.get_bind()
    for index, name in enumerate(data["cities"], start=1):
        bind.execute(
            sa.text("INSERT INTO cities (name, sort_order) VALUES (:name, :sort_order)"),
            {"name": name, "sort_order": index},
        )
    for index, row in enumerate(data["categories"], start=1):
        bind.execute(
            sa.text(
                "INSERT INTO categories (name, icon, kind, group_name, sort_order) "
                "VALUES (:name, :icon, :kind, :group_name, :sort_order)"
            ),
            {**row, "sort_order": index},
        )
    for index, row in enumerate(data["builders"], start=1):
        bind.execute(
            sa.text(
                "INSERT INTO builders "
                "(seed_key, name, since_year, projects_delivered, verification, logo_tone, sort_order) "
                "VALUES (:seed_key, :name, :since_year, :projects_delivered, :verification, :logo_tone, :sort_order)"
            ),
            {**row, "sort_order": index},
        )
    for index, row in enumerate(data["projects"], start=1):
        bind.execute(
            sa.text(
                "INSERT INTO projects "
                "(seed_key, builder_id, name, city, locality, kind, art_seed, construction, possession, status, rera, sort_order) "
                "VALUES (:seed_key, :builder_id, :name, :city, :locality, :kind, :art_seed, :construction, :possession, :status, :rera, :sort_order)"
            ),
            {
                "seed_key": row["seed_key"],
                "builder_id": _id(bind, "builders", row["builder_seed"]),
                "name": row["name"],
                "city": row["city"],
                "locality": row["locality"],
                "kind": row["kind"],
                "art_seed": row["art_seed"],
                "construction": row["construction"],
                "possession": row["possession"],
                "status": row["status"],
                "rera": row["rera"],
                "sort_order": index,
            },
        )
    for index, row in enumerate(data["properties"], start=1):
        bind.execute(
            sa.text(
                "INSERT INTO properties "
                "(seed_key, project_id, builder_id, title, category, config, city, locality, price, area, beds, baths, status, listing_status, art_seed, sort_order) "
                "VALUES (:seed_key, :project_id, :builder_id, :title, :category, :config, :city, :locality, :price, :area, :beds, :baths, :status, :listing_status, :art_seed, :sort_order)"
            ),
            {
                "seed_key": row["seed_key"],
                "project_id": _id(bind, "projects", row["project_seed"]),
                "builder_id": _id(bind, "builders", row["builder_seed"]),
                "title": row["title"],
                "category": row["category"],
                "config": row["config"],
                "city": row["city"],
                "locality": row["locality"],
                "price": row["price"],
                "area": row["area"],
                "beds": row["beds"],
                "baths": row["baths"],
                "status": row["status"],
                "listing_status": row["listing_status"],
                "art_seed": row["art_seed"],
                "sort_order": index,
            },
        )
    for index, row in enumerate(data["groups"], start=1):
        tiers = row["tiers"]
        max_saving = row["regular_price"] - tiers[-1]["price"] if tiers else 0
        bind.execute(
            sa.text(
                "INSERT INTO groups "
                "(seed_key, property_id, project_id, builder_id, name, group_type, status, regular_price, max_saving, interested_count, verified_count, closing_on, tiers, sort_order) "
                "VALUES (:seed_key, :property_id, :project_id, :builder_id, :name, :group_type, :status, :regular_price, :max_saving, :interested_count, :verified_count, :closing_on, :tiers, :sort_order)"
            ),
            {
                "seed_key": row["seed_key"],
                "property_id": _id(bind, "properties", row["property_seed"]),
                "project_id": _id(bind, "projects", row["project_seed"]),
                "builder_id": _id(bind, "builders", row["builder_seed"]),
                "name": row["name"],
                "group_type": row["group_type"],
                "status": row["status"],
                "regular_price": row["regular_price"],
                "max_saving": max_saving,
                "interested_count": row["interested_count"],
                "verified_count": row["verified_count"],
                "closing_on": row["closing_on"],
                "tiers": json.dumps(tiers),
                "sort_order": index,
            },
        )
    for row in data["properties"]:
        if not row["group_seed"]:
            continue
        bind.execute(
            sa.text("UPDATE properties SET group_id = :group_id WHERE seed_key = :seed_key"),
            {"group_id": _id(bind, "groups", row["group_seed"]), "seed_key": row["seed_key"]},
        )
    for index, row in enumerate(data["testimonials"], start=1):
        bind.execute(
            sa.text(
                "INSERT INTO testimonials (author_name, role, body, sort_order) "
                "VALUES (:author_name, :role, :body, :sort_order)"
            ),
            {**row, "sort_order": index},
        )


def downgrade() -> None:
    op.drop_constraint("fk_properties_group_id", "properties", type_="foreignkey")
    op.drop_table("testimonials")
    op.drop_index("ix_groups_type_status", table_name="groups")
    op.drop_index("ix_groups_builder_id", table_name="groups")
    op.drop_index("ix_groups_status", table_name="groups")
    op.drop_table("groups")
    op.drop_index("ix_properties_builder_id", table_name="properties")
    op.drop_index("ix_properties_listing_status", table_name="properties")
    op.drop_index("ix_properties_status", table_name="properties")
    op.drop_index("ix_properties_category", table_name="properties")
    op.drop_index("ix_properties_city", table_name="properties")
    op.drop_table("properties")
    op.drop_index("ix_projects_builder_id", table_name="projects")
    op.drop_index("ix_projects_status", table_name="projects")
    op.drop_index("ix_projects_city", table_name="projects")
    op.drop_table("projects")
    op.drop_index("ix_builders_verification", table_name="builders")
    op.drop_table("builders")
    op.drop_table("categories")
    op.drop_table("cities")
