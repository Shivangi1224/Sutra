"""Real trade reference datasets: UN/LOCODE ports & ICDs, HS codes, FX rates, and sample payloads."""

from typing import Dict, List, TypedDict
from backend.schemas.common import Currency


class PortInfo(TypedDict):
    locode: str
    name: str
    country: str
    port_type: str  # seaport | icd | airport
    region: str


class HSCodeInfo(TypedDict):
    hs_code: str
    description: str
    sector: str
    chapter: str


UN_LOCODES: Dict[str, PortInfo] = {
    # India Seaports & ICDs
    "INNSA": {"locode": "INNSA", "name": "Nhava Sheva (JNPT)", "country": "IN", "port_type": "seaport", "region": "West India"},
    "INMUN": {"locode": "INMUN", "name": "Mundra Port", "country": "IN", "port_type": "seaport", "region": "West India"},
    "INMAA": {"locode": "INMAA", "name": "Chennai Port", "country": "IN", "port_type": "seaport", "region": "South India"},
    "INTKD": {"locode": "INTKD", "name": "ICD Tughlakabad (New Delhi)", "country": "IN", "port_type": "icd", "region": "North India"},
    "INPAV": {"locode": "INPAV", "name": "Pipavav Port", "country": "IN", "port_type": "seaport", "region": "West India"},
    "INHAZ": {"locode": "INHAZ", "name": "Hazira Port", "country": "IN", "port_type": "seaport", "region": "West India"},
    "INCOK": {"locode": "INCOK", "name": "Cochin Port", "country": "IN", "port_type": "seaport", "region": "South India"},
    "INKOL": {"locode": "INKOL", "name": "Kolkata Port (SMP)", "country": "IN", "port_type": "seaport", "region": "East India"},
    "INVTZ": {"locode": "INVTZ", "name": "Visakhapatnam Port", "country": "IN", "port_type": "seaport", "region": "East India"},
    "INTUT": {"locode": "INTUT", "name": "Tuticorin (V.O. Chidambaranar)", "country": "IN", "port_type": "seaport", "region": "South India"},
    "INBOM": {"locode": "INBOM", "name": "Mumbai Air Cargo (CSMIA)", "country": "IN", "port_type": "airport", "region": "West India"},
    "INDEL": {"locode": "INDEL", "name": "Delhi Air Cargo (IGIA)", "country": "IN", "port_type": "airport", "region": "North India"},
    "INBLR": {"locode": "INBLR", "name": "Bengaluru Air Cargo / ICD Whitefield", "country": "IN", "port_type": "icd", "region": "South India"},
    # Global Destination Ports
    "DEHAM": {"locode": "DEHAM", "name": "Hamburg Port", "country": "DE", "port_type": "seaport", "region": "Europe"},
    "NLRTM": {"locode": "NLRTM", "name": "Rotterdam Port", "country": "NL", "port_type": "seaport", "region": "Europe"},
    "BEANR": {"locode": "BEANR", "name": "Antwerp-Bruges Port", "country": "BE", "port_type": "seaport", "region": "Europe"},
    "GBFXT": {"locode": "GBFXT", "name": "Felixstowe Port", "country": "GB", "port_type": "seaport", "region": "Europe"},
    "AEJEA": {"locode": "AEJEA", "name": "Jebel Ali Port (Dubai)", "country": "AE", "port_type": "seaport", "region": "Middle East"},
    "SAJED": {"locode": "SAJED", "name": "Jeddah Islamic Port", "country": "SA", "port_type": "seaport", "region": "Middle East"},
    "OMSLL": {"locode": "OMSLL", "name": "Port of Salalah", "country": "OM", "port_type": "seaport", "region": "Middle East"},
    "USNYC": {"locode": "USNYC", "name": "Port of New York & New Jersey", "country": "US", "port_type": "seaport", "region": "North America"},
    "USLAX": {"locode": "USLAX", "name": "Port of Los Angeles", "country": "US", "port_type": "seaport", "region": "North America"},
    "SGSIN": {"locode": "SGSIN", "name": "Port of Singapore", "country": "SG", "port_type": "seaport", "region": "Southeast Asia"},
    "CNSHA": {"locode": "CNSHA", "name": "Port of Shanghai", "country": "CN", "port_type": "seaport", "region": "East Asia"},
    "JPYOK": {"locode": "JPYOK", "name": "Port of Yokohama", "country": "JP", "port_type": "seaport", "region": "East Asia"},
}


HS_CODES: Dict[str, HSCodeInfo] = {
    # Textiles & Apparel
    "61091000": {"hs_code": "61091000", "description": "T-shirts, singlets and other vests of cotton, knitted or crocheted", "sector": "textiles", "chapter": "61"},
    "61051000": {"hs_code": "61051000", "description": "Men's or boys' shirts of cotton, knitted or crocheted", "sector": "textiles", "chapter": "61"},
    "62034200": {"hs_code": "62034200", "description": "Men's or boys' trousers, bib and brace overalls, breeches and shorts of cotton", "sector": "textiles", "chapter": "62"},
    "63026090": {"hs_code": "63026090", "description": "Toilet linen and kitchen linen, of terry towelling or similar terry fabrics of cotton", "sector": "textiles", "chapter": "63"},
    "520812": {"hs_code": "520812", "description": "Unbleached plain weave cotton fabrics, weighing >100 g/m2", "sector": "textiles", "chapter": "52"},
    # Auto Parts & Engineering Goods
    "87089900": {"hs_code": "87089900", "description": "Other parts and accessories of motor vehicles", "sector": "auto_parts", "chapter": "87"},
    "84834000": {"hs_code": "84834000", "description": "Gears and gearing; ball or roller screws; gear boxes and speed changers", "sector": "engineering_goods", "chapter": "84"},
    "73181500": {"hs_code": "73181500", "description": "Threaded screws and bolts of iron or steel", "sector": "engineering_goods", "chapter": "73"},
    "85044090": {"hs_code": "85044090", "description": "Static converters and industrial power inverters", "sector": "engineering_goods", "chapter": "85"},
    # Spices, Fruit & Agro
    "08045020": {"hs_code": "08045020", "description": "Fresh or dried guavas, mangoes and mangosteens (Alphonso mangoes)", "sector": "perishables", "chapter": "08"},
    "09042110": {"hs_code": "09042110", "description": "Dried chillies of genus Capsicum, neither crushed nor ground", "sector": "spices", "chapter": "09"},
    "09103020": {"hs_code": "09103020", "description": "Turmeric (Curcuma), dried", "sector": "spices", "chapter": "09"},
    "09093129": {"hs_code": "09093129", "description": "Cumin seeds, neither crushed nor ground", "sector": "spices", "chapter": "09"},
    "10063020": {"hs_code": "10063020", "description": "Basmati rice, semi-milled or wholly milled", "sector": "agro", "chapter": "10"},
    # Pharma & Chemicals
    "30049099": {"hs_code": "30049099", "description": "Medicaments put up in measured doses or retail packings", "sector": "pharma", "chapter": "30"},
    "29333990": {"hs_code": "29333990", "description": "Heterocyclic compounds with nitrogen hetero-atom(s), API intermediates", "sector": "pharma", "chapter": "29"},
    # Leather Goods
    "42022110": {"hs_code": "42022110", "description": "Handbags with outer surface of leather", "sector": "leather", "chapter": "42"},
    "64039990": {"hs_code": "64039990", "description": "Footwear with outer soles of rubber/plastics and uppers of leather", "sector": "leather", "chapter": "64"},
}


# Indicative spot FX rates relative to INR and USD
FX_RATES_TO_INR: Dict[Currency, float] = {
    Currency.INR: 1.0,
    Currency.USD: 84.50,
    Currency.EUR: 91.20,
    Currency.AED: 23.01,
    Currency.GBP: 107.10,
    Currency.SGD: 63.10,
}


def convert_currency(amount: float, from_currency: Currency, to_currency: Currency) -> float:
    """Convert monetary amount deterministically using fixed FX table."""
    if from_currency == to_currency:
        return round(amount, 2)
    amount_inr = amount * FX_RATES_TO_INR[from_currency]
    converted = amount_inr / FX_RATES_TO_INR[to_currency]
    return round(converted, 2)


SAMPLE_EXPORT_DOCS: List[dict] = [
    {
        "doc_type": "commercial_invoice",
        "invoice_no": "EXP/2026-27/0418",
        "exporter": "Tiruppur Knitwear Exports Pvt Ltd",
        "origin_locode": "INMAA",
        "destination_locode": "DEHAM",
        "hs_codes": ["61091000", "63026090"],
        "total_cartons": 240,
        "net_weight_kg": 3840.0,
        "gross_weight_kg": 4120.0,
        "currency": "USD",
        "invoice_total": 34800.0,
    },
    {
        "doc_type": "packing_list",
        "invoice_no": "EXP/2026-27/0419",
        "exporter": "Bharat Precision Auto Components Ltd",
        "origin_locode": "INNSA",
        "destination_locode": "USNYC",
        "hs_codes": ["87089900", "73181500"],
        "total_cartons": 180,
        "net_weight_kg": 8640.0,
        "gross_weight_kg": 9180.0,
        "currency": "USD",
        "invoice_total": 52400.0,
    },
]
