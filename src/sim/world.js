// The whole game simulation. No DOM, no graphics: the same file runs in the browser and in Node.
import * as pl from 'planck';

export const DT = 1 / 120;

export const TUNE = {
  gravity: 11.5,
  jarMass: 10,
  hammerMass: 1.5,
  pivot: { x: 0, y: 0.86 }, // where the hands hold the handle, from the jar's centre
  minReach: 0.55,
  maxReach: 2.55,
  turnGain: 16, // 1/s, angle error -> turning speed
  slideGain: 16, // 1/s, length error -> sliding speed
  maxTurn: 13, // rad/s
  maxSlide: 8, // m/s
  drive: 150, // N per m/s of missing speed
  maxForce: 400, // N, about 3x the total weight
};

// [hammer friction, jar friction]
export const SURFACE = {
  rock: [1.15, 0.38],
  sand: [1.1, 0.45],
  palm: [1.2, 0.4],
  wood: [1.0, 0.34],
  cloth: [1.2, 0.6],
  metal: [0.75, 0.24],
  slide: [0.12, 0.01],
  ice: [0.2, 0.03],
  asteroid: [1.2, 0.45],
  fruit: [0.6, 0.3],
};

export const WATER_Y = -0.45;
export const WATER_X = -4.2; // the lake lies left of this

const V = (x, y) => new pl.Vec2(x, y);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function gravityAt(y, level) {
  const { from, to, least } = level.space;
  const t = clamp((y - from) / (to - from), 0, 1);
  return TUNE.gravity * (1 - (1 - least) * t);
}

export class Sim {
  constructor(level, { loose = true } = {}) {
    this.level = level;
    this.world = new pl.World({ gravity: V(0, 0) });
    this.dynamic = [];
    this.hits = []; // impacts of the last step, for the sound and dust
    this.water = null; // splash of the last step
    this.time = 0;

    for (const s of level.solids) {
      const b = this.world.createBody();
      const shape = new pl.Chain(s.pts.map((p) => V(p[0], p[1])), true);
      b.createFixture({ shape, friction: 0.5, restitution: 0, userData: s });
    }
    this.buildSwings(level);
    if (loose) this.buildLoose(level);
    this.buildPlayer(level.start);

    this.target = { x: 1.1, y: 0.4 }; // the hand, relative to the pivot
    this.groundAngle = 0;
    this.touching = 0;

    this.world.on('begin-contact', (c) => this.setFriction(c));
    this.world.on('pre-solve', (c) => this.setFriction(c));
    this.world.on('post-solve', (c, imp) => this.onHit(c, imp));
  }

  buildPlayer({ x, y }) {
    const T = TUNE;
    const jar = this.world.createBody({ type: 'dynamic', position: V(x, y), fixedRotation: true, bullet: true, allowSleep: false });
    const jarTag = { player: 'jar' };
    jar.createFixture({
      shape: new pl.Polygon([V(-0.26, -0.5), V(0.26, -0.5), V(0.5, -0.24), V(0.56, 0.06), V(0.42, 0.42), V(-0.42, 0.42), V(-0.56, 0.06), V(-0.5, -0.24)]),
      density: 1, restitution: 0.02, filterGroupIndex: -1, userData: jarTag,
    });
    // chest and head: narrower than the jar, so they only matter under a ceiling
    jar.createFixture({ shape: new pl.Circle(V(0, 0.78), 0.28), density: 0, filterGroupIndex: -1, userData: jarTag });
    jar.createFixture({ shape: new pl.Circle(V(0, 1.3), 0.25), density: 0, filterGroupIndex: -1, userData: jarTag });
    jar.setMassData({ mass: T.jarMass, center: V(0, 0), I: 0 });

    const px = x + T.pivot.x, py = y + T.pivot.y;
    const hammer = this.world.createBody({ type: 'dynamic', position: V(px + 1.1, py + 0.4), angle: Math.atan2(0.4, 1.1), bullet: true, allowSleep: false });
    hammer.createFixture({
      shape: new pl.Polygon([V(-0.1, -0.2), V(-0.06, -0.25), V(0.06, -0.25), V(0.1, -0.2), V(0.1, 0.2), V(0.06, 0.25), V(-0.06, 0.25), V(-0.1, 0.2)]),
      density: 1, restitution: 0, filterGroupIndex: -1, userData: { player: 'hammer' },
    });
    hammer.setMassData({ mass: T.hammerMass, center: V(0, 0), I: 0.12 });

    this.joint = this.world.createJoint(new pl.WheelJoint({ frequencyHz: 0, dampingRatio: 0, enableMotor: false, collideConnected: false },
      hammer, jar, V(px, py), V(Math.cos(hammer.getAngle()), Math.sin(hammer.getAngle()))));
    // planck leaves these two undefined while the spring is off, and they turn everything into NaN
    this.joint.m_sAx = 0;
    this.joint.m_sBx = 0;
    this.jar = jar;
    this.hammer = hammer;
    this.dynamic.push(jar, hammer);
  }

  buildSwings(level) {
    this.swings = [];
    for (const s of level.swings || []) {
      const anchor = this.world.createBody({ position: V(s.x, s.y) });
      const b = this.world.createBody({ type: 'dynamic', position: V(s.x, s.y - s.rope), angularDamping: 0.6, linearDamping: 0.15 });
      for (const poly of s.shapes) b.createFixture({ shape: new pl.Polygon(poly.map((p) => V(p[0], p[1]))), density: s.density, userData: { mat: s.mat } });
      this.world.createJoint(new pl.RevoluteJoint({ enableLimit: true, lowerAngle: -0.9, upperAngle: 0.9 }, anchor, b, V(s.x, s.y)));
      this.dynamic.push(b);
      this.swings.push(b);
    }
  }

  buildLoose(level) {
    this.loose = [];
    for (const f of level.fruit || []) {
      const b = this.world.createBody({ type: 'dynamic', position: V(f.x, f.y), angularDamping: 2.5, linearDamping: 0.1 });
      b.createFixture({ shape: new pl.Circle(f.r), density: 1.6, restitution: 0.15, userData: { mat: 'fruit' } });
      b.home = f;
      this.dynamic.push(b);
      this.loose.push(b);
    }
  }

  setFriction(c) {
    const a = c.getFixtureA().getUserData() || {}, b = c.getFixtureB().getUserData() || {};
    const p = a.player || b.player;
    if (!p) return;
    const mat = (a.player ? b : a).mat || 'rock';
    c.setFriction((SURFACE[mat] || SURFACE.rock)[p === 'hammer' ? 0 : 1]);
  }

  onHit(c, imp) {
    const a = c.getFixtureA().getUserData() || {}, b = c.getFixtureB().getUserData() || {};
    const p = a.player || b.player;
    if (!p) return;
    const wm = c.getWorldManifold(null);
    if (!wm) return;
    let n = 0;
    for (const v of imp.normalImpulses) n += v || 0;
    if (p === 'jar') {
      this.touching = 1;
      const sign = a.player ? -1 : 1;
      if (wm.normal.y * sign > 0.5) this.normal = { x: wm.normal.x * sign, y: wm.normal.y * sign };
    }
    this.hits.push({ who: p, mat: (a.player ? b : a).mat || 'rock', impulse: n, x: wm.points[0].x, y: wm.points[0].y });
  }

  // Move the hand by a small amount, in world metres. It lives inside the hammer's reach.
  moveHand(dx, dy) {
    this.setHand(this.target.x + dx, this.target.y + dy);
  }

  setHand(x, y) {
    const r = Math.hypot(x, y), m = TUNE.maxReach;
    const k = r > m ? m / r : 1;
    this.target.x = x * k;
    this.target.y = y * k;
  }

  step() {
    const T = TUNE, { jar, hammer } = this;
    this.hits.length = 0;
    this.touching = 0;
    this.normal = null;
    this.water = null;

    const g = -gravityAt(jar.getPosition().y, this.level);
    for (const b of this.dynamic) {
      if (b === hammer) continue; // the hands carry its weight
      if (b.getMass() > 0) b.applyForceToCenter(V(0, g * b.getMass()), b === jar);
    }

    const jp = jar.getPosition(), hp = hammer.getPosition();
    const px = jp.x + T.pivot.x, py = jp.y + T.pivot.y;
    let ex = hp.x - px, ey = hp.y - py;
    const r = Math.max(Math.hypot(ex, ey), 1e-4);
    ex /= r; ey /= r;
    const hv = hammer.getLinearVelocity(), jv = jar.getLinearVelocity();
    const vx = hv.x - jv.x, vy = hv.y - jv.y;
    const vr = vx * ex + vy * ey, vt = -vx * ey + vy * ex;

    const tr = clamp(Math.hypot(this.target.x, this.target.y), T.minReach, T.maxReach);
    // very near the chest a direction means nothing: ease the turning out instead of spinning
    const aim = clamp(Math.hypot(this.target.x, this.target.y) / 0.25, 0, 1);
    let ang = Math.atan2(this.target.y, this.target.x) - Math.atan2(ey, ex);
    ang = Math.atan2(Math.sin(ang), Math.cos(ang)) * aim;

    const wantT = clamp(ang * T.turnGain, -T.maxTurn, T.maxTurn) * r;
    const wantR = clamp((tr - r) * T.slideGain, -T.maxSlide, T.maxSlide);
    let fr = (wantR - vr) * T.drive, ft = (wantT - vt) * T.drive;
    const f = Math.hypot(fr, ft);
    if (f > T.maxForce) { fr *= T.maxForce / f; ft *= T.maxForce / f; }
    // the hands stop the handle from sliding out or through the chest, whatever pushes it
    if (r > T.maxReach + 0.03 && vr > 0) fr -= vr * 200;
    if (r < T.minReach - 0.1 && vr < 0) fr -= vr * 200;
    const fx = fr * ex - ft * ey, fy = fr * ey + ft * ex;
    hammer.applyForceToCenter(V(fx, fy), true);
    jar.applyForceToCenter(V(-fx, -fy), true);
    this.force = Math.hypot(fx, fy);

    this.swim(jar, 0.55, 105, 34);
    this.swim(hammer, 0.2, 0, 7);

    this.world.step(DT, 10, 6);
    this.time += DT;

    const v = jar.getLinearVelocity(), sp = v.length();
    if (sp > 26) jar.setLinearVelocity(V(v.x * 26 / sp, v.y * 26 / sp));
    if (this.normal) this.groundAngle = clamp(Math.atan2(-this.normal.x, this.normal.y), -0.6, 0.6);
    else this.groundAngle *= 0.985;
  }

  swim(b, half, lift, drag) {
    const p = b.getPosition(), v = b.getLinearVelocity();
    const under = p.x < WATER_X ? clamp((WATER_Y - (p.y - half)) / (half * 2), 0, 1) : 0;
    if (under > 0) b.applyForceToCenter(V(-v.x * drag * under, (lift - v.y * drag) * under), true);
    if (under > 0 && !(b.wet > 0) && v.length() > 0.8) this.water = { x: p.x, speed: v.length(), who: b === this.jar ? 'jar' : 'hammer' };
    b.wet = under;
  }

  place(x, y) {
    const P = TUNE.pivot, t = this.target;
    const r = clamp(Math.hypot(t.x, t.y), TUNE.minReach, TUNE.maxReach), a = Math.atan2(t.y, t.x);
    this.jar.setTransform(V(x, y), 0);
    this.jar.setLinearVelocity(V(0, 0));
    this.hammer.setTransform(V(x + P.x + Math.cos(a) * r, y + P.y + Math.sin(a) * r), a);
    this.hammer.setLinearVelocity(V(0, 0));
    this.hammer.setAngularVelocity(0);
  }

  snapshot() {
    return {
      t: [this.target.x, this.target.y],
      b: this.dynamic.map((b) => {
        const p = b.getPosition(), v = b.getLinearVelocity();
        return [p.x, p.y, b.getAngle(), v.x, v.y, b.getAngularVelocity()];
      }),
    };
  }

  restore(s) {
    if (!s || !Array.isArray(s.b) || s.b.length !== this.dynamic.length || !s.b.flat().every(Number.isFinite) || !s.t.every(Number.isFinite)) return false;
    [this.target.x, this.target.y] = s.t;
    s.b.forEach((d, i) => {
      const b = this.dynamic[i];
      b.setTransform(V(d[0], d[1]), d[2]);
      b.setLinearVelocity(V(d[3], d[4]));
      b.setAngularVelocity(d[5]);
      b.setAwake(true);
    });
    return true;
  }
}
