import {
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { useTheme } from '../../context/ThemeContext';
import { formatINR, formatShortDate } from '../../utils/format';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

const BASE_FONT = {
  family: 'Schibsted Grotesk, system-ui, -apple-system, sans-serif',
  size: 11.5,
};

function readChartPalette(isDark) {
  if (isDark) {
    return {
      ink: '#EEF1F7',
      muted: '#A8B3C7',
      cobalt: '#8FA8FF',
      grid: '#253047',
      axis: '#33405A',
      surface: '#0F1626',
      tooltipBg: '#EEF1F7',
      tooltipText: '#0F1626',
      limitLine: '#5A6884',
    };
  }
  return {
    ink: '#172033',
    muted: '#4D586B',
    cobalt: '#2447B3',
    grid: '#DFE3E9',
    axis: '#C9CFD8',
    surface: '#F7F8F6',
    tooltipBg: '#172033',
    tooltipText: '#FFFFFF',
    limitLine: '#9AA3B2',
  };
}

function makeGuidelineLinesPlugin(palette) {
  return {
    id: 'credpathGuidelineLines',
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      if (!chartArea || !scales?.y) return;
      const yScale = scales.y;

      const lines = [
        { value: 30, label: '30%', color: palette.cobalt },
        { value: 10, label: '10%', color: palette.muted },
      ];

      ctx.save();
      lines.forEach((line) => {
        if (line.value > yScale.max || line.value < yScale.min) return;
        const y = yScale.getPixelForValue(line.value);
        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = line.color;
        ctx.lineWidth = 1;
        ctx.moveTo(chartArea.left, y);
        ctx.lineTo(chartArea.right, y);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = line.color;
        ctx.font = '500 10.5px "Schibsted Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(line.label, chartArea.right - 2, y - 3);
      });
      ctx.restore();
    },
  };
}

export function UtilisationTrendChart({ snapshots }) {
  const { isDark } = useTheme();
  const palette = readChartPalette(isDark);
  const labels = snapshots.map((s) => formatShortDate(s.recorded_at));
  const dataPoints = snapshots.map((s) =>
    s.utilisation_pct === null ? null : Number(s.utilisation_pct)
  );
  const maxPoint = Math.max(40, ...dataPoints.filter((v) => v !== null));

  const data = {
    labels,
    datasets: [
      {
        label: 'Utilisation (%)',
        data: dataPoints,
        borderColor: palette.ink,
        borderWidth: 2,
        pointRadius: 4,
        pointBackgroundColor: palette.cobalt,
        pointBorderColor: palette.surface,
        pointBorderWidth: 1.5,
        tension: 0,
        fill: false,
        spanGaps: true,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        cornerRadius: 2,
        titleFont: BASE_FONT,
        bodyFont: BASE_FONT,
        padding: 9,
        callbacks: {
          label: (ctx) =>
            ctx.parsed.y === null ? ' N/A (zero limit)' : ` Utilisation: ${ctx.parsed.y.toFixed(1)}%`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: palette.axis },
        ticks: { color: palette.muted, font: BASE_FONT, maxRotation: 0, autoSkip: true },
      },
      y: {
        beginAtZero: true,
        suggestedMax: Math.ceil(maxPoint / 10) * 10,
        border: { display: false },
        grid: { color: palette.grid },
        ticks: {
          color: palette.muted,
          font: BASE_FONT,
          callback: (val) => `${val}%`,
        },
      },
    },
  };

  return (
    <div
      className="h-56 w-full"
      role="img"
      aria-label={`Historical utilisation chart across ${snapshots.length} snapshots with dashed 30% and 10% guideline lines`}
    >
      <Line
        key={`util-chart-${isDark ? 'dark' : 'light'}`}
        data={data}
        options={options}
        plugins={[makeGuidelineLinesPlugin(palette)]}
      />
    </div>
  );
}

export function BalanceTrendChart({ snapshots }) {
  const { isDark } = useTheme();
  const palette = readChartPalette(isDark);
  const labels = snapshots.map((s) => formatShortDate(s.recorded_at));
  const data = {
    labels,
    datasets: [
      {
        label: 'Outstanding balance',
        data: snapshots.map((s) => Number(s.outstanding_balance)),
        borderColor: palette.cobalt,
        borderWidth: 2,
        pointRadius: 3.5,
        pointBackgroundColor: palette.cobalt,
        pointBorderColor: palette.surface,
        pointBorderWidth: 1.5,
        tension: 0,
        fill: false,
      },
      {
        label: 'Total limit',
        data: snapshots.map((s) => Number(s.total_credit_limit)),
        borderColor: palette.limitLine,
        borderWidth: 1.5,
        borderDash: [4, 4],
        pointRadius: 0,
        tension: 0,
        fill: false,
      },
    ],
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: {
        display: true,
        position: 'top',
        align: 'end',
        labels: { boxWidth: 12, boxHeight: 2, color: palette.muted, font: BASE_FONT },
      },
      tooltip: {
        backgroundColor: palette.tooltipBg,
        titleColor: palette.tooltipText,
        bodyColor: palette.tooltipText,
        cornerRadius: 2,
        titleFont: BASE_FONT,
        bodyFont: BASE_FONT,
        padding: 9,
        callbacks: {
          label: (ctx) => ` ${ctx.dataset.label}: ${formatINR(ctx.parsed.y, { decimals: 2 })}`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: palette.axis },
        ticks: { color: palette.muted, font: BASE_FONT, maxRotation: 0, autoSkip: true },
      },
      y: {
        beginAtZero: true,
        border: { display: false },
        grid: { color: palette.grid },
        ticks: {
          color: palette.muted,
          font: BASE_FONT,
          callback: (val) => `₹${Number(val).toLocaleString('en-IN')}`,
        },
      },
    },
  };

  return (
    <div
      className="h-56 w-full"
      role="img"
      aria-label={`Outstanding balance versus total credit limit chart across ${snapshots.length} snapshots`}
    >
      <Line key={`bal-chart-${isDark ? 'dark' : 'light'}`} data={data} options={options} />
    </div>
  );
}
