import { ANALYSIS_DIMENSIONS, DIMENSION_LABEL, type VoiceAnalysis } from "@/modules/ai/voice-interview-schema";
import { chartColors } from "./chart-colors";

export function ScoreRadar({ scores }: { scores: VoiceAnalysis["scores"] }) {
  // Older interviews have five scores. A missing dimension is different from a zero.
  const axes = ANALYSIS_DIMENSIONS.filter((key) => scores[key]);
  if (axes.length < 3) return null;

  function point(index: number, radius: number) {
    const angle = (2 * Math.PI * index) / axes.length;
    return { x: 205 + radius * Math.sin(angle), y: 155 - radius * Math.cos(angle) };
  }

  function polygon(level?: number) {
    return axes.map((key, index) => {
      const { x, y } = point(index, level ?? scores[key].score);
      return `${x},${y}`;
    }).join(" ");
  }

  return (
    <figure className="mx-auto w-full max-w-md">
      <svg
        viewBox="0 0 410 310"
        role="img"
        aria-label={`Interview scores out of 100. ${axes.map((key) => `${DIMENSION_LABEL[key]} ${scores[key].score}`).join(", ")}`}
        className="w-full text-primary"
      >
        <g fill="none" stroke={chartColors.grid} strokeOpacity={0.6}>
          {[25, 50, 75, 100].map((level) => (
            <polygon key={level} points={polygon(level)} />
          ))}
          {axes.map((key, i) => {
            const { x, y } = point(i, 100);
            return <line key={key} x1={205} y1={155} x2={x} y2={y} />;
          })}
        </g>
        <polygon points={polygon()} fill={chartColors.purple} stroke={chartColors.purpleOutline} fillOpacity={0.7} strokeWidth={2.5} />
        {axes.map((key, i) => {
          const dot = point(i, scores[key].score);
          const { x, y } = point(i, i === 0 || i * 2 === axes.length ? 128 : 116);
          return (
            <g key={key}>
              <circle cx={dot.x} cy={dot.y} r={5} fill={chartColors.orange} stroke={chartColors.purpleOutline} strokeWidth={1.5} />
              <text x={x} y={y - 3} textAnchor={x < 204 ? "end" : x > 206 ? "start" : "middle"}
                className="fill-foreground text-[15px] font-medium">
                {key[0].toUpperCase() + key.slice(1)}
                <tspan x={x} dy={19} className="fill-current text-[17px] font-semibold tabular-nums">{scores[key].score}</tspan>
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-center text-xs text-muted-foreground">
        Each ring adds 25 points, from 0 at the center to 100 at the edge.
      </figcaption>
    </figure>
  );
}
