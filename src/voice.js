// What the voice says. Written for this game.
export const ZONES = { lake: 'The lake', boulders: 'The boulders', chimney: 'The chimney', house: 'Somebody\u2019s house', fruit: 'The apple wall', yard: 'The yard', ice: 'The ice', mast: 'The mast', space: 'Too high' };
const L = {
  start: ['This is you. That\u2019s a pot. That\u2019s a hammer.', 'There\u2019s {drink} at the top. Nobody is going to bring it down.'],
  back: ['You\u2019re back. The mountain didn\u2019t go anywhere.', 'Exactly where you left yourself.', 'Good rest? Right then.'],
  lake: ['It\u2019s cold, it\u2019s wet, and it\u2019s the wrong way.', 'Swimming, in a pot. Interesting.'],
  boulders: ['Good. The tree was just saying hello.'],
  chimney: ['The walls are close together here. For once, something is on your side.'],
  house: ['Somebody moved house and tried to do it in one trip.', 'The light\u2019s still on. Don\u2019t ask who\u2019s paying.'],
  fruit: ['From here on, mistakes are measured in metres.'],
  yard: ['Have a breather. The bucket\u2019s in no hurry.'],
  ice: ['The ice doesn\u2019t hate you. It hasn\u2019t noticed you.'],
  mast: ['Don\u2019t look down. You looked, didn\u2019t you.'],
  space: ['Up here even falling takes its time.'],
  small: [
    'It happens.', 'We\u2019ll call that one practice.', 'The ground\u2019s still there, then.', 'The hammer says it wasn\u2019t its fault.', 'It was an idea, to be fair.',
    'Slowly. The mountain is older than you are.', 'Same place, but you know it better now.', 'We all saw. We won\u2019t mention it.',
  ],
  mid: [
    'Two seconds down. Fifteen minutes up. Next time it\u2019ll be five.', 'Some people pay good money to go down that fast.',
    'You haven\u2019t lost anything you know how to do. Only the height.', 'If you\u2019d like to be cross, now\u2019s the time. Then we\u2019ll carry on.',
    'My grandfather said a man who falls down the stairs knows how many there are.', 'There was nothing wrong with your hand. It was just early.',
    'You\u2019ve been here before. Say hello to it.', 'Still. Better from there than from higher up.',
  ],
  big: [
    'We\u2019ve all gone quiet here. There isn\u2019t much to say.', 'That\u2019ll be a good story. Not today.', 'You could switch it off and go to bed. The mountain will keep. So will the {drink}.',
    'All of it, gone in a moment. Except your hands. Your hands kept it.', 'Once you\u2019ve been up there, the way is yours, even from down here.',
    'I won\u2019t say it\u2019s nothing. It\u2019s not nothing. It can be done again, that\u2019s all.', 'I knew a man who fell from there three times. The fourth time, he fell too. Not the fifth.',
  ],
  slide: ['The sign was quite clear, I thought.', 'It did say to the start. It even said really.'],
  long: ['You\u2019ve been here a while. Try pushing instead of pulling.', 'Let the hammer settle first. Then pull.', 'Sometimes the way up is one step down.', 'Slow your hand. The hammer listens better.'],
};
export class Voice {
  constructor(el) { this.el = el; this.used = {}; this.drink = 'tea'; this.queue = []; this.until = 0; this.gap = 0; }
  pick(k) {
    const all = L[k]; if (!all) return null;
    let u = this.used[k] || [];
    if (u.length >= all.length) u = [];
    const left = all.map((_, i) => i).filter((i) => !u.includes(i)), i = left[Math.floor(Math.random() * left.length)];
    this.used[k] = [...u, i];
    return all[i];
  }
  say(k, { all = false, now = false } = {}) {
    const lines = all ? L[k] : [this.pick(k)];
    if (now) { this.queue = []; this.until = 0; }
    if (this.queue.length < 3) this.queue.push(...lines.filter(Boolean));
  }
  update(t) {
    if (this.until && t > this.until) { this.el.classList.remove('on'); this.until = 0; this.gap = t + 0.7; }
    if (!this.until && this.queue.length && t > this.gap) {
      const s = this.queue.shift();
      this.el.textContent = s.replace('{drink}', this.drink); this.el.classList.add('on');
      this.until = t + 2.6 + s.length * 0.055;
    }
  }
}
