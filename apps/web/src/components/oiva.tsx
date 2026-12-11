import type { SVGProps } from 'react';
import {
  brandColors,
  oivaEyelidRows,
  oivaPalette,
  oivaRows,
  toPixelRuns,
  type PixelRun,
} from '../features/brand/sprite';

const body = toPixelRuns(oivaRows, oivaPalette);
const eyelid = toPixelRuns(oivaEyelidRows, oivaPalette);
const size = oivaRows.length;
const margin = 2;
const box = size + margin * 2;

const pixels = (runs: readonly PixelRun[]) =>
  runs.map((run) => (
    <rect
      key={`${String(run.x)}-${String(run.y)}`}
      x={run.x + margin}
      y={run.y + margin}
      width={run.width}
      height={1}
      fill={run.color}
    />
  ));

type OivaProps = SVGProps<SVGSVGElement> & {
  readonly round?: boolean;
  readonly title?: string;
  readonly eyes?: 'blinking' | 'closed';
};

export function Oiva({ round = false, title, eyes = 'blinking', ...props }: OivaProps) {
  return (
    <svg
      viewBox={`0 0 ${String(box)} ${String(box)}`}
      role={title === undefined ? undefined : 'img'}
      aria-hidden={title === undefined ? true : undefined}
      width={32}
      height={32}
      {...props}
    >
      {title !== undefined && <title>{title}</title>}
      <rect width={box} height={box} rx={round ? box / 2 : box * 0.227} fill={brandColors.forest} />
      <g className="oiva-sprite" shapeRendering="crispEdges">
        {pixels(body)}
        <g className={eyes === 'closed' ? undefined : 'oiva-eyelid'}>{pixels(eyelid)}</g>
      </g>
    </svg>
  );
}
