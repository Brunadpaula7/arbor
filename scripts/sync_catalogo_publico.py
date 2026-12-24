"""Publica no GitHub somente os dados já públicos do catálogo e da equipe.
Nenhuma credencial do ERP, leitura de cadastro privado ou download de fotos.
"""
from __future__ import annotations
import datetime as dt
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

ORIGIN = "https://arbor-backend.arborimoveis-bruna.workers.dev"
DESTINATION = Path(__file__).resolve().parents[1] / "dados" / "catalogo.json"
MAX_BYTES = 20 * 1024 * 1024

def codigo(value):
    raw = str(value or "").strip().upper()
    match = re.fullmatch(r"AR-?(\d{1,6})[A-Z]?", raw)
    return "AR-" + str(int(match[1])) if match else ""

def baixar(path):
    request = urllib.request.Request(ORIGIN + path, headers={"User-Agent": "Arbor-Catalogo-Publico/1.0", "Accept": "application/json, application/xml"})
    with urllib.request.urlopen(request, timeout=30) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Resposta pública acima do limite")
    return data

def parse_feed(raw):
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():
        raise ValueError("Declarações XML não permitidas")
    root = ET.fromstring(raw)
    for element in root.iter():
        element.tag = element.tag.split("}")[-1]
    listings = root.findall(".//Listing")
    if not listings:
        raise ValueError("Catálogo público sem imóveis; manter a última cópia válida")
    rows, seen = [], set()
    fields = {
        "tipo": ("PropertyType", "Category", "UsageType"),
        "empreendimento": ("DevelopmentName", "BuildingName", "CondominiumName"),
        "valor": ("ListPrice",), "valor_aluguel": ("RentalPrice",),
        "area_privativa": ("LivingArea", "UsableArea"),
        "area_total": ("TotalArea", "BuiltArea", "ConstructionArea", "PropertyArea"),
        "area_terreno": ("LotArea", "LandArea", "SiteArea"),
        "quartos": ("Bedrooms",), "suites": ("Suites", "SuiteCount", "NumberOfSuites"),
        "banheiros": ("Bathrooms", "BathroomCount"),
        "vagas": ("Garage", "GarageSpaces", "ParkingSpaces"),
        "orientacaoSolar": ("SunFace", "SolarOrientation", "Orientation"),
        "condominio": ("PropertyAdministrationFee", "MaintenanceFee", "CondoFee"),
        "iptu": ("YearlyTax", "IPTU", "PropertyTax", "PropertyTaxValue", "AnnualPropertyTax", "YearlyPropertyTax", "YearlyTaxes", "Taxes", "Tax", "MunicipalTax", "MonthlyPropertyTax"),
        "descricao": ("Description",),
    }
    def read(node, key):
        e = node.find(key) if node is not None else None
        return "".join(e.itertext()).strip() if e is not None else ""
    def first(node, keys):
        return next((text for key in keys if (text := read(node, key))), "")
    for listing in listings:
        code = codigo(read(listing, "ListingID"))
        if not code or code in seen:
            raise ValueError("Código público ausente ou duplicado")
        seen.add(code)
        details, location = listing.find("Details"), listing.find("Location")
        row = {key: first(details, keys) for key, keys in fields.items()}
        row.update(id=code, titulo=read(listing, "Title"), bairro=read(location, "Neighborhood"), cidade=read(location, "City"))
        row["empreendimento"] = row["empreendimento"] or first(listing, ("DevelopmentName", "BuildingName", "CondominiumName"))
        row["operacao"] = first(details, ("TransactionType", "BusinessType", "ListingType")) or first(listing, ("TransactionType", "PublicationType")) or ("Venda e Aluguel" if row["valor"] and row["valor_aluguel"] else "Aluguel" if row["valor_aluguel"] else "Venda")
        features = ["".join(e.itertext()).strip().lower() for e in listing.findall("Details/Features/Feature")]
        row["features"] = ",".join(features)
        row["mobiliado"] = "Sim" if any("furnished" in item for item in features) else "Não"
        row["fotos"] = [url for e in listing.findall("Media/Item") if e.get("medium", "image") == "image" and (url := "".join(e.itertext()).strip()).startswith("https://")]
        rows.append(row)
    publish_date = read(root.find("Header"), "PublishDate")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}T[\d:.]+Z", publish_date):
        raise ValueError("Referência das fotos inválida")
    return rows, publish_date

def parse_team(raw, ids):
    data = json.loads(raw)
    if not isinstance(data.get("membros"), list) or not data["membros"]:
        raise ValueError("Equipe pública inválida")
    members = []
    for source in data["membros"]:
        if not isinstance(source, dict) or not isinstance(source.get("id"), str) or not isinstance(source.get("nome"), str) or source.get("grupo") not in ("comercial", "administrativo") or not isinstance(source.get("imoveis"), list):
            raise ValueError("Membro público inválido")
        # Lista explícita: não copiar nenhum campo novo ou dado privado do servidor.
        member = {key: source.get(key, "") for key in ("id", "nome", "grupo", "foto", "resumo", "creci", "instagram", "whatsapp", "email")}
        if any(not isinstance(value, str) for value in member.values()):
            raise ValueError("Campo público inválido")
        member["imoveis"] = sorted({code for value in source["imoveis"] if (code := codigo(value)) in ids})
        members.append(member)
    return members

def parse_enterprises(raw, ids):
    data = json.loads(raw)
    if not isinstance(data.get("empreendimentos"), list):
        raise ValueError("Empreendimentos públicos inválidos")
    names = {}
    for item in data["empreendimentos"]:
        if not isinstance(item, dict) or not isinstance(item.get("nome"), str):
            raise ValueError("Nome público inválido")
        code = codigo(item.get("codigo"))
        if code in ids:
            names[code] = item["nome"].strip()
    return [{"codigo": code, "nome": name} for code, name in sorted(names.items()) if name]

def main():
    rows, publish_date = parse_feed(baixar("/feed/vrsync.xml"))
    ids = {item["id"] for item in rows}
    members = parse_team(baixar("/api/site/equipe"), ids)
    enterprises = parse_enterprises(baixar("/api/site/empreendimentos"), ids)
    result = {"version": 1, "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat().replace("+00:00", "Z"), "publishDate": publish_date, "imoveis": rows, "membros": members, "empreendimentos": enterprises}
    payload = json.dumps(result, ensure_ascii=False, separators=(",", ":")) + "\n"
    if len(payload.encode()) > MAX_BYTES:
        raise ValueError("Cópia pública acima do limite")
    DESTINATION.parent.mkdir(parents=True, exist_ok=True)
    temporary = DESTINATION.with_suffix(".tmp")
    temporary.write_text(payload, encoding="utf-8")
    temporary.replace(DESTINATION)
    print(f"Catálogo público atualizado: {len(rows)} imóveis e {len(members)} membros.")

if __name__ == "__main__":
    main()
