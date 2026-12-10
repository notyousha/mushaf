"""Self-check for the torch-free parts of build.py: python scripts/align/test_build.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import parse_surahs, plan, resolve_route  # noqa: E402

assert parse_surahs(['all']) is None and parse_surahs([]) is None
assert parse_surahs(['112-114', '1']) == [112, 113, 114, 1]
assert parse_surahs(['78,79']) == [78, 79]
assert resolve_route('haram-1447', 'auto') == 'haram/1447'
assert resolve_route('nabawi-1441', 'auto') == 'nabawi/1441'
assert resolve_route('dosari', 'auto') == 'catalog'
assert resolve_route('dosari', 'd') == 'd'

size = {1: 100, 2: 90, 3: 10, 4: 10, 5: 5}
shards = plan([1, 2, 3, 4, 5], size, 2)
got = sorted(int(x) for sh in shards for x in sh['surahs'].split())
assert got == [1, 2, 3, 4, 5], got
assert shards[0]['surahs'].split()[-1] == '1'  # shortest-first within a shard
assert len(plan([1], size, 8)) == 1  # no empty shards
print('build.py self-check ok')
