import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  Extrapolation,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

/** Stage size in dp. All art layers use these same 300 x 250 coordinates. */
const W = 300;
const H = 250;
const CLAMP = Extrapolation.CLAMP;

const LID_PATH =
  'M2 76 V46 C2 18 44 2 108 2 C172 2 214 18 214 46 V76 Q214 80 210 80 H6 Q2 80 2 76 Z';
const BACK_PATH = 'M4 92 V56 C4 26 46 6 102 6 C158 6 200 26 200 56 V92 Z';
const STAR_PATH =
  'M12 0C13.2 8 16 10.8 24 12C16 13.2 13.2 16 12 24C10.8 16 8 13.2 0 12C8 10.8 10.8 8 12 0Z';

/** A burst of light rays from the chest opening. */
function rayPaths(): string {
  const cx = 150;
  const cy = 126;
  const rays: string[] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    const half = 0.05;
    const r = i % 2 === 0 ? 122 : 92;
    const x1 = cx + Math.cos(angle - half) * r;
    const y1 = cy + Math.sin(angle - half) * r;
    const x2 = cx + Math.cos(angle + half) * r;
    const y2 = cy + Math.sin(angle + half) * r;
    rays.push(
      `M${cx} ${cy} L${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} Z`,
    );
  }
  return rays.join(' ');
}
const RAYS_PATH = rayPaths();

function Rivet({ cx, cy, r = 2.8 }: { cx: number; cy: number; r?: number }) {
  return (
    <>
      <Circle cx={cx} cy={cy} r={r + 0.7} fill="#0D131D" />
      <Circle cx={cx} cy={cy} r={r} fill="#A9BDD6" />
      <Circle cx={cx - r * 0.3} cy={cy - r * 0.32} r={r * 0.34} fill="#EDF4FD" />
    </>
  );
}

/** Drop shadow and warm firelight behind the chest. */
function ShadowLayer() {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Ellipse cx={150} cy={224} rx={112} ry={8} fill="#000000" opacity={0.28} />
    </Svg>
  );
}

function GlowLayer() {
  return (
    <Svg width={260} height={260} viewBox="0 0 260 260">
      <Defs>
        <RadialGradient id="cg-glow" gradientUnits="userSpaceOnUse" cx={130} cy={130} r={128}>
          <Stop offset={0} stopColor="#FFF4C6" stopOpacity={0.95} />
          <Stop offset={0.32} stopColor="#FFD15C" stopOpacity={0.68} />
          <Stop offset={0.68} stopColor="#FFA132" stopOpacity={0.25} />
          <Stop offset={1} stopColor="#FFA132" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={130} cy={130} r={128} fill="url(#cg-glow)" />
    </Svg>
  );
}

function RaysLayer() {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <RadialGradient id="cg-ray" gradientUnits="userSpaceOnUse" cx={150} cy={126} r={128}>
          <Stop offset={0} stopColor="#FFF8DC" stopOpacity={0.95} />
          <Stop offset={0.38} stopColor="#FFD76E" stopOpacity={0.55} />
          <Stop offset={0.72} stopColor="#FFB23E" stopOpacity={0.22} />
          <Stop offset={1} stopColor="#FFB23E" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d={RAYS_PATH} fill="url(#cg-ray)" />
    </Svg>
  );
}

/** Inner face of the lid, seen standing open behind the chest. */
function LidBackLayer() {
  return (
    <Svg width={204} height={100} viewBox="0 0 204 100">
      <Defs>
        <LinearGradient id="cb-velvet" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#742B37" />
          <Stop offset={0.5} stopColor="#4E1924" />
          <Stop offset={1} stopColor="#2C0D16" />
        </LinearGradient>
        <LinearGradient id="cb-shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#000000" stopOpacity={0.55} />
          <Stop offset={1} stopColor="#000000" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="cb-light" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#FFD37A" stopOpacity={0} />
          <Stop offset={1} stopColor="#FFD37A" stopOpacity={0.34} />
        </LinearGradient>
        <LinearGradient id="cb-frame" x1="0" y1="0" x2="1" y2="1">
          <Stop offset={0} stopColor="#FFF0B5" />
          <Stop offset={0.4} stopColor="#E9B445" />
          <Stop offset={1} stopColor="#9A671C" />
        </LinearGradient>
        <ClipPath id="cb-clip">
          <Path d={BACK_PATH} />
        </ClipPath>
      </Defs>

      <Path d={BACK_PATH} fill="url(#cb-velvet)" />
      <G clipPath="url(#cb-clip)">
        <Path
          d="M-20 30 L110 140 M-20 70 L78 140 M20 -10 L160 120 M64 -10 L204 122 M108 -10 L220 96"
          stroke="#FFD9A0"
          strokeOpacity={0.08}
          strokeWidth={1.5}
          fill="none"
        />
        <Path
          d="M-20 10 L100 120 M-20 50 L68 130 M52 -10 L192 124"
          stroke="#0B040A"
          strokeOpacity={0.28}
          strokeWidth={1.5}
          fill="none"
        />
        <Rect x={0} y={0} width={204} height={34} fill="url(#cb-shade)" />
        <Rect x={0} y={46} width={204} height={54} fill="url(#cb-light)" />
      </G>

      <Path
        d="M14 90 V58 C14 33 52 15 102 15 C152 15 190 33 190 58 V90"
        fill="none"
        stroke="url(#cb-frame)"
        strokeWidth={3.2}
      />
      <Path
        d="M14 88 V58 C14 34 52 16.5 102 16.5 C152 16.5 190 34 190 58 V88"
        fill="none"
        stroke="#FFF4C8"
        strokeOpacity={0.35}
        strokeWidth={1}
      />
      <Path
        d="M102 43 L110 52 L102 61 L94 52 Z"
        fill="none"
        stroke="#FFD98A"
        strokeOpacity={0.45}
        strokeWidth={1.7}
      />
      <Circle cx={16} cy={83} r={2.3} fill="#0D131D" />
      <Circle cx={16} cy={83} r={1.7} fill="#C9A04A" />
      <Circle cx={188} cy={83} r={2.3} fill="#0D131D" />
      <Circle cx={188} cy={83} r={1.7} fill="#C9A04A" />
      <Circle cx={42} cy={35} r={2.3} fill="#0D131D" />
      <Circle cx={42} cy={35} r={1.7} fill="#C9A04A" />
      <Circle cx={162} cy={35} r={2.3} fill="#0D131D" />
      <Circle cx={162} cy={35} r={1.7} fill="#C9A04A" />
      <Path d={BACK_PATH} fill="none" stroke="#1B0C06" strokeWidth={2.4} opacity={0.9} />
    </Svg>
  );
}

/** Dark opening at the top of the box, lit from inside. */
function InteriorLayer() {
  return (
    <Svg width={204} height={24} viewBox="0 0 204 24">
      <Defs>
        <RadialGradient id="ci-glow" gradientUnits="userSpaceOnUse" cx={102} cy={26} r={112}>
          <Stop offset={0} stopColor="#FFF0B8" stopOpacity={0.95} />
          <Stop offset={0.36} stopColor="#FFC458" stopOpacity={0.7} />
          <Stop offset={0.72} stopColor="#A85F1B" stopOpacity={0.3} />
          <Stop offset={1} stopColor="#2B140A" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={204} height={24} rx={8} fill="#2B140A" />
      <Rect x={0} y={0} width={204} height={24} rx={8} fill="url(#ci-glow)" />
      <Rect
        x={1}
        y={1}
        width={202}
        height={22}
        rx={7}
        fill="none"
        stroke="#0C0602"
        strokeOpacity={0.85}
        strokeWidth={1.6}
      />
    </Svg>
  );
}

/** The reward: a sealed parchment scroll with a wax seal. */
function Scroll() {
  return (
    <Svg width={100} height={112} viewBox="0 0 100 112">
      <Defs>
        <LinearGradient id="cs-paper" x1="0" y1="0" x2="1" y2="0">
          <Stop offset={0} stopColor="#E7CB97" />
          <Stop offset={0.18} stopColor="#FFF7E2" />
          <Stop offset={0.72} stopColor="#F5E4BC" />
          <Stop offset={1} stopColor="#D3B077" />
        </LinearGradient>
        <LinearGradient id="cs-roll" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#FFFBF0" />
          <Stop offset={0.45} stopColor="#F1DDB4" />
          <Stop offset={1} stopColor="#BD9962" />
        </LinearGradient>
        <LinearGradient id="cs-ribbon" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#FFE79A" />
          <Stop offset={0.45} stopColor="#E7AE3C" />
          <Stop offset={1} stopColor="#9E6516" />
        </LinearGradient>
        <RadialGradient id="cs-seal" gradientUnits="userSpaceOnUse" cx={48} cy={50} r={9}>
          <Stop offset={0} stopColor="#F07676" />
          <Stop offset={0.6} stopColor="#C23440" />
          <Stop offset={1} stopColor="#7E141E" />
        </RadialGradient>
      </Defs>

      {/* Parchment sheet */}
      <Path
        d="M22 22 Q50 17 78 22 V90 Q50 95 22 90 Z"
        fill="url(#cs-paper)"
        stroke="#84643A"
        strokeWidth={1.6}
        strokeOpacity={0.8}
      />
      {/* Writing */}
      <Path
        d="M31 39 H69 M31 48 H62 M31 57 H71 M31 66 H55 M31 75 H66 M31 84 H46"
        stroke="#8C6A3E"
        strokeOpacity={0.55}
        strokeWidth={2.2}
        strokeLinecap="round"
        fill="none"
      />

      {/* Ribbon band + wax seal */}
      <Rect
        x={18}
        y={45}
        width={64}
        height={14}
        rx={3.5}
        fill="url(#cs-ribbon)"
        stroke="#6B420B"
        strokeWidth={1}
      />
      <Path
        d="M22 48 H78"
        stroke="#FFF4C8"
        strokeOpacity={0.5}
        strokeWidth={1.3}
        strokeLinecap="round"
      />
      <Circle cx={50} cy={52} r={7} fill="url(#cs-seal)" stroke="#6B1018" strokeWidth={1} />
      <Path
        d="M50 47.5 L51.3 50.6 L54.5 50.9 L52.1 53 L52.8 56.2 L50 54.5 L47.2 56.2 L47.9 53 L45.5 50.9 L48.7 50.6 Z"
        fill="#FFD9C2"
        fillOpacity={0.55}
      />

      {/* Top roll */}
      <Rect
        x={10}
        y={8}
        width={80}
        height={20}
        rx={10}
        fill="url(#cs-roll)"
        stroke="#84643A"
        strokeWidth={1.6}
      />
      <Path
        d="M20 12 H80"
        stroke="#FFFFFF"
        strokeOpacity={0.55}
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <Ellipse cx={17} cy={18} rx={4.4} ry={7} fill="#E2C48F" stroke="#84643A" strokeWidth={1.2} />
      <Ellipse cx={17} cy={18} rx={2} ry={3.4} fill="none" stroke="#9C7A48" strokeWidth={1} />
      <Ellipse cx={83} cy={18} rx={4.4} ry={7} fill="#E2C48F" stroke="#84643A" strokeWidth={1.2} />
      <Ellipse cx={83} cy={18} rx={2} ry={3.4} fill="none" stroke="#9C7A48" strokeWidth={1} />

      {/* Bottom roll */}
      <Rect
        x={10}
        y={84}
        width={80}
        height={20}
        rx={10}
        fill="url(#cs-roll)"
        stroke="#84643A"
        strokeWidth={1.6}
      />
      <Path
        d="M20 88 H80"
        stroke="#FFFFFF"
        strokeOpacity={0.45}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Path
        d="M14 98 Q50 104 86 98"
        stroke="#7A5A30"
        strokeOpacity={0.35}
        strokeWidth={1.5}
        fill="none"
      />
      <Ellipse cx={17} cy={94} rx={4.4} ry={7} fill="#E2C48F" stroke="#84643A" strokeWidth={1.2} />
      <Ellipse cx={17} cy={94} rx={2} ry={3.4} fill="none" stroke="#9C7A48" strokeWidth={1} />
      <Ellipse cx={83} cy={94} rx={4.4} ry={7} fill="#E2C48F" stroke="#84643A" strokeWidth={1.2} />
      <Ellipse cx={83} cy={94} rx={2} ry={3.4} fill="none" stroke="#9C7A48" strokeWidth={1} />
    </Svg>
  );
}

/** Front wood box: planks, iron bands, brass lock and feet. */
function FrontLayer() {
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <LinearGradient id="cf-wood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#C78344" />
          <Stop offset={0.35} stopColor="#A25E2D" />
          <Stop offset={0.8} stopColor="#7C431D" />
          <Stop offset={1} stopColor="#5C2E12" />
        </LinearGradient>
        <LinearGradient id="cf-shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#000000" stopOpacity={0.32} />
          <Stop offset={0.18} stopColor="#000000" stopOpacity={0} />
          <Stop offset={0.8} stopColor="#000000" stopOpacity={0} />
          <Stop offset={1} stopColor="#000000" stopOpacity={0.28} />
        </LinearGradient>
        <LinearGradient id="cf-steel" x1="0" y1="0" x2="1" y2="0">
          <Stop offset={0} stopColor="#1F2A3A" />
          <Stop offset={0.22} stopColor="#5B6E88" />
          <Stop offset={0.45} stopColor="#93A7C0" />
          <Stop offset={0.68} stopColor="#4E5F78" />
          <Stop offset={1} stopColor="#1A2332" />
        </LinearGradient>
        <LinearGradient id="cf-trim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#93A6BE" />
          <Stop offset={0.28} stopColor="#506079" />
          <Stop offset={0.75} stopColor="#2A3547" />
          <Stop offset={1} stopColor="#141C29" />
        </LinearGradient>
        <LinearGradient id="cf-brass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset={0} stopColor="#FFF2B8" />
          <Stop offset={0.32} stopColor="#F5C85A" />
          <Stop offset={0.68} stopColor="#C4892C" />
          <Stop offset={1} stopColor="#875514" />
        </LinearGradient>
        <ClipPath id="cf-clip">
          <Rect x={48} y={134} width={204} height={82} rx={9} />
        </ClipPath>
      </Defs>

      {/* Feet */}
      <Rect x={60} y={211} width={32} height={10} rx={4} fill="#1B110B" />
      <Rect x={64} y={212.5} width={24} height={2} rx={1} fill="#4A3020" opacity={0.7} />
      <Rect x={208} y={211} width={32} height={10} rx={4} fill="#1B110B" />
      <Rect x={212} y={212.5} width={24} height={2} rx={1} fill="#4A3020" opacity={0.7} />

      {/* Wood body */}
      <Rect x={48} y={134} width={204} height={82} rx={9} fill="url(#cf-wood)" />
      <G clipPath="url(#cf-clip)">
        {/* Plank seams and grain */}
        <Path
          d="M99 134 V216 M201 134 V216"
          stroke="#3F1F0B"
          strokeOpacity={0.55}
          strokeWidth={2}
        />
        <Path
          d="M101 134 V216 M203 134 V216"
          stroke="#E9AC6E"
          strokeOpacity={0.24}
          strokeWidth={1.3}
        />
        <Path
          d="M56 160 q 18 -4 35 0 M60 184 q 20 5 30 -1 M108 152 q 14 4 32 0 M110 180 q 14 -4 30 1 M208 156 q 14 3 30 0 M210 184 q 12 -4 28 1 M58 202 q 12 -3 24 0 M214 202 q 12 -3 26 0"
          stroke="#5B2F14"
          strokeOpacity={0.34}
          strokeWidth={1.2}
          strokeLinecap="round"
          fill="none"
        />
        <Rect x={48} y={134} width={204} height={82} fill="url(#cf-shade)" />

        {/* Iron bands */}
        <Rect x={68} y={134} width={20} height={82} fill="url(#cf-steel)" />
        <Rect x={212} y={134} width={20} height={82} fill="url(#cf-steel)" />
        <Rect x={72} y={134} width={2} height={82} fill="#D7E4F3" opacity={0.35} />
        <Rect x={216} y={134} width={2} height={82} fill="#D7E4F3" opacity={0.35} />
        <Rect x={85.5} y={134} width={1.6} height={82} fill="#0A111A" opacity={0.55} />
        <Rect x={229.5} y={134} width={1.6} height={82} fill="#0A111A" opacity={0.55} />

        {/* Bottom steel trim */}
        <Rect x={48} y={194} width={204} height={22} fill="url(#cf-trim)" />
        <Rect x={50} y={196} width={200} height={1.6} fill="#DCE8F6" opacity={0.45} />
        <Rect x={50} y={212} width={200} height={4} fill="#05080D" opacity={0.45} />

        {/* Top edge light */}
        <Path
          d="M58 137 H242"
          stroke="#F1B378"
          strokeOpacity={0.35}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </G>

      <Rect
        x={48}
        y={134}
        width={204}
        height={82}
        rx={9}
        fill="none"
        stroke="#190B04"
        strokeWidth={2.4}
        opacity={0.9}
      />

      {/* Band rivets */}
      <Rivet cx={78} cy={150} />
      <Rivet cx={78} cy={186} />
      <Rivet cx={222} cy={150} />
      <Rivet cx={222} cy={186} />
      {/* Trim rivets */}
      <Rivet cx={58} cy={205} r={2.4} />
      <Rivet cx={106} cy={205} r={2.4} />
      <Rivet cx={194} cy={205} r={2.4} />
      <Rivet cx={242} cy={205} r={2.4} />

      {/* Brass lock plate */}
      <Path
        d="M132 151 H168 Q174 151 174 157 V180 Q174 195 150 202 Q126 195 126 180 V157 Q126 151 132 151 Z"
        fill="url(#cf-brass)"
        stroke="#563305"
        strokeWidth={2.2}
      />
      <Path
        d="M132.5 156 H167.5 Q169.5 156 169.5 157.5 V180 Q169.5 191 150 197 Q130.5 191 130.5 180 V157.5 Q130.5 156 132.5 156 Z"
        fill="none"
        stroke="#FFF1B5"
        strokeOpacity={0.55}
        strokeWidth={1.4}
      />
      <Circle cx={134} cy={161} r={2} fill="#7A4D10" />
      <Circle cx={166} cy={161} r={2} fill="#7A4D10" />
      <Circle cx={134.6} cy={160.4} r={0.8} fill="#FFE9A0" />
      <Circle cx={166.6} cy={160.4} r={0.8} fill="#FFE9A0" />
      <Circle cx={134} cy={185} r={2} fill="#7A4D10" />
      <Circle cx={166} cy={185} r={2} fill="#7A4D10" />
      <Circle cx={134.6} cy={184.4} r={0.8} fill="#FFE9A0" />
      <Circle cx={166.6} cy={184.4} r={0.8} fill="#FFE9A0" />

      {/* Keyhole */}
      <Circle cx={150} cy={172} r={5.6} fill="#2A1606" />
      <Path d="M146.6 174 H153.4 L155.2 188 Q150 191 144.8 188 Z" fill="#2A1606" />
      <Path
        d="M145.6 170.4 A5.6 5.6 0 0 1 152 167.8"
        stroke="#FFE9A0"
        strokeOpacity={0.55}
        strokeWidth={1.1}
        fill="none"
        strokeLinecap="round"
      />
    </Svg>
  );
}

/** The domed lid with steel bands, rivets and the brass hasp. */
function LidLayer() {
  return (
    <Svg width={216} height={104} viewBox="0 0 216 104">
      <Defs>
        <LinearGradient id="cl-wood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#E8A763" />
          <Stop offset={0.45} stopColor="#C58142" />
          <Stop offset={1} stopColor="#965324" />
        </LinearGradient>
        <LinearGradient id="cl-steel" x1="0" y1="0" x2="1" y2="0">
          <Stop offset={0} stopColor="#1F2A3A" />
          <Stop offset={0.22} stopColor="#5B6E88" />
          <Stop offset={0.45} stopColor="#9AAEC7" />
          <Stop offset={0.68} stopColor="#53657F" />
          <Stop offset={1} stopColor="#1A2332" />
        </LinearGradient>
        <LinearGradient id="cl-trim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#A3B5CC" />
          <Stop offset={0.35} stopColor="#586983" />
          <Stop offset={1} stopColor="#1B2434" />
        </LinearGradient>
        <LinearGradient id="cl-brass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset={0} stopColor="#FFF0B0" />
          <Stop offset={0.35} stopColor="#F2C354" />
          <Stop offset={0.72} stopColor="#C4892C" />
          <Stop offset={1} stopColor="#8A5816" />
        </LinearGradient>
        <ClipPath id="cl-clip">
          <Path d={LID_PATH} />
        </ClipPath>
      </Defs>

      <Path d={LID_PATH} fill="url(#cl-wood)" />
      <G clipPath="url(#cl-clip)">
        {/* Plank seams */}
        <Path
          d="M53 4 C49 28 49 56 53 82 M163 4 C167 28 167 56 163 82"
          stroke="#562B10"
          strokeOpacity={0.45}
          strokeWidth={2}
          fill="none"
        />
        <Path
          d="M55.5 4 C51.5 28 51.5 56 55.5 82 M165.5 4 C169.5 28 169.5 56 165.5 82"
          stroke="#F8C388"
          strokeOpacity={0.26}
          strokeWidth={1.3}
          fill="none"
        />
        <Path d="M108 2 V82" stroke="#562B10" strokeOpacity={0.4} strokeWidth={2} />
        {/* Grain */}
        <Path
          d="M62 28 q 14 4 28 1 M58 56 q 14 -4 28 0 M126 22 q 14 -4 28 0 M126 60 q 12 4 26 1"
          stroke="#6C3A17"
          strokeOpacity={0.32}
          strokeWidth={1.2}
          fill="none"
          strokeLinecap="round"
        />
        {/* Glossy crown light */}
        <Path
          d="M22 44 C34 18 70 8 108 8 C146 8 182 18 194 44"
          stroke="#FFE2B4"
          strokeOpacity={0.32}
          strokeWidth={6}
          fill="none"
          strokeLinecap="round"
        />
        {/* Steel bands */}
        <Rect x={26} y={0} width={20} height={84} fill="url(#cl-steel)" />
        <Rect x={170} y={0} width={20} height={84} fill="url(#cl-steel)" />
        <Rect x={30} y={0} width={2} height={84} fill="#D7E4F3" opacity={0.35} />
        <Rect x={174} y={0} width={2} height={84} fill="#D7E4F3" opacity={0.35} />
        <Rect x={43.5} y={0} width={1.6} height={84} fill="#0A111A" opacity={0.55} />
        <Rect x={187.5} y={0} width={1.6} height={84} fill="#0A111A" opacity={0.55} />
        {/* Bottom steel lip */}
        <Rect x={0} y={72} width={216} height={10} fill="url(#cl-trim)" />
        <Rect x={4} y={73} width={208} height={1.5} fill="#DCE8F6" opacity={0.4} />
      </G>

      <Path d={LID_PATH} fill="none" stroke="#1D0E05" strokeWidth={2.4} opacity={0.9} />
      <Path
        d="M12 58 C10 26 50 6 108 6"
        stroke="#FFE8C0"
        strokeOpacity={0.38}
        strokeWidth={2}
        fill="none"
        strokeLinecap="round"
      />

      {/* Lid band rivets */}
      <Rivet cx={36} cy={58} r={2.5} />
      <Rivet cx={180} cy={58} r={2.5} />
      <Rivet cx={36} cy={34} r={2.5} />
      <Rivet cx={180} cy={34} r={2.5} />

      {/* Brass hasp over the lock */}
      <Rect
        x={100}
        y={60}
        width={16}
        height={42}
        rx={6}
        fill="url(#cl-brass)"
        stroke="#563305"
        strokeWidth={2}
      />
      <Rect x={103} y={64} width={4} height={34} rx={2} fill="#FFF2B8" opacity={0.45} />
      <Circle cx={108} cy={74} r={2.6} fill="#7A4D10" />
      <Circle cx={107.2} cy={73.2} r={1} fill="#FFE9A0" />
    </Svg>
  );
}

function Sparkle({
  progress,
  pulse,
  x,
  y,
  size,
  start,
}: {
  progress: SharedValue<number>;
  pulse: SharedValue<number>;
  x: number;
  y: number;
  size: number;
  start: number;
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const appear = interpolate(p, [start, start + 0.15], [0, 1], CLAMP);
    const scale = interpolate(p, [start, start + 0.15], [0.3, 1], CLAMP);
    return {
      opacity: appear * (0.76 + 0.24 * pulse.value),
      transform: [{ scale }],
    };
  });
  return (
    <Animated.View
      style={[styles.sparkle, { left: x, top: y, width: size, height: size }, style]}
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d={STAR_PATH} fill="#FFEFA8" stroke="#E8A526" strokeWidth={0.8} />
      </Svg>
    </Animated.View>
  );
}

const SPARKLES = [
  { x: 54, y: 50, size: 18, start: 0.68 },
  { x: 226, y: 34, size: 22, start: 0.72 },
  { x: 262, y: 96, size: 13, start: 0.76 },
  { x: 28, y: 112, size: 12, start: 0.8 },
  { x: 143, y: 2, size: 12, start: 0.84 },
];

interface Props {
  /** False: closed chest, still. True: plays the opening (or shows the open state under reduce-motion). */
  opened: boolean;
}

/**
 * The Chest illustration: a wooden chest with iron bands, brass lock and a sealed scroll.
 * Tapping it lifts the lid, blooms warm light and raises the scroll. Under reduce-motion
 * the opened state is shown at once, with no movement.
 */
export function ChestArt({ opened }: Props) {
  const reduce = useReducedMotion();
  const progress = useSharedValue(opened && reduce ? 1 : 0);
  const pulse = useSharedValue(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!opened) {
      progress.value = 0;
      return;
    }
    if (reduce) {
      progress.value = 1;
      return;
    }
    progress.value = withTiming(1, { duration: 1050, easing: Easing.out(Easing.cubic) });
  }, [opened, reduce, progress]);

  useEffect(() => {
    if (!opened || reduce) {
      cancelAnimation(pulse);
      cancelAnimation(spin);
      pulse.value = 0;
      spin.value = 0;
      return;
    }
    const timer = setTimeout(() => {
      pulse.value = withRepeat(
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      );
      spin.value = withRepeat(withTiming(360, { duration: 48000, easing: Easing.linear }), -1);
    }, 900);
    return () => {
      clearTimeout(timer);
      cancelAnimation(pulse);
      cancelAnimation(spin);
    };
  }, [opened, reduce, pulse, spin]);

  const glowStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const appear = interpolate(p, [0.28, 0.72], [0, 1], CLAMP);
    const scale = interpolate(p, [0.28, 0.78], [0.55, 1], CLAMP) * (0.96 + pulse.value * 0.06);
    return {
      opacity: appear * (0.86 + pulse.value * 0.14),
      transform: [{ scale }],
    };
  });

  const raysStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const appear = interpolate(p, [0.34, 0.78], [0, 0.95], CLAMP);
    const scale = interpolate(p, [0.34, 0.85], [0.6, 1], CLAMP);
    return {
      opacity: appear * (0.78 + pulse.value * 0.22),
      transform: [{ rotate: `${spin.value}deg` }, { scale }],
    };
  });

  const lidBackStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0.3, 0.54], [0, 1], CLAMP),
      transform: [{ translateY: interpolate(p, [0.3, 0.58], [14, 0], CLAMP) }],
    };
  });

  const scrollStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0.42, 0.54], [0, 1], CLAMP),
      transform: [
        { translateY: interpolate(p, [0.42, 0.9], [124, 0], CLAMP) },
        { scale: interpolate(p, [0.42, 0.9], [0.88, 1], CLAMP) },
      ],
    };
  });

  const lidStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const rotateX = interpolate(p, [0.12, 0.48], [0, -96], CLAMP);
    const lift = interpolate(p, [0, 0.16, 0.5, 1], [0, -7, -2, 0], CLAMP);
    return {
      opacity: interpolate(p, [0, 0.4, 0.52], [1, 1, 0], CLAMP),
      transform: [{ perspective: 520 }, { translateY: lift }, { rotateX: `${rotateX}deg` }],
    };
  });

  return (
    <View style={styles.stage} pointerEvents="none">
      <View style={styles.fill}>
        <ShadowLayer />
      </View>

      <Animated.View style={[styles.glowWrap, glowStyle]}>
        <GlowLayer />
      </Animated.View>

      <Animated.View style={[styles.fill, raysStyle]}>
        <RaysLayer />
      </Animated.View>

      <Animated.View style={[styles.lidBack, lidBackStyle]}>
        <LidBackLayer />
      </Animated.View>

      <View style={styles.interior}>
        <InteriorLayer />
      </View>

      <View style={styles.scrollClip}>
        <Animated.View style={[styles.scrollWrap, scrollStyle]}>
          <Scroll />
        </Animated.View>
      </View>

      <View style={styles.fill}>
        <FrontLayer />
      </View>

      <Animated.View style={[styles.lidWrap, styles.lidOrigin, lidStyle]}>
        <LidLayer />
      </Animated.View>

      {SPARKLES.map((s, i) => (
        <Sparkle key={i} progress={progress} pulse={pulse} {...s} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: W,
    height: H,
    alignSelf: 'center',
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: H,
  },
  glowWrap: {
    position: 'absolute',
    left: 20,
    top: -4,
    width: 260,
    height: 260,
  },
  lidBack: {
    position: 'absolute',
    left: 48,
    top: 44,
    width: 204,
    height: 100,
  },
  interior: {
    position: 'absolute',
    left: 48,
    top: 116,
    width: 204,
    height: 24,
  },
  scrollClip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: W,
    height: 134,
    overflow: 'hidden',
  },
  scrollWrap: {
    position: 'absolute',
    left: 100,
    top: 14,
    width: 100,
    height: 112,
  },
  lidWrap: {
    position: 'absolute',
    left: 42,
    top: 64,
    width: 216,
    height: 104,
  },
  lidOrigin: {
    // Hinge at the bottom edge of the lid (y = 80 of the 104 unit box).
    transformOrigin: '108px 80px',
  },
  sparkle: {
    position: 'absolute',
  },
});
