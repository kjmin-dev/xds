// Whether the colors that name a chart's series stay apart for everyone, run on every token build.
// Contrast says nothing of it: two colors can each stand out from the page and look the same.

import { colorAt, MODES, type Model, type Rgba } from "./model.ts";

type Matrix = readonly [Row, Row, Row];
type Row = readonly [number, number, number];

/** Machado, Oliveira and Fernandes (2009), severity 1, on linear RGB. */
const VISIONS: Record<string, Matrix> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** The least distance in OKLab, times 100, between two series: without and with a deficiency. */
const APART = { typical: 15, deficient: 8 };

const dot = (row: Row, [r, g, b]: Row): number => row[0] * r + row[1] * g + row[2] * b;

function linear({ r, g, b }: Rgba): Row {
  const channel = (value: number) => {
    const v = value / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return [channel(r), channel(g), channel(b)];
}

function oklab(color: Row): Row {
  const clipped = color.map((v) => Math.min(1, Math.max(0, v))) as unknown as Row;
  const lms: Row = [
    Math.cbrt(dot([0.4122214708, 0.5363325363, 0.0514459929], clipped)),
    Math.cbrt(dot([0.2119034982, 0.6806995451, 0.1073969566], clipped)),
    Math.cbrt(dot([0.0883024619, 0.2817188376, 0.6299787005], clipped)),
  ];
  return [
    dot([0.2104542553, 0.793617785, -0.0040720468], lms),
    dot([1.9779984951, -2.428592205, 0.4505937099], lms),
    dot([0.0259040371, 0.7827717662, -0.808675766], lms),
  ];
}

const distance = (a: Row, b: Row): number =>
  100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The distance between two opaque colors as each kind of vision sees them. */
export function distances(a: Rgba, b: Rgba): Record<string, number> {
  const [x, y] = [linear(a), linear(b)];
  const seen = (matrix: Matrix, color: Row): Row => [
    dot(matrix[0], color),
    dot(matrix[1], color),
    dot(matrix[2], color),
  ];
  return {
    typical: distance(oklab(x), oklab(y)),
    ...Object.fromEntries(
      Object.entries(VISIONS).map(([vision, matrix]) => [
        vision,
        distance(oklab(seen(matrix, x)), oklab(seen(matrix, y))),
      ]),
    ),
  };
}

/** One message for each pair of chart colors that some kind of vision cannot tell apart. */
export function checkChartColors(model: Model): string[] {
  const slots = model.colors.filter(({ path }) => /^chart\.\d$/.test(path.join(".")));
  return MODES.flatMap((mode) =>
    [false, true].flatMap((more) =>
      slots.flatMap((a, index) =>
        slots.slice(index + 1).flatMap((b) =>
          Object.entries(distances(colorAt(a, mode, more), colorAt(b, mode, more))).flatMap(
            ([vision, apart]) => {
              const least = vision === "typical" ? APART.typical : APART.deficient;
              if (apart >= least) return [];
              return `${a.path.join(".")} and ${b.path.join(".")} (${mode}${more ? ", more contrast" : ""}) are ${apart.toFixed(1)} apart in ${vision} vision, need ${least}`;
            },
          ),
        ),
      ),
    ),
  );
}
