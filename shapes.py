# Outlines for the glass objects on the swipe slides, added to a/letters.json (run after outlines.py)
import json
from shapely.geometry import Polygon, Point, box
from shapely.ops import unary_union
from shapely import affinity
J = json.load(open('a/letters.json'))
ease = lambda s, r: s.buffer(-r).buffer(2*r).buffer(-r)
def put(n, s):
    s = s.simplify(.002); x0, y0, x1, y1 = s.bounds; f = lambda r: [[round(x-x0, 4), round(y-(y0+y1)/2, 4)] for x, y in list(r.coords)[:-1]]
    J[n] = {'w': x1-x0, 's': [[f(g.exterior)]+[f(h) for h in g.interiors] for g in (s.geoms if s.geom_type == 'MultiPolygon' else [s])]}; print(n, [len(p[0]) for p in J[n]['s']])
C = lambda x, y, r: Point(x, y).buffer(r, 64)
put('cloud', ease(unary_union([C(-1.25, -.35, .75), C(-.35, .3, 1.05), C(.85, .05, .85), C(1.5, -.45, .65), box(-1.25, -1.1, 1.5, 0)]), .12))
put('down', ease(unary_union([box(-.17, -.3, .17, 1.0), Polygon([(-.78, 0), (0, -.86), (.78, 0), (.5, .2), (0, -.33), (-.5, .2)])]), .05))
put('bubble', ease(unary_union([box(-1.6, -.75, 1.6, .75).buffer(.45), Polygon([(-1.3, -.9), (-.2, -.9), (-1.45, -1.95)])]), .1))
put('tick', ease(Polygon([(-1.5, .05), (-1.0, .55), (-.35, -.1), (1.05, 1.35), (1.55, .85), (-.35, -1.1)]), .16))
put('star', ease(unary_union([box(-1, -1, 1, 1), affinity.rotate(box(-1, -1, 1, 1), 45)]), .04))
json.dump(J, open('a/letters.json', 'w'))
