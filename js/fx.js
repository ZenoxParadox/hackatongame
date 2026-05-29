// fx.js — particles, screen shake, screen flash. Pure eye-candy / game feel.
var FX = (function () {
  var particles = [];
  var shakeMag = 0, shakeX = 0, shakeY = 0;
  var flash = 0;
  var last = 0, seed = 12345;

  // deterministic-ish PRNG (Math.random is fine in browser; avoids surprises)
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

  function burst(x, y, color, count, speed) {
    count = count || 12; speed = speed || 180;
    for (var i = 0; i < count; i++) {
      var a = rnd() * Math.PI * 2;
      var s = speed * (0.3 + rnd() * 0.7);
      particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.5 + rnd() * 0.5, max: 1, color: color, size: 2 + rnd() * 3
      });
    }
  }
  function spark(x, y, color) { burst(x, y, color, 7, 120); }

  function shake(mag) { shakeMag = Math.max(shakeMag, mag); }
  function doFlash(amt) { flash = Math.max(flash, amt); }

  function step(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    // particles
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92; p.vy += 60 * dt; // light gravity
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    // shake
    if (shakeMag > 0.1) {
      shakeX = (rnd() * 2 - 1) * shakeMag;
      shakeY = (rnd() * 2 - 1) * shakeMag;
      shakeMag *= 0.86;
    } else { shakeMag = shakeX = shakeY = 0; }
    // flash
    if (flash > 0.001) flash *= 0.88; else flash = 0;
  }

  function offset() { return { x: shakeX, y: shakeY }; }

  function draw(ctx) {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = Math.max(0, p.life / p.max);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowBlur = 8; ctx.shadowColor = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
  }

  function drawFlash(ctx, W, H) {
    if (flash <= 0.001) return;
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, flash);
    ctx.fillStyle = '#bfffdf';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  function clear() { particles.length = 0; shakeMag = shakeX = shakeY = flash = 0; }

  return { burst: burst, spark: spark, shake: shake, flash: doFlash,
           step: step, offset: offset, draw: draw, drawFlash: drawFlash, clear: clear };
})();
