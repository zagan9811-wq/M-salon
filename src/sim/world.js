// The whole game simulation. No DOM, no graphics: the same file runs in the browser and in Node.
import * as pl from 'planck';

export const DT = 1 / 120;

export const TUNE = {
  gravity: 28, // heavy on purpose: the man drops like a man in a pot, not like a balloon
  jarMass: 10,
  hammerMass: 0.8,
  pivot: { x: 0, y: 0.86 }, // where the hands hold the handle, from the jar's centre
  minReach: 0.5,
  maxReach: 2.55,
  follow: 34, // 1/s, how hard the hammer closes the gap to the hand
  maxTurn: 26, // rad/s
  maxTip: 30, // m/s, the fastest the hammer's head can swing
  maxPush: 10.5, // m/s, the fastest the arms can throw the body
  maxForce: 760, // N, about 2.7x the man's weight
  leash: 0.75, // the hand may run this far past a blocked hammer before it is eased back
};

// [hammer friction while it is planted, hammer friction while it slides, jar friction]
export const SURFACE = {
  rock: [3, 1.7, 0.42],
  palm: [3, 1.7, 0.42],
  wood: [2.6, 1.4, 0.36],
  cloth: [3, 1.7, 0.6],
  metal: [2, 1, 0.28],
  slide: [0.12, 0.1, 0.01],
  ice: [0.24, 0.18, 0.03],
  asteroid: [3, 1.8, 0.5],
  fruit: [0.6, 0.5, 0.3],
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
    hammer.setMassData({ mass: T.hammerMass, center: V(0, 0), I: 0.05 });

    this.joint = this.world.createJoint(new pl.WheelJoint({ frequencyHz: 0, dampingRatio: 0, enableMotor: false, collideConnected: false },
      hammer, jar, V(px, py), V(Math.cos(hammer.getAngle()), Math.sin(hammer.getAngle()))));
    // planck leaves these two undefined while the spring is off, and they turn everything into NaN
    this.joint.m_sAx = 0;
    this.joint.m_sBx = 0;
    // the arms: a motor solved together with the contacts, so it is stiff without being springy
    this.arms = this.world.createJoint(new pl.MotorJoint({ maxForce: T.maxForce, maxTorque: 0, correctionFactor: 1 }, jar, hammer));
    // and arms do not stretch
    this.world.createJoint(new pl.RopeJoint({ maxLength: T.maxReach + 0.05, localAnchorA: V(T.pivot.x, T.pivot.y), localAnchorB: V(0, 0), collideConnected: true }, jar, hammer));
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
    const f = SURFACE[mat] || SURFACE.rock;
    c.setFriction(p === 'jar' ? f[2] : this.planted ? f[0] : f[1]);
  }

  onHit(c, imp) {
    const a = c.getFixtureA().getUserData() || {}, b = c.getFixtureB().getUserData() || {};
    const p = a.player || b.player;
    if (!p) return;
    const wm = c.getWorldManifold(null);
    if (!wm) return;
    let n = 0;
    for (const v of imp.normalImpulses) n += v || 0;
    if (p === 'hammer' && n > 0) this.hammerHit = true;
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

  // How fast the hammer's head should be moving relative to the body to reach the hand, going round the chest.
  steer() {
    const T = TUNE, jp = this.jar.getPosition(), hp = this.hammer.getPosition(), t = this.target, last = this.lastTarget || t;
    let ex = hp.x - jp.x - T.pivot.x, ey = hp.y - jp.y - T.pivot.y;
    const r = Math.max(Math.hypot(ex, ey), 1e-4);
    ex /= r; ey /= r;
    const reach = Math.hypot(t.x, t.y), aim = clamp(reach / 0.3, 0, 1); // on the chest itself a direction means nothing
    let turn = Math.atan2(t.y, t.x) - Math.atan2(ey, ex);
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    // straight across: go over the head rather than down through the ground
    if (Math.abs(turn) > 2.6 && Math.sign(turn) !== (ex >= 0 ? 1 : -1)) turn -= Math.sign(turn) * Math.PI * 2;
    // the hand's own speed is passed on directly, so a moving hammer does not trail behind it
    const hx = (t.x - last.x) / DT, hy = (t.y - last.y) / DT, near = Math.abs(turn) < 0.6 ? 1 : 0;
    const vt = clamp(turn * aim * T.follow + (near * aim * (-hx * ey + hy * ex)) / Math.max(reach, 0.5), -T.maxTurn, T.maxTurn) * r;
    const vr = clamp((clamp(reach, T.minReach, T.maxReach) - r) * T.follow + near * (reach > T.minReach ? hx * ex + hy * ey : 0), -T.maxTip, T.maxTip);
    this.lastTarget = { x: t.x, y: t.y };
    this.quick = Math.max(Math.hypot(hx, hy), (this.quick || 0) * Math.exp(-DT / 0.19));
    return { x: vr * ex - vt * ey, y: vr * ey + vt * ex, gap: Math.hypot(t.x - ex * r, t.y - ey * r), tx: ex * r, ty: ey * r };
  }

  step() {
    const T = TUNE, { jar, hammer } = this;
    const v = this.steer();
    // Pushing against something moves the body, and arms are only so quick.
    // Moved with care, he is lifted only as fast as he can stop again. A flick carries through and throws him.
    const quick = this.quick || 0, throwing = quick * clamp((quick - 4.5) / 4, 0, 1);
    const sp = Math.hypot(v.x, v.y);
    const most = this.hammerTouch > 0 ? Math.min(T.maxPush, Math.max(Math.sqrt(1.7 * T.gravity * v.gap), throwing)) : T.maxTip;
    if (sp > most) { v.x *= most / sp; v.y *= most / sp; }
    const jp = jar.getPosition(), hp = hammer.getPosition();
    this.arms.setLinearOffset(V(hp.x - jp.x + v.x * DT, hp.y - jp.y + v.y * DT));
    // a hand far inside a rock creeps back to the hammer, so turning round answers at once
    if (this.hammerTouch > 0 && v.gap > T.leash) {
      const k = ((v.gap - T.leash) / v.gap) * (1 - Math.exp(-DT * 7));
      this.target.x += (v.tx - this.target.x) * k; this.target.y += (v.ty - this.target.y) * k;
      this.lastTarget = { x: this.target.x, y: this.target.y };
    }

    const hv0 = hammer.getLinearVelocity().clone();
    this.planted = this.hammerTouch > 0 && hv0.length() < 2.2;
    this.hits.length = 0;
    this.touching = 0;
    this.normal = null;
    this.water = null;
    this.hammerHit = false;

    const g = -gravityAt(jp.y, this.level);
    for (const b of this.dynamic) {
      if (b === hammer) continue; // the hands carry its weight
      b.applyForceToCenter(V(0, g * b.getMass()), b === jar);
    }
    this.swim(jar, 0.55, 0.95, 60);
    this.swim(hammer, 0.2, 0, 4);

    this.world.step(DT, 24, 8);
    this.time += DT;
    this.hammerTouch = this.hammerHit ? 0.05 : Math.max(0, (this.hammerTouch || 0) - DT);
    this.force = this.arms.getReactionForce(1 / DT).length();

    // Swinging the hammer through empty air must not shove the man about: his back takes that, not his pot.
    const v1 = jar.getLinearVelocity();
    if (!this.hammerHit && !(this.hammerTouch > 0)) {
      const hv = hammer.getLinearVelocity(), k = T.hammerMass / T.jarMass;
      jar.setLinearVelocity(V(v1.x + (hv.x - hv0.x) * k, v1.y + (hv.y - hv0.y) * k));
    }
    const v2 = jar.getLinearVelocity(), fast = v2.length();
    if (fast > 34) jar.setLinearVelocity(V((v2.x * 34) / fast, (v2.y * 34) / fast));
    if (this.normal) this.groundAngle = clamp(Math.atan2(-this.normal.x, this.normal.y), -0.6, 0.6);
    else this.groundAngle *= 0.985;
  }

  swim(b, half, lift, drag) {
    const p = b.getPosition(), v = b.getLinearVelocity();
    const under = p.x < WATER_X ? clamp((WATER_Y - (p.y - half)) / (half * 2), 0, 1) : 0;
    if (under > 0) b.applyForceToCenter(V(-v.x * drag * under, (lift * TUNE.gravity * b.getMass() - v.y * drag) * under), true);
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
    this.lastTarget = null;
    this.quick = 0;
    this.hammerTouch = 0;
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
    this.lastTarget = null;
    this.quick = 0;
    this.hammerTouch = 0;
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
