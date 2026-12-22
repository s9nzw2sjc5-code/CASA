"""Genera casa/lidl.json: ofertas y productos de tienda de Lidl con los precios de una provincia.

La web de Lidl no deja leer sus datos desde otra página, así que este script
los descarga (lo ejecuta GitHub Actions cada día) y la app lee el archivo.

- Ofertas: páginas públicas de Lidl (esta semana, fin de semana, próxima semana,
  y fin de semana que viene). Cada producto trae los precios
  de cada provincia, también el de Lidl Plus y las fechas.
- Resto del surtido de tienda: buscador público de la web.
- casa/lidl-visto.json recuerda lo que la web ha enseñado otros días (con el precio
  sin oferta y el último día que salió), porque Lidl quita los productos al acabar.
Solo se guarda comida y limpieza (nada de bazar).
La provincia se guarda en tools/lidl-region.txt (las tiendas de una provincia
comparten precios).

Uso: python3 tools/lidl.py [provincia]
"""
import html, json, os, re, sys, time, unicodedata, urllib.request
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, '..', 'casa', 'lidl.json')
SEEN = os.path.join(HERE, '..', 'casa', 'lidl-visto.json')
REGION_FILE = os.path.join(HERE, 'lidl-region.txt')
BASE = 'https://www.lidl.es'
SEARCH = BASE + '/q/api/search?locale=es_ES&assortment=ES&version=v2.0.0&q=*&store=1&fetchsize=60&offset='
# Sin «Accept: application/json»: con esa cabecera la API responde 401
HEADERS = {'User-Agent': 'casa-app (uso personal)'}
MADRID = ZoneInfo('Europe/Madrid')
SEEN_MAX = 2500  # productos que se recuerdan, los más recientes
MIN_ITEMS = 40  # menos que esto es un fallo de la web: no se sobrescribe el archivo
# Páginas de ofertas (por orden de prioridad si un producto sale en varias) y su id conocido
PAGES = [
    ('finde', 'super-finde', '10089450'),
    ('semana', 'ofertas-semanales', '10089449'),
    ('finde-proxima', 'super-finde-proxima-semana', '10089609'),
    ('proxima', 'ofertas-proxima-semana', '10088432'),
]


def fetch(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=40) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception:
            time.sleep(2 ** i)
    raise RuntimeError('No se pudo leer ' + url)


def local_day(value):
    """Fecha de Lidl (UTC, p. ej. 2026-11-19T23:00Z) → día en España (2026-11-20)."""
    if not isinstance(value, str) or len(value) < 10:
        return ''
    try:
        dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(MADRID).date().isoformat()
    except ValueError:
        return value[:10]


def group(category):
    if category == 'Food':
        return 'super', 'Alimentación'
    if category == 'F+V':
        return 'fruta', 'Fruta y verdura'
    if category == 'NonFood':
        return 'casa', 'Droguería y hogar'
    parts = [p for p in (category or '').split('/') if p and p != 'Categorías']
    return 'bazar', parts[0] if parts else 'Bazar'


# Solo comida y limpieza: el bazar y lo demás que no es súper no se guarda.
# Lidl clasifica la limpieza del súper dentro de alimentación: se reconoce por el nombre.
CLEANING = re.compile(r'detergent|lejia|friegasuelo|lavavajilla|suavizante|papel higienic|servillet|rollos? de cocina|'
                      r'papel de cocina|bolsas? (de )?basura|estropajo|bayeta|fregona|quitagrasa|desengrasa|ambientador|'
                      r'insecticida|antical|limpiador|limpiahogar|limpiacristal|vitroceramica|gel activador|quitamanchas|'
                      r'multiusos|desinfectante|bloque wc|gel wc|toallitas? (humedas )?(de )?limpieza|lavado a mano')


# Lo que Lidl vende como súper pero no interesa: pañales y toallitas (las de limpieza sí se quedan)
NOT_WANTED = re.compile(r'panal|toallit')


def fold(text):
    return unicodedata.normalize('NFD', text or '').encode('ascii', 'ignore').decode().lower()


# Secciones como las de Mercadona. Manda el nombre, con reglas en orden (la primera que coincide gana);
# la categoría de Lidl («wonCategoryPrimary») solo se usa si el nombre no lo aclara, porque a menudo
# está mal puesta (una hamburguesa en «café», un lomo de cerdo en «limpieza»…).
CURED = r'(curad\w*|iberic\w*|serrano|cocido|ahumad\w*|trufa)'
NAME_SECTIONS = [(re.compile(p), sec) for p, sec in [
    (r'congelad|patatas (gajo|prefritas)|a la romana|\brabas\b|varitas de|palitos de (mar|merluza|pescado)|\bgambon', 'Congelados'),
    (r'\bbebida (vegetal |ecologica )?(de )?(almendras?|avena|soja|arroz|coco)', 'Huevos, leche y mantequilla'),
    (r'\b(vino|vinos|cerveza|sidra|cava|ginebra|whisky|ron|vermut|licor|sangria|tinto de verano)\b', 'Bodega'),
    (r'\b(zumo|zumos|nectar)\b', 'Zumos'),
    (r'\b(agua mineral|refresco|refrescos|cola|tonica|gaseosa|isotonica|limonada|bebida energetica|ice tea)\b|\bte (sabor|al limon|frio)', 'Agua y refrescos'),
    (r'\b(canonigos|rucula|brotes tiernos|lechuga|escarola)\b', 'Fruta y verdura'),
    (r'\b(perro|perros|gato|gatos|mascota|mascotas|huesitos|arena aglomerante)\b', 'Mascotas'),
    (r'\b(cafe (natural|molido|soluble|en grano|crema|descafeinado|gold)|capsulas|infusion|infusiones|cacao soluble)\b|\bte (verde|negro|rojo)', 'Cacao, café e infusiones'),
    (r'\b(pan|panes|barra|baguette|bollo|bolleria|croissant|caracola|napolitana|magdalena|magdalenas|hojaldre|bizcocho|tarta|donut|reganas|picos|tostadas|palmera|focaccia|panettone|rosquillas|panecillo|baston|barqueta|empanada|pandoro)\b|stick de queso', 'Panadería y pastelería'),
    (r'\b(pizza|pizzas|lasana|croqueta|croquetas|empanadilla|tortilla|ensalada|gazpacho|canelones|hummus|guacamole|rollitos de primavera)\b', 'Pizzas y platos preparados'),
    (r'\b(yogur|yogures|bifidus|postre|postres|natillas|flan|cuajada|kefir|arroz con leche|crema de chocolate)\b|linea 0%', 'Postres y yogures'),
    (r'^(?!.*\b(hamburguesa|burger)\b).*\b(cuna de queso|queso de oveja|queso manchego|queso curado|queso gran reserva)\b', 'Charcutería y quesos'),
    (r'\b(chocolate|chocolates|turron|bombon|bombones|caramelo|caramelos|golosina|gominola|azucar|mazapan|polvoron|polvorones|mermelada|miel)\b', 'Azúcar, caramelos y chocolate'),
    (r'\b(leche|huevo|huevos|mantequilla|nata)\b', 'Huevos, leche y mantequilla'),
    (r'\b(salmon|bacalao|merluza|dorada|lubina|sepia|calamar|calamares|gamba|gambas|langostino|langostinos|mejillon|mejillones|pescado|marisco|boqueron|boquerones|pulpo|rape|emperador)\b', 'Marisco y pescado'),
    (r'^(?!.*\b' + CURED + r'\b).*\b(pollo|pavo|cerdo|ternera|vacuno|cordero|hamburguesa|hamburguesas|burger|albondigas|costilla|costillas|solomillo|chuleta|chuletas|carne|alitas|contramuslo|muslo|secreto|presa|lomo|pechuga|san jacobos|panceta|entrecot|longaniza fresca|relleno de cerdo)\b', 'Carne'),
    (r'\b(queso|quesos|jamon|chorizo|salchichon|fuet|embutido|embutidos|fiambre|bacon|mortadela|salami|sobrasada|cecina|salchichas|pate|foie|lomo|panceta|longaniza|paleta)\b', 'Charcutería y quesos'),
    (r'\b(galleta|galletas|cereales|muesli|tortitas)\b', 'Cereales y galletas'),
    (r'\b(patatas fritas|chips|frutos secos|almendra|almendras|avellana|avellanas|cacahuete|cacahuetes|nuez|nueces|pistacho|pistachos|aceituna|aceitunas|snack|palomitas|anacardo|anacardos|canicazos)\b', 'Aperitivos'),
    (r'\b(arroz|pasta|macarron|macarrones|espagueti|espaguetis|fideo|fideos|legumbre|garbanzo|garbanzos|lenteja|lentejas|alubia|alubias|tallarin|tallarines)\b', 'Arroz, legumbres y pasta'),
    (r'\b(conserva|conservas|caldo|caldos|sopa|crema de verduras|cremas vegetales|atun|sardinas|berberechos|confitad\w*)\b', 'Conservas, caldos y cremas'),
    (r'\b(aceite|vinagre|mayonesa|ketchup|mostaza|salsa|salsas|pesto|especia|especias|pimienta|oregano)\b', 'Aceite, especias y salsas'),
]]
WON_SECTIONS = [
    ('Alimentos congelados', 'Congelados'), ('Embutidos y fiambres', 'Charcutería y quesos'), ('Carne y aves', 'Carne'),
    ('Pescado y marisco', 'Marisco y pescado'), ('Frutas y hortalizas', 'Fruta y verdura'), ('Panadería', 'Panadería y pastelería'),
    ('Café, té y cacao', 'Cacao, café e infusiones'), ('Aperitivos salados', 'Aperitivos'), ('Fruta seca', 'Aperitivos'),
    ('Encurtidos', 'Aperitivos'), ('Galletas', 'Cereales y galletas'), ('Muesli', 'Cereales y galletas'),
    ('chocolate', 'Azúcar, caramelos y chocolate'), ('Mermeladas', 'Azúcar, caramelos y chocolate'),
    ('Platos precocinados', 'Pizzas y platos preparados'), ('Queso', 'Charcutería y quesos'), ('Yogur', 'Postres y yogures'),
    ('Postres', 'Postres y yogures'), ('Mantequilla', 'Huevos, leche y mantequilla'), ('Leche', 'Huevos, leche y mantequilla'),
    ('Huevos', 'Huevos, leche y mantequilla'), ('Refrescos', 'Agua y refrescos'), ('Agua', 'Agua y refrescos'),
    ('Zumos', 'Zumos'), ('Cerveza', 'Bodega'), ('Vino', 'Bodega'), ('Aceites, especias', 'Aceite, especias y salsas'),
    ('Conservas', 'Conservas, caldos y cremas'), ('mascotas', 'Mascotas'), ('Presupuesto', 'Limpieza y hogar'),
    ('Limpieza', 'Limpieza y hogar'),
]


def won_section(won):
    # La parte más concreta manda («Quesos, productos lácteos y huevos/Yogur» es yogur, no queso)
    for part in reversed([p for p in (won or '').split('/') if p]):
        for key, sec in WON_SECTIONS:
            if key.lower() in part.lower():
                return sec
    return None


def section_of(name, won):
    folded = fold(name)
    for rx, sec in NAME_SECTIONS:
        if rx.search(folded):
            return sec
    return won_section(won) or 'Otros'


def kind_of(category, name):
    """(tipo, apartado) o None si no es comida ni limpieza."""
    kind, section = group(category)
    if kind == 'bazar':
        return None
    if CLEANING.search(fold(name)):
        return 'limpieza', 'Limpieza y hogar'
    if kind == 'casa' or NOT_WANTED.search(fold(name)):
        return None
    return kind, section


def code_of(g, fallback=''):
    m = re.search(r'/p(\d+)$', g.get('canonicalUrl') or '')
    return m.group(1) if m else str(g.get('productId') or fallback)


def unwrap(p):
    """Lidl anida el precio a veces una vez y a veces dos ({'price': {'price': {'price': 1.29, ...}}})."""
    while isinstance(p, dict) and isinstance(p.get('price'), dict):
        p = p['price']
    return p if isinstance(p, dict) and isinstance(p.get('price'), (int, float)) else None


def first(prices):
    """El precio vigente o, si no hay, el próximo que empieza antes."""
    prices = [x for x in (unwrap(p) for p in (prices or [])) if x]
    return sorted(prices, key=lambda p: p.get('startDate') or '')[0] if prices else None


def region_prices(g, region):
    """Precios de la provincia: (normal, Lidl Plus) o None si el producto no se vende allí.
    Devuelve False si el producto no trae precios por provincia (se usa el general)."""
    regions = g.get('regionsV2') or {}
    if not regions:
        return False
    match = next((v for v in regions.values() if (v.get('regionName') or '').strip().lower() == region.lower()), None)
    if not match or not match.get('regionPriceId'):
        return None
    v = (g.get('regionsPrices') or {}).get(str(match['regionPriceId'])) or {}
    normal = first([v['currentPrice']] if v.get('currentPrice') else v.get('futurePrices'))
    plus = first([v['currentLidlPlusPrice']] if v.get('currentLidlPlusPrice') else v.get('futureLidlPlusPrices'))
    return normal, plus


def item(g, region, when='', badge_default=''):
    name = (g.get('fullTitle') or g.get('title') or '').strip()
    if not name:
        return None
    kind_section = kind_of(g.get('category'), name)
    if not kind_section:
        return None  # ni comida ni limpieza
    regional = region_prices(g, region)
    if regional is None:
        return None  # no se vende en esta provincia
    normal, plus = regional if regional else (g.get('price') or {}, None)
    normal = normal or {}
    if not normal.get('price') and plus:
        normal = plus  # solo hay precio con Lidl Plus
        plus = None
    discount = normal.get('discount') or {}
    kind, section = kind_section
    if kind == 'super':
        won = (g.get('keyfacts') or {}).get('wonCategoryPrimary') or ''
        section = section_of(name, won)
        # Vitaminas, cosmética y demás droguería personal: ni comida ni limpieza
        if section == 'Otros' and re.search(r'cuidado personal|belleza', won, re.I):
            return None
        if section == 'Fruta y verdura':
            kind = 'fruta'
        elif section == 'Limpieza y hogar':
            kind = 'limpieza'
    badges = [b.get('text') for b in ((g.get('stockAvailability') or {}).get('badgeInfo') or {}).get('badges', []) if b.get('text')]
    out = {
        'c': code_of(g, name),
        'n': name,
        'g': kind,
        's': section,
        'w': when,
        'p': normal.get('price'),
        'o': normal.get('oldPrice') or discount.get('deletedPrice'),
        'd': discount.get('percentageDiscount') if discount.get('showDiscount') else None,
        'l': plus.get('price') if plus and plus.get('price') != normal.get('price') else None,
        'k': (normal.get('packaging') or (g.get('price') or {}).get('packaging') or {}).get('text') or '',
        'i': g.get('image') or '',
        'u': g.get('canonicalUrl') or '',
        'b': next((b for b in badges if 'tienda' in b.lower()), badge_default),
        'f': local_day(normal.get('startDate') or (plus or {}).get('startDate')),
        'e': local_day(normal.get('endDate') or (plus or {}).get('endDate')),
    }
    return {k: v for k, v in out.items() if v not in (None, '', [])}


def page_ids():
    """Ids actuales de las páginas de ofertas (cambian de vez en cuando); si no, los conocidos."""
    ids = {slug: pid for _, slug, pid in PAGES}
    try:
        for slug, pid in re.findall(r'/c/store/([a-z0-9-]+)/a(\d+)', fetch(BASE + '/')):
            if slug in ids:
                ids[slug] = pid
    except RuntimeError:
        pass
    return ids


def grid_items(page_html):
    for raw in re.findall(r'data-grid-data="([^"]*)"', page_html):
        try:
            yield json.loads(html.unescape(raw))
        except ValueError:
            continue


def remember(old, items, day):
    """Añade los productos de hoy a los ya vistos; manda lo último que ha enseñado la web."""
    seen = {x['c']: x for x in old}
    for x in items:
        price, before = x.get('p'), x.get('o')
        row = {k: x[k] for k in ('c', 'n', 'g', 's', 'k', 'i', 'u') if x.get(k)}
        regular = before if before and price and before > price else price
        if regular is None:
            regular = seen.get(x['c'], {}).get('p')
        if regular is not None:
            row['p'] = regular
        row['a'] = day
        seen[x['c']] = row
    return sorted(seen.values(), key=lambda x: (x['a'], x['c']), reverse=True)[:SEEN_MAX]


def save_seen(items, day):
    try:
        with open(SEEN, encoding='utf-8') as f:
            old = json.load(f)['items']
    except FileNotFoundError:
        old = []
    with open(SEEN, 'w', encoding='utf-8') as f:
        json.dump({'items': remember(old, items, day)}, f, ensure_ascii=False, separators=(',', ':'))


def main():
    region = (sys.argv[1] if len(sys.argv) > 1 else '').strip()
    if not region and os.path.exists(REGION_FILE):
        region = open(REGION_FILE, encoding='utf-8').read().strip()
    region = region or 'Granada'
    items, seen = [], set()
    ids = page_ids()
    for when, slug, _ in PAGES:
        try:
            page = fetch('%s/c/store/%s/a%s' % (BASE, slug, ids[slug]))
        except RuntimeError as e:
            print(e)
            continue
        for g in grid_items(page):
            x = item(g, region, when, 'En tienda')
            if x and x['c'] not in seen:
                seen.add(x['c'])
                items.append(x)
    offers = len(items)
    offset = 0
    while offset < 3000:
        page = json.loads(fetch(SEARCH + str(offset))).get('items') or []
        for raw in page:
            g = (raw.get('gridbox') or {}).get('data') or {}
            x = item(g, region)
            if x and x['c'] not in seen:
                seen.add(x['c'])
                items.append(x)
        if len(page) < 60:
            break
        offset += 60
        time.sleep(0.5)
    if len(items) < MIN_ITEMS:  # solo comida y limpieza: suelen ser unos 200
        sys.exit('Lidl ha devuelto solo %d productos: se conserva el archivo anterior.' % len(items))
    data = {'at': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'region': region, 'items': items}
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    save_seen(items, datetime.now(MADRID).date().isoformat())
    with open(REGION_FILE, 'w', encoding='utf-8') as f:
        f.write(region + '\n')
    print('%d productos de Lidl (%d ofertas) con precios de %s' % (len(items), offers, region))


if __name__ == '__main__':
    main()
