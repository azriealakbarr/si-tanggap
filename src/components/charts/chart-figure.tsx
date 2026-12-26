import type { ReactNode } from "react";

/**
 * `<figure>` wrapper: legend first, then the chart and its point controls, then a
 * live `<figcaption>` readout that announces the selected data point.
 */
export function ChartFigure({
  legend,
  controls,
  captionId,
  caption,
  children,
}: {
  legend: ReactNode;
  controls?: ReactNode;
  captionId: string;
  caption: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
      {legend}
      <div className="min-w-0">{children}</div>
      {controls}
      <figcaption id={captionId} aria-live="polite" className="chart-readout">
        {caption}
      </figcaption>
    </figure>
  );
}
