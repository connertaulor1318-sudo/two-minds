import { useMemo } from 'react';
import {
  BlendMode,
  BlurStyle,
  Canvas,
  ClipOp,
  PaintStyle,
  Picture,
  Skia,
  StrokeCap,
  TileMode,
} from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import {
  ASH_START,
  BLEED,
  BLOW_START,
  BURN_END,
  BURN_START,
  buildBurnScene,
} from './model';
import type { BurnColorSet, BurnEffectProps } from './types';

/**
 * The burn effect, drawn in one Skia canvas that covers the card and its
 * surroundings. Every frame is a single picture: char front, glowing edges,
 * cracks, dissolve holes and about 300 ash, ember, smoke and heat particles.
 */
export default function BurnPainter({ width, height, radius, progress, colors }: BurnEffectProps) {
  const pal = useMemo(() => {
    const c = colors as BurnColorSet;
    const conv = (value: string) => Skia.Color(value);
    return {
      char: conv(c.burnChar),
      charDeep: conv(c.burnCharDeep),
      lip: conv(c.burnCharLip),
      lipHi: conv(c.burnCharLipHi),
      glowCore: conv(c.burnGlowCore),
      glowMid: conv(c.burnGlowMid),
      glowDeep: conv(c.burnGlowDeep),
      emberHot: conv(c.burnEmberHot),
      ember: conv(c.burnEmber),
      ash: conv(c.burnAsh),
      ashDark: conv(c.burnAshDark),
      ashLight: conv(c.burnAshLight),
      smoke: conv(c.burnSmoke),
      shadow: conv(c.burnShadow),
      glowClear: Skia.Color('rgba(217, 72, 15, 0)'),
      toast: Skia.Color('#6A3414'),
      emberEdge: Skia.Color('#FFD58A'),
    };
  }, [colors]);

  const ctx = useMemo(() => {
    const scene = buildBurnScene(width, height);
    const ox = BLEED;
    const oy = BLEED;

    const paint = () => Skia.Paint();

    const charFill = paint();
    charFill.setStyle(PaintStyle.Fill);
    charFill.setAntiAlias(true);
    charFill.setShader(
      Skia.Shader.MakeLinearGradient(
        Skia.Point(ox, oy + height),
        Skia.Point(ox + width, oy),
        [pal.char, pal.charDeep],
        [0.45, 1],
        TileMode.Clamp,
      ),
    );

    const shadow = paint();
    shadow.setStyle(PaintStyle.Stroke);
    shadow.setStrokeWidth(14);
    shadow.setStrokeCap(StrokeCap.Round);
    shadow.setAntiAlias(true);
    shadow.setColor(pal.shadow);
    shadow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 8, false));

    const toast = paint();
    toast.setStyle(PaintStyle.Stroke);
    toast.setStrokeWidth(30);
    toast.setStrokeCap(StrokeCap.Round);
    toast.setAntiAlias(true);
    toast.setColor(pal.toast);
    toast.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 12, false));

    const charWarm = paint();
    charWarm.setStyle(PaintStyle.Stroke);
    charWarm.setStrokeWidth(46);
    charWarm.setStrokeCap(StrokeCap.Round);
    charWarm.setAntiAlias(true);
    charWarm.setColor(pal.glowDeep);
    charWarm.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 16, false));

    const edge = paint();
    edge.setStyle(PaintStyle.Stroke);
    edge.setStrokeCap(StrokeCap.Round);
    edge.setAntiAlias(true);
    edge.setColor(pal.emberEdge);
    edge.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 1.6, false));

    const grit = paint();
    grit.setStyle(PaintStyle.Fill);
    grit.setAntiAlias(true);
    grit.setColor(pal.lipHi);

    const lip = paint();
    lip.setStyle(PaintStyle.Stroke);
    lip.setStrokeWidth(14);
    lip.setStrokeCap(StrokeCap.Round);
    lip.setAntiAlias(true);
    lip.setColor(pal.lip);

    const lipHi = paint();
    lipHi.setStyle(PaintStyle.Stroke);
    lipHi.setStrokeWidth(2.0);
    lipHi.setStrokeCap(StrokeCap.Round);
    lipHi.setAntiAlias(true);
    lipHi.setColor(pal.lipHi);

    const bloom = paint();
    bloom.setStyle(PaintStyle.Stroke);
    bloom.setStrokeWidth(34);
    bloom.setStrokeCap(StrokeCap.Round);
    bloom.setAntiAlias(true);
    bloom.setColor(pal.glowDeep);
    bloom.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 20, false));

    const glow = paint();
    glow.setStyle(PaintStyle.Stroke);
    glow.setStrokeWidth(12);
    glow.setStrokeCap(StrokeCap.Round);
    glow.setAntiAlias(true);
    glow.setColor(pal.glowMid);
    glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 7, false));

    const emberBand = paint();
    emberBand.setStyle(PaintStyle.Stroke);
    emberBand.setStrokeWidth(7);
    emberBand.setStrokeCap(StrokeCap.Round);
    emberBand.setAntiAlias(true);
    emberBand.setColor(pal.ember);
    emberBand.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 2.5, false));

    const crackGlow = paint();
    crackGlow.setStyle(PaintStyle.Stroke);
    crackGlow.setStrokeWidth(4);
    crackGlow.setStrokeCap(StrokeCap.Round);
    crackGlow.setAntiAlias(true);
    crackGlow.setColor(pal.glowMid);
    crackGlow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 4, false));

    const crack = paint();
    crack.setStyle(PaintStyle.Stroke);
    crack.setStrokeWidth(1.3);
    crack.setStrokeCap(StrokeCap.Round);
    crack.setAntiAlias(true);
    crack.setColor(pal.glowCore);

    const clear = paint();
    clear.setStyle(PaintStyle.Fill);
    clear.setBlendMode(BlendMode.Clear);

    const ashPaint = paint();
    ashPaint.setStyle(PaintStyle.Fill);
    ashPaint.setAntiAlias(true);

    const emberHot = paint();
    emberHot.setStyle(PaintStyle.Fill);
    emberHot.setAntiAlias(true);
    emberHot.setColor(pal.emberHot);

    const ember = paint();
    ember.setStyle(PaintStyle.Fill);
    ember.setAntiAlias(true);
    ember.setColor(pal.ember);

    const emberTrail = paint();
    emberTrail.setStyle(PaintStyle.Stroke);
    emberTrail.setStrokeCap(StrokeCap.Round);
    emberTrail.setAntiAlias(true);
    emberTrail.setColor(pal.ember);

    const emberHalo = paint();
    emberHalo.setStyle(PaintStyle.Fill);
    emberHalo.setAntiAlias(true);
    emberHalo.setColor(pal.ember);
    emberHalo.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 5, false));

    const smoke = paint();
    smoke.setStyle(PaintStyle.Fill);
    smoke.setAntiAlias(true);
    smoke.setColor(pal.smoke);
    smoke.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 9, false));

    const shimmer = paint();
    shimmer.setStyle(PaintStyle.Fill);
    shimmer.setAntiAlias(true);
    shimmer.setColor(pal.glowCore);
    shimmer.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 6, false));

    const igniteGlow = paint();
    igniteGlow.setStyle(PaintStyle.Fill);
    igniteGlow.setAntiAlias(true);
    igniteGlow.setShader(
      Skia.Shader.MakeRadialGradient(
        Skia.Point(ox + 16 * scene.scale, oy + height - 12 * scene.scale),
        86 * scene.scale,
        [pal.glowCore, pal.glowMid, pal.glowDeep, pal.glowClear],
        [0, 0.16, 0.42, 1],
        TileMode.Clamp,
      ),
    );

    return {
      scene,
      recorder: Skia.PictureRecorder(),
      charBuilder: Skia.PathBuilder.Make(),
      frontBuilder: Skia.PathBuilder.Make(),
      layerPaint: paint(),
      paints: {
        charFill,
        shadow,
        toast,
        charWarm,
        edge,
        grit,
        lip,
        lipHi,
        bloom,
        glow,
        emberBand,
        crackGlow,
        crack,
        clear,
        ashPaint,
        emberHot,
        ember,
        emberTrail,
        emberHalo,
        smoke,
        shimmer,
        igniteGlow,
      },
    };
  }, [width, height, pal]);

  const picture = useDerivedValue(() => {
    'worklet';
    const t = progress.value;
    const w = width;
    const h = height;
    const ox = BLEED;
    const oy = BLEED;
    const scene = ctx.scene;
    const p = ctx.paints;
    const canvas = ctx.recorder.beginRecording(
      Skia.XYWHRect(0, 0, w + BLEED * 2, h + BLEED * 2),
    );

    const samples = 64;
    let bp = (t - BURN_START) / (BURN_END - BURN_START);
    if (bp < 0) bp = 0;
    if (bp > 1) bp = 1;

    const frontXAt = (y: number): number => {
      const pe = bp * bp * (3 - 2 * bp);
      const base = -0.42 * w + pe * 1.52 * w + (1 - y / h) * 0.22 * w;
      const rag =
        Math.sin(y * 0.038 + t * 0.003) * 10 +
        Math.sin(y * 0.091 - t * 0.0042 + 1.7) * 4.2 +
        Math.sin(y * 0.185 + t * 0.006 + 0.4) * 1.6;
      return base + rag * scene.scale;
    };

    // ---- Char, cracks, curled edge, dissolve holes -------------------------
    let front: ReturnType<typeof ctx.frontBuilder.build> | null = null;
    if (t > BURN_START) {
      const fb = ctx.frontBuilder.reset();
      fb.moveTo(ox + frontXAt(0), oy);
      for (let i = 1; i <= samples; i += 1) {
        const y = (i / samples) * h;
        fb.lineTo(ox + frontXAt(y), oy + y);
      }
      front = fb.build();

      const cb = ctx.charBuilder.reset();
      cb.moveTo(ox - 30, oy - 30);
      cb.lineTo(ox + frontXAt(0), oy - 30);
      for (let i = 0; i <= samples; i += 1) {
        const y = (i / samples) * h;
        cb.lineTo(ox + frontXAt(y), oy + y);
      }
      cb.lineTo(ox + frontXAt(h), oy + h + 30);
      cb.lineTo(ox - 30, oy + h + 30);
      cb.close();
      const charPath = cb.build();

      canvas.save();
      canvas.clipRRect(
        Skia.RRectXY(Skia.XYWHRect(ox, oy, w, h), radius, radius),
        ClipOp.Intersect,
        true,
      );

      // Toasted paper and soft scorch shadow ahead of the front.
      if (bp < 0.99) {
        p.toast.setAlphaf(0.42);
        canvas.drawPath(front, p.toast);
        p.shadow.setAlphaf(0.4);
        canvas.drawPath(front, p.shadow);
      }

      canvas.saveLayer(ctx.layerPaint);

      canvas.drawPath(charPath, p.charFill);

      // Warm glow on the char near the hot edge.
      if (bp < 0.99) {
        canvas.save();
        canvas.clipPath(charPath, ClipOp.Intersect, true);
        p.charWarm.setAlphaf(0.2);
        canvas.drawPath(front, p.charWarm);
        canvas.restore();
      }

      // Fine soot grain on the char.
      const gritList = scene.grit;
      for (let i = 0; i < gritList.length; i += 1) {
        const gr = gritList[i];
        const ga = t - gr.tArrive;
        if (ga <= 0) continue;
        let gal = ga / 160;
        if (gal > 1) gal = 1;
        p.grit.setAlphaf(0.16 * gal);
        canvas.drawCircle(ox + gr.x, oy + gr.y, gr.r, p.grit);
      }

      // Glowing cracks behind the front.
      const cracks = scene.cracks;
      for (let i = 0; i < cracks.length; i += 1) {
        const ck = cracks[i];
        const age = t - ck.tArrive;
        if (age <= 0) continue;
        const cool = age / 850;
        if (cool >= 1) continue;
        let a = age / 130;
        if (a > 1) a = 1;
        a *= 1 - cool;
        const flick = 0.75 + 0.25 * Math.sin(t * 0.03 + i * 1.7);
        const g = a * flick;
        p.crackGlow.setAlphaf(0.32 * g);
        canvas.drawLine(ox + ck.x1, oy + ck.y1, ox + ck.x2, oy + ck.y2, p.crackGlow);
        canvas.drawLine(ox + ck.x2, oy + ck.y2, ox + ck.x3, oy + ck.y3, p.crackGlow);
        p.crack.setAlphaf(0.55 * g);
        canvas.drawLine(ox + ck.x1, oy + ck.y1, ox + ck.x2, oy + ck.y2, p.crack);
        canvas.drawLine(ox + ck.x2, oy + ck.y2, ox + ck.x3, oy + ck.y3, p.crack);
      }

      // Curled scorched lip on the leading edge.
      if (bp < 0.99) {
        p.lip.setAlphaf(0.95);
        canvas.save();
        canvas.translate(-2, 0);
        canvas.drawPath(front, p.lip);
        canvas.restore();
        p.lipHi.setAlphaf(0.6);
        canvas.save();
        canvas.translate(-6, 0);
        canvas.drawPath(front, p.lipHi);
        canvas.restore();
      }

      // Dissolve: the char breaks into ash as holes open.
      if (t > ASH_START) {
        const holes = scene.holes;
        for (let i = 0; i < holes.length; i += 1) {
          const ho = holes[i];
          const ht = t - ho.t0;
          if (ht <= 0) continue;
          let gp = ht / ho.dur;
          if (gp > 1) gp = 1;
          const e = gp * gp * (3 - 2 * gp);
          const rr = ho.r * e;
          if (rr < 0.5) continue;
          canvas.save();
          canvas.translate(ox + ho.cx, oy + ho.cy);
          canvas.rotate(ho.angle, 0, 0);
          canvas.scale(1, 0.72);
          canvas.drawCircle(0, 0, rr, p.clear);
          canvas.restore();
          // A second offset bite makes each hole lumpy, not a clean circle.
          const ha = (ho.angle * 3.1416) / 180;
          canvas.save();
          canvas.translate(
            ox + ho.cx + Math.cos(ha) * rr * 0.55,
            oy + ho.cy + Math.sin(ha) * rr * 0.4,
          );
          canvas.rotate(ho.angle + 70, 0, 0);
          canvas.scale(1, 0.8);
          canvas.drawCircle(0, 0, rr * 0.62, p.clear);
          canvas.restore();
        }
      }

      canvas.restore();
      canvas.restore();
    }

    // ---- Ignite glow at the bottom-left corner ------------------------------
    if (t < 1000) {
      let g = t / 260;
      if (g > 1) g = 1;
      const gIn = g * g * (3 - 2 * g);
      let out = (t - 460) / 540;
      if (out < 0) out = 0;
      if (out > 1) out = 1;
      const gOut = 1 - out * out * (3 - 2 * out);
      const al = gIn * gOut;
      if (al > 0.002) {
        const cx = ox + 16 * scene.scale;
        const cy = oy + h - 12 * scene.scale;
        const flick = 0.9 + 0.1 * Math.sin(t * 0.04);
        canvas.save();
        canvas.clipRRect(
          Skia.RRectXY(Skia.XYWHRect(ox, oy, w, h), radius, radius),
          ClipOp.Intersect,
          true,
        );
        p.igniteGlow.setAlphaf(0.85 * al * flick);
        canvas.drawCircle(cx, cy, (86 * scene.scale) * (0.6 + 0.4 * gIn), p.igniteGlow);
        canvas.restore();
      }
    }

    // ---- Glowing bloom along the burn front ---------------------------------
    if (front !== null && bp < 0.99) {
      const flick = 0.8 + 0.2 * Math.sin(t * 0.028) * Math.sin(t * 0.011 + 1);
      canvas.save();
      canvas.clipRRect(
        Skia.RRectXY(
          Skia.XYWHRect(ox - 26, oy - 26, w + 52, h + 52),
          radius + 18,
          radius + 18,
        ),
        ClipOp.Intersect,
        true,
      );
      p.bloom.setAlphaf(0.36 * flick);
      canvas.drawPath(front, p.bloom);
      p.glow.setAlphaf(0.55 * flick);
      canvas.drawPath(front, p.glow);
      p.emberBand.setAlphaf(0.42 * flick);
      canvas.drawPath(front, p.emberBand);
      // Uneven hot edge: short glowing segments that flicker along the front.
      const segs = 22;
      for (let i = 0; i < segs; i += 1) {
        const y0 = (i / segs) * h;
        const y1 = ((i + 1.15) / segs) * h;
        const n =
          0.5 +
          0.5 *
            Math.sin(i * 1.9 + t * 0.008 + Math.sin(t * 0.003 + i * 0.7) * 1.8);
        p.edge.setAlphaf((0.2 + 0.62 * n) * flick);
        p.edge.setStrokeWidth(2 + 3.6 * n);
        canvas.drawLine(
          ox + frontXAt(y0),
          oy + y0,
          ox + frontXAt(Math.min(h, y1)),
          oy + Math.min(h, y1),
          p.edge,
        );
      }
      canvas.restore();
    }

    // ---- Particle motion -----------------------------------------------------
    let px = 0;
    let py = 0;
    let pa = 0;
    const step = (pt: (typeof scene.ash)[number], tt: number) => {
      const age = (tt - pt.t0) / 1000;
      const aMs = tt - pt.t0;
      const k = pt.drag;
      const e = Math.exp(-k * age);
      const base = (1 - e) / k;
      let x = pt.sx + pt.vx * base;
      let y = pt.sy + pt.vy * base + (pt.gy / k) * (age - base);
      const wt = (tt - BLOW_START) / 1000 - pt.wdelay;
      if (wt > 0) {
        const kw = 1.5;
        const wd = pt.windA * (wt - (1 - Math.exp(-kw * wt)) / kw);
        x += pt.wx * wd;
        y += pt.wy * wd;
      }
      const wob = age * pt.freq + pt.ph;
      x += Math.sin(wob) * pt.turb;
      y += Math.cos(wob * 0.83 + 1.1) * pt.turb * 0.7;
      let al = aMs / 110;
      if (al > 1) al = 1;
      const left = pt.life - aMs;
      if (left < 320) al *= left / 320;
      if (al < 0) al = 0;
      px = x;
      py = y;
      pa = al;
    };

    // Smoke wisps.
    const smoke = scene.smoke;
    for (let i = 0; i < smoke.length; i += 1) {
      const pt = smoke[i];
      const aMs = t - pt.t0;
      if (aMs <= 0 || aMs >= pt.life) continue;
      step(pt, t);
      if (pa <= 0) continue;
      const grow = 1 + aMs / 1400;
      const r = pt.size * grow;
      const sx0 = ox + px;
      const sy0 = oy + py;
      p.smoke.setAlphaf(pa * pt.alpha);
      canvas.drawCircle(sx0, sy0, r, p.smoke);
      canvas.drawCircle(sx0 + r * 0.5 * Math.sin(aMs * 0.003 + pt.ph), sy0 - r * 0.7, r * 0.75, p.smoke);
      canvas.drawCircle(sx0 - r * 0.5, sy0 - r * 1.25, r * 0.58, p.smoke);
    }

    // Heat shimmer streaks.
    const shimmer = scene.shimmer;
    for (let i = 0; i < shimmer.length; i += 1) {
      const pt = shimmer[i];
      const aMs = t - pt.t0;
      if (aMs <= 0 || aMs >= pt.life) continue;
      step(pt, t);
      if (pa <= 0) continue;
      const sway = Math.sin(aMs * 0.012 + pt.ph) * 4;
      p.shimmer.setAlphaf(pa * pt.alpha);
      canvas.save();
      canvas.translate(ox + px + sway, oy + py);
      canvas.scale(1, 3.0);
      canvas.drawCircle(0, 0, pt.size, p.shimmer);
      canvas.restore();
    }

    // Ash flakes.
    const ash = scene.ash;
    for (let i = 0; i < ash.length; i += 1) {
      const pt = ash[i];
      const aMs = t - pt.t0;
      if (aMs <= 0 || aMs >= pt.life) continue;
      step(pt, t);
      if (pa <= 0) continue;
      if (pt.shade < 0.3) p.ashPaint.setColor(pal.ashDark);
      else if (pt.shade < 0.72) p.ashPaint.setColor(pal.ash);
      else p.ashPaint.setColor(pal.ashLight);
      p.ashPaint.setAlphaf(pa * pt.alpha);
      canvas.save();
      canvas.translate(ox + px, oy + py);
      canvas.rotate((pt.rot0 + (pt.spin * aMs) / 1000) * 57.2958, 0, 0);
      canvas.scale(1, 0.62);
      canvas.drawCircle(0, 0, pt.size, p.ashPaint);
      canvas.restore();
    }

    // Embers with a short trail and a soft halo.
    const embers = scene.embers;
    for (let i = 0; i < embers.length; i += 1) {
      const pt = embers[i];
      const aMs = t - pt.t0;
      if (aMs <= 0 || aMs >= pt.life) continue;
      step(pt, t);
      if (pa <= 0) continue;
      const ex = ox + px;
      const ey = oy + py;
      step(pt, t - 22);
      const tx = ox + px;
      const ty = oy + py;
      const tw = 0.62 + 0.38 * Math.sin(aMs * 0.022 * pt.freq + pt.ph * 3);
      const al = pa * pt.alpha * tw;
      if (al <= 0) continue;
      p.emberHalo.setAlphaf(0.28 * al);
      canvas.drawCircle(ex, ey, pt.size * 3.4, p.emberHalo);
      p.emberTrail.setAlphaf(0.5 * al);
      p.emberTrail.setStrokeWidth(pt.size * 1.05);
      canvas.drawLine(tx, ty, ex, ey, p.emberTrail);
      if (pt.shade < 0.45) {
        p.emberHot.setAlphaf(al);
        canvas.drawCircle(ex, ey, pt.size, p.emberHot);
      } else {
        p.ember.setAlphaf(al);
        canvas.drawCircle(ex, ey, pt.size, p.ember);
      }
    }

    return ctx.recorder.finishRecordingAsPicture();
  }, [width, height, radius, pal, ctx]);

  return (
    <Canvas
      style={{
        position: 'absolute',
        left: -BLEED,
        top: -BLEED,
        width: width + BLEED * 2,
        height: height + BLEED * 2,
      }}
    >
      <Picture picture={picture} />
    </Canvas>
  );
}
