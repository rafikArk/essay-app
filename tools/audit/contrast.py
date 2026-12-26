#!/usr/bin/env python3
"""Prints the WCAG 2.2 contrast of the color token pairs in themes.css (005 FR-015, FR-016).

Usage: tools/audit/contrast.py
Each pair has a minimum: 4.5 for text, 3 for boundaries, icons, and focus indicators.
A disabled icon is exempt (FR-016). Its value shows with no minimum.
"""
import os
import re

CSS = os.path.join(os.path.dirname(__file__), '../../frontend/src/lib/styles/themes.css')
SURFACES = ['surface-page', 'surface-pane', 'surface-sidebar', 'surface-raised']
PAIRS = (
    [(fg, bg, 4.5) for fg in ('text', 'text-muted', 'accent', 'danger') for bg in SURFACES]
    + [(fg, bg, 4.5) for fg in ('text', 'text-muted', 'accent')
       for bg in ('selected', 'text-selection', 'highlight')]
    + [('text-on-danger', 'danger', 4.5), ('text-on-accent', 'accent', 4.5)]
    + [('border-control', bg, 3) for bg in SURFACES]
    + [('selected-bar', 'selected', 3), ('selected-bar-inactive', 'selected-inactive', 3)]
    + [(f'group-{c}', bg, 3) for c in 'red orange yellow green teal blue purple gray'.split()
       for bg in ('surface-sidebar', 'selected')]
)
EXEMPT = [('icon-disabled', bg) for bg in SURFACES]


def luminance(color):
    channels = [int(color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    low, high = sorted((luminance(a), luminance(b)))
    return (high + 0.05) / (low + 0.05)


blocks = re.findall(r'\{([^}]*)\}', open(CSS, encoding='utf-8').read())
for theme, block in zip(('light', 'dark'), blocks):
    tokens = dict(re.findall(r'--color-([\w-]+):\s*(#[0-9a-f]{6})', block))
    for fg, bg, minimum in PAIRS:
        value = ratio(tokens[fg], tokens[bg])
        print(f'{theme:5} {fg:22} on {bg:17} {value:5.2f} min {minimum} {"ok" if value >= minimum else "FAIL"}')
    for fg, bg in EXEMPT:
        print(f'{theme:5} {fg:22} on {bg:17} {ratio(tokens[fg], tokens[bg]):5.2f} exempt')
