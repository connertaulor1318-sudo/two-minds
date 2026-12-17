import { useId } from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { BannerStyle } from '../types/profile';

interface Props {
  style: BannerStyle;
  width: number;
  height: number;
}

/** Six local banner styles for character profile pages. Each one is pure vector art. */
export function Banner({ style, width, height }: Props) {
  const rawId = useId();
  const id = `banner-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const w = Math.max(1, width);
  const h = Math.max(1, height);

  if (style === 'marble') {
    return (
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#F1ECE2" />
            <Stop offset="55%" stopColor="#DCD4C6" />
            <Stop offset="100%" stopColor="#C7BDAC" />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id}-bg)`} />
        <Path
          d={`M0 ${h * 0.3} C ${w * 0.2} ${h * 0.1}, ${w * 0.35} ${h * 0.55}, ${w * 0.55} ${h * 0.35} S ${w * 0.85} ${h * 0.15}, ${w} ${h * 0.4}`}
          stroke="#FFFFFF"
          strokeOpacity={0.65}
          strokeWidth={2}
          fill="none"
        />
        <Path
          d={`M0 ${h * 0.68} C ${w * 0.22} ${h * 0.5}, ${w * 0.4} ${h * 0.9}, ${w * 0.6} ${h * 0.66} S ${w * 0.86} ${h * 0.52}, ${w} ${h * 0.74}`}
          stroke="#8B7E6A"
          strokeOpacity={0.45}
          strokeWidth={1.5}
          fill="none"
        />
        <Path
          d={`M0 ${h * 0.82} C ${w * 0.25} ${h * 0.66}, ${w * 0.45} ${h * 0.98}, ${w * 0.7} ${h * 0.8} S ${w * 0.9} ${h * 0.7}, ${w} ${h * 0.86}`}
          stroke="#FFFFFF"
          strokeOpacity={0.5}
          strokeWidth={1.5}
          fill="none"
        />
      </Svg>
    );
  }

  if (style === 'checker') {
    const size = Math.max(14, Math.round(h / 3));
    const cols = Math.ceil(w / size) + 1;
    const rows = Math.ceil(h / size) + 1;
    const cells: { x: number; y: number; light: boolean }[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        cells.push({ x: c * size, y: r * size, light: (r + c) % 2 === 0 });
      }
    }
    return (
      <Svg width={w} height={h}>
        <Rect width={w} height={h} fill="#B58863" />
        {cells.map((cell, index) => (
          <Rect
            key={index}
            x={cell.x}
            y={cell.y}
            width={size}
            height={size}
            fill={cell.light ? '#F0D9B5' : '#B58863'}
          />
        ))}
        <Rect width={w} height={h} fill="#0F141B" fillOpacity={0.28} />
        <Rect x={w * 0.06} y={h * 0.52} width={w * 0.88} height={h * 0.36} rx={h * 0.12} fill="#0F141B" fillOpacity={0.35} />
      </Svg>
    );
  }

  if (style === 'flame') {
    return (
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#1A0B0B" />
            <Stop offset="55%" stopColor="#5A1B12" />
            <Stop offset="100%" stopColor="#C2481C" />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id}-bg)`} />
        <Path
          d={`M ${w * 0.12} ${h} C ${w * 0.1} ${h * 0.62}, ${w * 0.28} ${h * 0.64}, ${w * 0.24} ${h * 0.34} C ${w * 0.36} ${h * 0.5}, ${w * 0.4} ${h * 0.4}, ${w * 0.42} ${h * 0.2} C ${w * 0.54} ${h * 0.44}, ${w * 0.58} ${h * 0.58}, ${w * 0.52} ${h * 0.72} C ${w * 0.66} ${h * 0.64}, ${w * 0.72} ${h * 0.56}, ${w * 0.7} ${h * 0.46} C ${w * 0.86} ${h * 0.66}, ${w * 0.92} ${h * 0.78}, ${w * 0.84} ${h} Z`}
          fill="#F08A24"
          fillOpacity={0.8}
        />
        <Path
          d={`M ${w * 0.3} ${h} C ${w * 0.28} ${h * 0.72}, ${w * 0.44} ${h * 0.74}, ${w * 0.44} ${h * 0.52} C ${w * 0.56} ${h * 0.68}, ${w * 0.62} ${h * 0.78}, ${w * 0.56} ${h} Z`}
          fill="#FFD27A"
          fillOpacity={0.75}
        />
        <Circle cx={w * 0.82} cy={h * 0.24} r={h * 0.08} fill="#FFC46B" fillOpacity={0.55} />
      </Svg>
    );
  }

  if (style === 'frost') {
    return (
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#0B2238" />
            <Stop offset="60%" stopColor="#1D4E73" />
            <Stop offset="100%" stopColor="#9FD3EE" />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id}-bg)`} />
        {[0.2, 0.4, 0.6, 0.8].map((t) => (
          <Path
            key={t}
            d={`M ${w * t} 0 L ${w * (t - 0.12)} ${h}`}
            stroke="#E6F6FF"
            strokeOpacity={0.3}
            strokeWidth={1.5}
          />
        ))}
        {[0.2, 0.35, 0.5, 0.65, 0.8].map((t, index) => (
          <Circle
            key={t}
            cx={w * t}
            cy={h * (index % 2 === 0 ? 0.28 : 0.62)}
            r={h * 0.045}
            fill="#E6F6FF"
            fillOpacity={0.5}
          />
        ))}
        <Path
          d={`M0 ${h * 0.84} L ${w * 0.2} ${h * 0.66} L ${w * 0.36} ${h * 0.8} L ${w * 0.56} ${h * 0.58} L ${w * 0.76} ${h * 0.78} L ${w} ${h * 0.6} L ${w} ${h} L 0 ${h} Z`}
          fill="#F4FBFF"
          fillOpacity={0.35}
        />
      </Svg>
    );
  }

  if (style === 'laurel') {
    const leaves = Array.from({ length: 9 }, (_, index) => index);
    return (
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#10231C" />
            <Stop offset="55%" stopColor="#1E4A38" />
            <Stop offset="100%" stopColor="#0E1A24" />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill={`url(#${id}-bg)`} />
        <Circle cx={w * 0.5} cy={h * 0.5} r={h * 0.42} stroke="#E3C46B" strokeOpacity={0.4} strokeWidth={2} fill="none" />
        <G>
          {leaves.map((index) => {
            const angle = -Math.PI / 2 + (index - 4) * 0.24;
            const cx = w * 0.5 + Math.cos(angle) * w * 0.2;
            const cy = h * 0.62 + Math.sin(angle) * h * 0.34;
            return (
              <Ellipse
                key={index}
                cx={cx}
                cy={cy}
                rx={h * 0.13}
                ry={h * 0.05}
                rotation={(angle * 180) / Math.PI}
                origin={`${cx}, ${cy}`}
                fill="#E3C46B"
                fillOpacity={0.55}
              />
            );
          })}
        </G>
        <Rect width={w} height={h} fill="#000000" fillOpacity={0.08} />
      </Svg>
    );
  }

  // dusk (default)
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={`${id}-bg`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#141B33" />
          <Stop offset="55%" stopColor="#3A2B5C" />
          <Stop offset="100%" stopColor="#C96A4A" />
        </LinearGradient>
      </Defs>
      <Rect width={w} height={h} fill={`url(#${id}-bg)`} />
      <Circle cx={w * 0.72} cy={h * 0.56} r={h * 0.22} fill="#FFC98B" fillOpacity={0.8} />
      <Circle cx={w * 0.16} cy={h * 0.24} r={h * 0.02} fill="#FFFFFF" fillOpacity={0.7} />
      <Circle cx={w * 0.3} cy={h * 0.18} r={h * 0.015} fill="#FFFFFF" fillOpacity={0.6} />
      <Circle cx={w * 0.48} cy={h * 0.28} r={h * 0.018} fill="#FFFFFF" fillOpacity={0.6} />
      <Path
        d={`M0 ${h * 0.78} L ${w * 0.18} ${h * 0.64} L ${w * 0.34} ${h * 0.74} L ${w * 0.52} ${h * 0.6} L ${w * 0.7} ${h * 0.72} L ${w * 0.86} ${h * 0.62} L ${w} ${h * 0.72} L ${w} ${h} L 0 ${h} Z`}
        fill="#131826"
        fillOpacity={0.85}
      />
      <Path
        d={`M0 ${h * 0.9} L ${w * 0.24} ${h * 0.78} L ${w * 0.46} ${h * 0.88} L ${w * 0.68} ${h * 0.76} L ${w * 0.88} ${h * 0.86} L ${w} ${h * 0.8} L ${w} ${h} L 0 ${h} Z`}
        fill="#0B0F19"
        fillOpacity={0.9}
      />
    </Svg>
  );
}
