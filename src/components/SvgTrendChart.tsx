import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGrad, Path, Stop, Circle, Line } from 'react-native-svg';
import { CRM_COLORS } from '../theme/crmTheme';

export interface ChartPoint {
  label: string;
  value: number;
}

interface SvgTrendChartProps {
  points: ChartPoint[];
  height?: number;
  width?: number;
}

export const SvgTrendChart: React.FC<SvgTrendChartProps> = ({
  points,
  height = 170,
  width = 320,
}) => {
  if (!points.length) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={styles.emptyText}>No trend data for this range</Text>
      </View>
    );
  }

  const padX = 14;
  const padTop = 18;
  const padBottom = 26;
  const innerW = Math.max(40, width - padX * 2);
  const innerH = Math.max(40, height - padTop - padBottom);

  const values = points.map((p) => p.value);
  const maxVal = Math.max(...values, 100);
  const stepX = points.length > 1 ? innerW / (points.length - 1) : innerW / 2;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? padX + innerW / 2 : padX + i * stepX;
    const y = padTop + innerH - (p.value / maxVal) * innerH;
    return { x, y, ...p };
  });

  const lineD = coords.reduce((acc, pt, idx) => {
    if (idx === 0) return `M ${pt.x} ${pt.y}`;
    const prev = coords[idx - 1];
    const cx = (prev.x + pt.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaD = `${lineD} L ${coords[coords.length - 1].x} ${padTop + innerH} L ${coords[0].x} ${padTop + innerH} Z`;

  return (
    <View>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        <Defs>
          <SvgGrad id="crmAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={CRM_COLORS.purpleVibrant} stopOpacity="0.32" />
            <Stop offset="1" stopColor={CRM_COLORS.purpleVibrant} stopOpacity="0.02" />
          </SvgGrad>
        </Defs>

        {[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = padTop + innerH * (1 - ratio);
          return (
            <Line
              key={idx}
              x1={padX}
              y1={y}
              x2={padX + innerW}
              y2={y}
              stroke="#EAEAF2"
              strokeWidth="1"
              strokeDasharray="4,4"
            />
          );
        })}

        <Path d={areaD} fill="url(#crmAreaGrad)" />
        <Path d={lineD} fill="none" stroke={CRM_COLORS.purplePrimary} strokeWidth="3" />

        {coords.map((pt, idx) => (
          <Circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r={idx === coords.length - 1 ? 5 : 3.2}
            fill={idx === coords.length - 1 ? CRM_COLORS.purpleVibrant : '#FFFFFF'}
            stroke={CRM_COLORS.purplePrimary}
            strokeWidth="2"
          />
        ))}
      </Svg>

      <View style={styles.xLabels}>
        {points
          .filter((_, idx) => idx === 0 || idx === Math.floor(points.length / 2) || idx === points.length - 1)
          .map((p, i) => (
            <Text key={i} style={styles.xLabelText}>
              {p.label}
            </Text>
          ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: CRM_COLORS.textMuted,
    fontSize: 13,
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginTop: -12,
  },
  xLabelText: {
    fontSize: 11,
    color: CRM_COLORS.textSecondary,
    fontWeight: '600',
  },
});
