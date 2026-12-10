"""
ctc.viterbi gives forced_align's path: python scripts/align/test_viterbi.py

Needs torch and torchaudio (CI: the viterbi job in align.yml). Random float
log-probs make exact score ties improbable, though viterbi copies
forced_align's tie order anyway, so the paths must match exactly.
"""
import os
import sys

import numpy as np
import torch
import torchaudio

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ctc import viterbi  # noqa: E402

rng = np.random.default_rng(7)


def emissions(T, V, peak):
    """Log-softmax of random logits; a large `peak` makes them spiky like a real CTC model's."""
    z = rng.standard_normal((T, V)).astype(np.float32) * peak
    return torch.log_softmax(torch.from_numpy(z), dim=-1).numpy()


def repeats(tokens):
    return sum(a == b for a, b in zip(tokens, tokens[1:]))


def check(lp, tokens, blank=0):
    want, _ = torchaudio.functional.forced_align(
        torch.from_numpy(lp).unsqueeze(0), torch.tensor([tokens], dtype=torch.int32), blank=blank
    )
    got = viterbi(lp, tokens, blank)
    assert want[0].tolist() == got.tolist(), (lp.shape, tokens)


cases = 0
for T, L, V in [(5, 2, 4), (50, 10, 4), (200, 40, 6), (1000, 150, 8), (3000, 400, 61)]:
    for peak in (1.0, 8.0):
        # A small vocabulary makes adjacent repeats common.
        tokens = rng.integers(1, V, L).tolist()
        check(emissions(T, V, peak), tokens)
        cases += 1

# Explicit runs of repeated tokens, and T at and just above the minimum
# (len + repeats), where forced_align narrows its window of live states.
for tokens in ([1, 1, 2, 2, 2, 3, 1, 1], [3] * 6, [1, 2, 1, 2, 2, 1]):
    least = len(tokens) + repeats(tokens)
    for T in (least, least + 1, least + 2, least + 7, 4 * least):
        check(emissions(T, 5, 2.0), tokens)
        cases += 1

# A blank that is not token 0, as with a vocabulary whose [PAD] sits elsewhere.
check(emissions(120, 9, 3.0), [1, 2, 2, 3, 5, 6, 7, 1], blank=4)
cases += 1

# Too few frames to spell the text (1 1 2 needs 4): refused, not a made-up path.
try:
    viterbi(emissions(3, 4, 1.0), [1, 1, 2], 0)
except ValueError:
    pass
else:
    raise AssertionError('viterbi accepted 3 frames for 1 1 2')

print(f'viterbi matches forced_align on {cases} cases')
