// Offline only: PATHOPS_PYTHON=/path/to/python-with-skia-pathops node generate-lettering.mjs
// Resolve the original font's overlapping outlines before Three.js triangulates them.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import opentype from 'opentype.js';

const data = fs.readFileSync(new URL('../../../public/fonts/CameraPlain-Bold.ttf', import.meta.url));
const font = opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
const options = { kerning: true, letterSpacing: -0.03 };
const paths = {
  expert: ['Expert', '2026'].flatMap((line, index) => font.getPath(line, 0, index * 58.508, 61.229, options).commands),
  marketing: font.getPath('Marketing', 0, 0, 61.229, options).commands,
};
const source = `
import json, sys, pathops
from fontTools.pens.basePen import BasePen
class CommandPen(BasePen):
    def __init__(self):
        super().__init__(None)
        self.commands = []
    def append(self, kind, points):
        c = {'type': kind}
        if points:
            c.update(x=points[-1][0], y=points[-1][1])
            for index, point in enumerate(points[:-1], 1):
                c['x'+str(index)], c['y'+str(index)] = point
        self.commands.append(c)
    def _moveTo(self, p): self.append('M', [p])
    def _lineTo(self, p): self.append('L', [p])
    def _qCurveToOne(self, p1, p2): self.append('Q', [p1, p2])
    def _curveToOne(self, p1, p2, p3): self.append('C', [p1, p2, p3])
    def _closePath(self): self.append('Z', [])
    def _endPath(self): self.append('Z', [])
result = {}
for name, commands in json.load(sys.stdin).items():
    path = pathops.Path()
    for c in commands:
        kind = c['type']
        if kind == 'M': path.moveTo(c['x'], c['y'])
        elif kind == 'L': path.lineTo(c['x'], c['y'])
        elif kind == 'Q': path.quadTo(c['x1'], c['y1'], c['x'], c['y'])
        elif kind == 'C': path.cubicTo(c['x1'], c['y1'], c['x2'], c['y2'], c['x'], c['y'])
        elif kind == 'Z': path.close()
    cleaned = pathops.simplify(path, clockwise=False)
    pen = CommandPen()
    cleaned.draw(pen)
    result[name] = pen.commands
json.dump(result, sys.stdout, separators=(',', ':'))
`;
const output = execFileSync(process.env.PATHOPS_PYTHON || 'python3', ['-c', source], { input: JSON.stringify(paths) });
fs.writeFileSync(new URL('./lettering.json', import.meta.url), `${output}\n`);
