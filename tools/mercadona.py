"""Genera casa/mercadona.json: catálogo de precios públicos de Mercadona.

La web de Mercadona no deja leer sus precios desde otra página, así que este
script los descarga (lo ejecuta GitHub Actions cada día) y la app lee el archivo.
Los precios dependen del almacén que sirve cada código postal.

Uso: python3 tools/mercadona.py [código postal]
Sin código postal usa el de tools/mercadona-cp.txt.
"""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(__file__)
API = 'https://tienda.mercadona.es/api/'
OUT = os.path.join(HERE, '..', 'casa', 'mercadona.json')
CP_FILE = os.path.join(HERE, 'mercadona-cp.txt')
# La tienda online de cada zona no enseña todo lo que hay en las tiendas. Lo que falta en la nuestra
# se completa con otras zonas y se marca (columna «fuera») porque puede no estar en todas las tiendas:
# de los códigos postales cercanos, todas las secciones; de las ciudades grandes, solo los platos preparados.
NEAR = ('18100', '18690')
FAR = ('28001', '46001', '08001', '03001', '41001')
FAR_TOPS = ('Pizzas y platos preparados',)
HEADERS = {'User-Agent': 'casa-app (uso personal)', 'Accept': 'application/json'}


def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as r:
                return json.load(r)
        except Exception:
            time.sleep(2 ** i)
    raise RuntimeError('No se pudo leer ' + url)


def warehouse(cp):
    # Mercadona dice qué almacén sirve un código postal en la cabecera x-customer-wh
    req = urllib.request.Request(API + 'postal-codes/actions/change-pc/', method='PUT',
                                 data=json.dumps({'new_postal_code': cp}).encode(),
                                 headers=dict(HEADERS, **{'Content-Type': 'application/json'}))
    with urllib.request.urlopen(req, timeout=30) as r:
        wh = r.headers.get('x-customer-wh')
    if not wh:
        raise RuntimeError('Mercadona no reparte en el código postal ' + cp)
    return wh


def prev(pi):
    # Precio anterior si Mercadona lo muestra tachado (bajada de precio)
    try:
        before, now = float(pi.get('previous_unit_price') or 0), float(pi.get('unit_price') or 0)
    except ValueError:
        return 0
    return before if before > now else 0


def walk(node, top, sub, out):
    for p in node.get('products') or []:
        pi = p.get('price_instructions') or {}
        try:
            price = float(pi.get('unit_price') or 0)
        except ValueError:
            continue
        if not price:
            continue
        if p['id'] in out:
            # El mismo producto puede estar en varias secciones (p. ej. pescado y congelados)
            if sub not in out[p['id']][12]:
                out[p['id']][12].append(sub)
            if p.get('is_new_arrival'):
                out[p['id']][13] = 1
            continue
        thumb = (p.get('thumbnail') or '').split('/images/')[-1].split('?')[0]
        out[p['id']] = [
            p['id'], p.get('display_name', ''), p.get('packaging') or '', price,
            pi.get('unit_size') or 0, pi.get('size_format') or '',
            float(pi.get('reference_price') or 0), pi.get('reference_format') or '',
            top, thumb, 1 if pi.get('approx_size') else 0, prev(pi), [sub],
            1 if p.get('is_new_arrival') else 0,  # novedad según Mercadona
        ]
    for c in node.get('categories') or []:
        walk(c, top, sub, out)


def novelty_since(previous, products, cp, wh, observed_at):
    """Fecha de detección, no fecha de lanzamiento oficial del supermercado."""
    same = str(previous.get('cp')) == str(cp) and str(previous.get('wh')) == str(wh)
    old = {str(p[0]): p for p in previous.get('p', [])} if same else {}
    dates = previous.get('newSince', {}) if same else {}
    result = {}
    for product in products:
        if len(product) <= 13 or not product[13]:
            continue
        key = str(product[0])
        before = old.get(key, [])
        continuing = len(before) > 13 and before[13]
        result[key] = (dates.get(key) or previous.get('at') or observed_at) if continuing else observed_at
    return result


def retired_products(previous, products):
    """Conservar nombres e imágenes; estos productos no son precios actuales."""
    current = {str(p[0]) for p in products}
    retired = {str(k): v for k, v in previous.get('retired', {}).items() if str(k) not in current}
    for p in previous.get('p', []):
        key = str(p[0])
        if key not in current:
            retired[key] = {'name': p[1], 'img': p[9], 'pack': p[2]}
    return retired


def add_missing(out, nodes):
    """Añade lo que no está en nuestra zona, marcado como «fuera» y sin novedad ni bajada de precio."""
    found = {}
    for node, top, sub in nodes:
        walk(node, top, sub, found)
    for key, row in found.items():
        if key not in out:
            out[key] = row[:11] + [0, row[12], 0, 1]


def keep_missing(out, previous, tops, subs):
    """Si otra zona no responde, se conserva lo que ya se tenía de ella (con las secciones de hoy)."""
    names = [[tops[t], s] for t, s in subs]
    for p in previous.get('p', []):
        if len(p) < 15 or not p[14] or p[0] in out:
            continue
        here = [names.index(n) for n in ([previous['cats'][previous['subs'][i][0]], previous['subs'][i][1]] for i in p[12]) if n in names]
        if here:
            out[p[0]] = p[:8] + [subs[here[0]][0]] + p[9:12] + [here] + p[13:]


def other_zones(own, sections):
    """Secciones de otras zonas y si han respondido todas."""
    jobs, seen, ok = [], {own}, True
    for cp in NEAR + FAR:
        try:
            wh = warehouse(cp)
        except Exception as e:
            print('Zona', cp, 'no disponible:', e)
            ok = False
            continue
        if wh in seen:
            continue
        seen.add(wh)
        jobs += [(wh, s) for s in sections if cp in NEAR or s[1] in FAR_TOPS]

    def read(job):
        wh, (cid, _, top, sub) = job
        try:
            return get(f"{API}categories/{cid}/?lang=es&wh={wh}"), top, sub
        except Exception as e:
            print(e)
            return None
    with ThreadPoolExecutor(4) as pool:
        nodes = list(pool.map(read, jobs))
    return [n for n in nodes if n], ok and all(nodes)


def main():
    cp = (sys.argv[1] if len(sys.argv) > 1 else open(CP_FILE).read()).strip()
    if not (cp.isdigit() and len(cp) == 5):
        raise SystemExit('Código postal no válido: ' + cp)
    try:
        with open(OUT, encoding='utf-8') as f:
            previous = json.load(f)
    except (OSError, ValueError):
        previous = {}
    wh = warehouse(cp)
    root = get(API + 'categories/?lang=es&wh=' + wh)
    out, tops, subs, sections = {}, [], [], []
    for t in root['results']:
        tops.append(t['name'])
        for c in t['categories']:
            subs.append([len(tops) - 1, c['name']])
            sections.append((c['id'], t['name'], len(tops) - 1, len(subs) - 1))
    with ThreadPoolExecutor(3) as pool:
        nodes = pool.map(lambda s: get(f"{API}categories/{s[0]}/?lang=es&wh={wh}"), sections)
        for node, (_, _, top, sub) in zip(nodes, sections):
            walk(node, top, sub, out)
    if len(out) < 1000:
        raise SystemExit('Muy pocos productos (%d): no se sobrescribe el catálogo' % len(out))
    own = len(out)
    nodes, complete = other_zones(wh, sections)
    add_missing(out, nodes)
    if not complete:
        keep_missing(out, previous, tops, subs)
    data = {'cp': cp, 'wh': wh, 'at': time.strftime('%Y-%m-%dT%H:%M', time.gmtime()), 'cats': tops, 'subs': subs,
            'cols': ['id', 'nombre', 'envase', 'precio', 'tamano', 'unidad', 'precio_ref', 'unidad_ref', 'cat', 'img', 'aprox', 'antes', 'subcats', 'nuevo', 'fuera'],
            'p': sorted(out.values(), key=lambda x: (x[8], x[12][0], x[1]))}
    data['newSince'] = novelty_since(previous, data['p'], cp, wh, data['at'])
    data['retired'] = retired_products(previous, data['p'])
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    with open(CP_FILE, 'w') as f:
        f.write(cp + '\n')
    print(own, 'productos y', len(out) - own, 'de otras zonas, CP', cp, 'almacén', wh)


if __name__ == '__main__':
    main()
