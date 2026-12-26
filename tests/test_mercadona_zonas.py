import importlib.util
from pathlib import Path
import unittest
spec = importlib.util.spec_from_file_location('mercadona', Path(__file__).resolve().parents[1] / 'tools/mercadona.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
def node(*ids):
    return {'products': [{'id': i, 'display_name': 'Plato ' + i, 'is_new_arrival': True, 'price_instructions': {'unit_price': '2.00', 'previous_unit_price': '3.00'}} for i in ids]}
class OtherZones(unittest.TestCase):
    def own(self):
        out = {}
        module.walk(node('1'), 0, 0, out)
        return out
    def test_only_adds_what_is_missing_and_marks_it(self):
        out = self.own()
        module.add_missing(out, [(node('1', '2'), 0, 1), (node('2'), 0, 0)])
        self.assertEqual(list(out), ['1', '2'])
        self.assertEqual(len(out['1']), 14)
        self.assertEqual(out['2'][11:], [0, [1, 0], 0, 1])
    def test_keeps_previous_when_a_zone_fails_and_moves_its_section(self):
        out, old = self.own(), {}
        module.add_missing(old, [(node('1', '2', '3'), 0, 0)])
        old['3'][12] = [1]
        previous = {'cats': ['Platos'], 'subs': [[0, 'Fríos'], [0, 'Ya no existe']], 'p': list(old.values()) + list(self.own().values())}
        module.keep_missing(out, previous, ['Agua', 'Platos'], [[0, 'Agua'], [1, 'Fríos']])
        self.assertEqual(list(out), ['1', '2'])
        self.assertEqual(out['1'][8], 0)
        self.assertEqual((out['2'][8], out['2'][12], out['2'][14]), (1, [1], 1))
if __name__ == '__main__': unittest.main()
