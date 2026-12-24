# Wet paper

Real wet paint, simulated. It paints by itself, or hands you the brush.

**[Open the live demo](https://justinraver.github.io/wet-paper/)**

[![Screenshot](docs/screenshot.jpg)](https://justinraver.github.io/wet-paper/)

## How it works

- `site/sim.js`: the water film, the pigment that floats in it, the pigment that has settled in the paper, and drying. Water leaves fastest at the edge of a puddle and carries pigment there, which gives a wash its dark rim. Colour is light that passes through all the pigment, hits white paper and comes back.
- `site/painter.js`: ten pigments and four subjects. Each picture is a list of brush strokes made from a seed.
- `site/app.js`: the painter's hand, your brush and the page.

It runs on the GPU in WebGL 2 and uses no libraries.

## Run it

```
python3 -m http.server -d site 8000
```

## How it was checked

By eye, on finished pictures. It has no automatic tests.

## Where it cheats

- The strength and grain of the ten pigments are set by hand, not measured from real paint.
- The painter does not look at its picture. It follows its list of strokes.

Built with [Claude Code](https://claude.com/claude-code). [MIT licence](LICENSE).
