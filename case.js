"use strict";
// Both entry points compose locally. Only the visitor's mail app sends mail.
(() => {
  const dialog = document.querySelector("#note");
  const trigger = document.querySelector(".compose");
  if (!dialog?.showModal || !trigger) return;
  const form = dialog.querySelector("form");
  const status = dialog.querySelector("output");
  const fallback = dialog.querySelector(".manual-copy");
  const address = dialog.querySelector("a").href;
  trigger.hidden = false;
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    const from = trigger.getBoundingClientRect();
    dialog.showModal();
    if (typeof dialog.animate !== "function" || calm.checked) return;
    const box = dialog.getBoundingClientRect();
    const x = from.left + from.width / 2 - box.left - box.width / 2;
    const y = from.top + from.height / 2 - box.top - box.height / 2;
    const seed = `translate(${x}px,${y}px) scale(0.26)`;
    const lift = dialog.animate(
      [
        { transform: seed, opacity: 0 },
        { transform: "translateY(28px) scale(.9)", opacity: 1, offset: 0.68 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 610, easing: "cubic-bezier(.25,.54,.25,1)" },
    );
    dialog.addEventListener("close", () => lift.cancel(), { once: true });
    dialog.dispatchEvent(new Event("noteopen"));
  });
  dialog.querySelector(".dismiss").onclick = () => dialog.close();
  function draft() {
    const { topic, project, message } = form.elements;
    const reference = project.value.trim();
    return {
      subject: topic.value + (reference ? " — " + reference : ""),
      body: message.value.trim(),
    };
  }
  form.oninput = () => {
    status.textContent = "";
    fallback.hidden = true;
    form.elements.message.setCustomValidity("");
  };
  function valid() {
    form.elements.message.setCustomValidity(
      draft().body ? "" : "Write a message first.",
    );
    return form.reportValidity();
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!valid()) return;
    const { subject, body } = draft();
    location.href =
      address +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(body.replaceAll("\n", "\r\n"));
  };
  dialog.querySelector(".copy-note").onclick = async () => {
    if (!valid()) return;
    const { subject, body } = draft();
    const text = subject + "\n\n" + body;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "Note copied.";
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      fallback.select();
      status.textContent = "Copy the selected text below.";
    }
  };
})();

// Smooth the first few pixels of contact with either viewport edge.
function contact(gap, band) {
  return gap >= band ? gap : Math.max(0, gap + band) ** 2 / (4 * band);
}

// Keep one real, focusable button during the handoff. The second face only
// exists for the fraction of a row where both edges are visible.
function turnHeading(it, upper, lower, transfer) {
  const reverse = transfer >= 0.5;
  const heading = reverse ? lower : upper;
  const turn = reverse ? transfer : 1 - transfer;
  const style = it.el.style;
  style.setProperty("--heading", heading + "px");
  style.setProperty("--turn", turn);
  if (turn < 1) {
    if (!it.face) {
      it.face = it.title.cloneNode(true);
      it.face.classList.add("edge-face");
      it.face.inert = true;
      it.face.setAttribute("aria-hidden", "true");
      it.face
        .querySelectorAll("[id]")
        .forEach((el) => el.removeAttribute("id"));
      it.face.querySelector("button").setAttribute("aria-expanded", "true");
    }
    if (!it.face.isConnected) it.el.append(it.face);
    it.face.style.transform = `translateY(${reverse ? upper : lower}px) scaleY(${1 - turn})`;
  } else it.face?.remove();
  it.el.toggleAttribute("data-reverse", reverse);
  Object.assign(it, { reverse, heading, transfer });
}

// Article sections and the calendar have natural, variable heights. Preserve
// the document's scroll range while progressively revealing the glass.
function foldGlass(it, top, dock, edge, entry, auto, reversing) {
  const { height, row, button, copy } = it;
  const band = Math.min(12, row * 0.18);
  const lift = auto ? Math.min(height, contact(dock - top, band)) : 0;
  // A long chapter keeps scrolling normally until its top is in view.
  const start = Math.max(dock, edge - height - row);
  if (!auto || !entry || top + row >= edge) it.caught = false;
  // Browser scroll targets are quantized even when the title is subpixel.
  else if (entry === 1 && top <= start + 1) it.caught = true;
  if (!it.caught || top <= start) it.returning = false;
  else if (reversing) it.returning = true;
  const distance = it.returning ? contact(top - start, band) : lift;
  const transfer = it.returning ? ease(distance / row) : 0;
  const room = Math.max(0, edge - top - row);
  const excess = Math.max(0, height - (edge - dock));
  const reveal = entry * (height - excess) + excess * entry ** 5;
  const shown = it.returning ? Math.min(height, room) : reveal;
  const exit = auto
    ? ease(1 - (height - lift) / Math.min(110, height || 1))
    : 0;
  const p = entry * (1 - exit);
  const expanded = entry > 0 && exit < 1;
  const lower = shown;
  if (
    it.heading !== (transfer >= 0.5 ? lower : lift) ||
    it.transfer !== transfer
  ) {
    turnHeading(it, lift, lower, transfer);
    copy.style.translate = transfer ? "0 " + -row * transfer + "px" : "";
  }
  if (it.expanded !== expanded) {
    it.expanded = expanded;
    button.setAttribute("aria-expanded", String(expanded));
    copy.inert = !expanded;
  }
  if (it.pose !== p) {
    it.pose = p;
    it.el.style.setProperty("--p", p);
    it.el.style.setProperty("--shift", it.slide * p + "px");
  }
  const cut = Math.max(0, height - shown);
  if (it.cut !== cut || it.lift !== lift) {
    copy.style.clipPath =
      cut || lift ? `inset(${lift}px 0 ${cut}px 0 round 12px)` : "";
    it.cut = cut;
  }
  it.p = p;
  it.y = top + lift - 7;
  it.lift = lift;
  it.distance = distance;
  it.wrapY = top + row + shown + 4;
  // During a reverse fold, release the branch with the last visible
  // glass, even when the original entry animation was much shorter.
  const depth = shown - lift;
  const rim = it.returning ? ease(depth / Math.min(110, height || 1)) : p;
  it.wrap = auto ? ease((rim - 0.62) / 0.38) * ease(depth / 64) : 0;
  it.pressure = (it.returning ? -1 : 1) * ease(distance / 56) * rim;
  it.activity = auto ? Math.sin(Math.PI * p) : 0;
  it.hook = it.left + it.width * (0.22 + p * 0.29);
  it.grip = 0;
  return cut;
}

// Draw tapered capsules into a height field, then light their joined surface.
// The field is viewport sized. Each capsule touches only its own bounding box.
const vertex = `#version 300 es
layout(location=0) in vec4 ends;
layout(location=1) in vec4 radii;
uniform vec2 size;
out vec2 p;
flat out vec4 line;
flat out vec4 profile;
void main() {
  vec2 v=ends.zw-ends.xy;
  float len=max(.001,length(v));
  vec2 dir=len>.001?v/len:vec2(1,0);
  vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1);
  float reach=max(radii.x,radii.y)*(radii.w<0.?2.65:1.)+2.;
  p=mix(vec2(-reach),vec2(len+reach,reach),corner);
  vec2 xy=ends.xy+dir*p.x+vec2(-dir.y,dir.x)*p.y;
  line=vec4(len,0.,0.,0.);
  profile=radii;
  gl_Position=vec4((2.*xy/size-1.)*vec2(1,-1),0.,1.);
}`;
const field = `#version 300 es
precision highp float;
in vec2 p;
flat in vec4 line;
flat in vec4 profile;
out vec4 color;
void main(){
 float t=clamp(p.x/line.x,0.,1.);
 float r=mix(profile.x,profile.y,t);
 float d=length(vec2(p.x-line.x*t,p.y));
 float cover=smoothstep(-.7,.7,r-d);
 float z=sqrt(max(0.,r*r-d*d));
 // Raised filaments can cross a broad petal. Negative lift also
 // reserves the spare alpha channel for a small halo around free beads.
 z+=abs(profile.w)*smoothstep(0.,max(.1,.72*r),z);
 float halo=profile.w<0.?1.-smoothstep(.66,2.65,d/max(r,.1)):0.;
 color=vec4(sqrt(z/100.),profile.z*cover,cover,halo);
}`;
const screen = `#version 300 es
out vec2 uv;
void main(){
 uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const light = `#version 300 es
precision highp float;
uniform sampler2D surface;
uniform vec2 pixel;
uniform float scale;
uniform float clockTime;
uniform float pageY;
in vec2 uv;
out vec4 color;
float heightAt(vec2 offset){
 float v=texture(surface,uv+offset*pixel).r;
 return v*v*100.;
}
float stripe(float delta,float spread){
 float k=delta/spread;
 return 1./(1.+k*k*k*k);
}
void main(){
 vec4 f=texture(surface,uv);
 vec4 glow=vec4(.0,.265,.34,.36)*f.a;
 if(f.b<.01){color=glow;return;}
 float a=1.+min(2.4,f.r*5.)*scale;
 vec2 x=vec2(a,0),y=x.yx;
 vec2 grad=vec2(heightAt(-x)-heightAt(x),heightAt(-y)-heightAt(y))*scale/(2.*a);
 // Small travelling surface slopes disturb the reflections inside the liquid.
 vec2 q=vec2(gl_FragCoord.x,-gl_FragCoord.y)/scale+vec2(0.,pageY);
 float wave=sin(q.y*.062+clockTime*1.7+sin(q.x*.071-clockTime));
 vec2 flow=vec2(sin(q.x*.13+wave*1.9+clockTime*.81),
                 cos(q.y*.11-wave+sin(q.x*.085-clockTime*.95)));
 grad+=smoothstep(.12,.42,f.r)*(.13*flow+vec2(.03,.05)*wave);
 // A staggered triangular lattice changes height in travelling groups.
 // Conical slopes catch the same strip lights as the silhouette peaks.
 if(f.r>.135){
   vec2 pitch=vec2(19.,32.91);
   vec2 p=q+flow*1.72;
   vec2 first=mod(p,pitch)-pitch*.5;
   vec2 second=mod(p+pitch*.5,pitch)-pitch*.5;
   vec2 offset=dot(first,first)<dot(second,second)?first:second;
   vec2 origin=p-offset;
   float radius=length(offset);
   float growth=smoothstep(-.6,1.,sin(dot(origin,vec2(.083,.054))-clockTime*1.67+wave*.46));
   grad+=vec2(offset.x,-offset.y)/(radius+.43)*(.15+growth*.95)
        *(1.-smoothstep(2.,9.,radius))*smoothstep(.135,.36,f.r);
 }
 vec3 n=normalize(vec3(grad,1.));
 vec3 r=reflect(vec3(0.,0.,-1.),n);
 float u=r.x*.78+r.y*.625;
 float v=r.y*.78-r.x*.625;
 float shine=stripe(v-.52+.18*u*u,.125)*smoothstep(-.65,.5,-u+.28*r.z)
           +stripe(v-.78,.035)*smoothstep(-.2,.5,r.z)
           +stripe(u+.83,.046)*smoothstep(-.4,.2,v)
           +stripe(r.z+.62,.11)*(.5+.35*u)
           +stripe(u-.86,.09)*.45*smoothstep(.2,.84,-v);
 float base=.038+.1*smoothstep(.1,1.,v)+.105*stripe(u+.36,.43)+.16*pow(1.-n.z,2.);
 // Deep turquoise shadows, saturated body and cool, tinted strip lights.
 float rim=stripe(u-.56-.12*wave,.22)*.46+stripe(v+.56,.16)*.63;
 vec3 depth=vec3(0.,.226,.326);
 vec3 body=vec3(.0,.785,.89);
 vec3 reflection=vec3(.70,.962,1.);
 vec3 mid=mix(depth,body,smoothstep(.025,.48,base+.42*rim));
 vec3 metal=mix(mid,reflection,smoothstep(0.,1.,shine+.14*rim));
 vec3 accent=mix(vec3(.0,.39,.50),vec3(.22,.9,.99),.52+.46*v);
 accent=mix(accent,reflection,clamp(shine,0.,1.));
 vec3 finalColor=mix(metal,accent,f.g);
 finalColor=mix(finalColor,reflection,f.a*f.g*.32);
 color=vec4(finalColor*f.b,f.b)+glow*(1.-f.b);
}`;

function renderer(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  function program(v, f) {
    const p = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(p));
    return p;
  }
  const draw = program(vertex, field),
    shade = program(screen, light);
  const size = gl.getUniformLocation(draw, "size"),
    pixel = gl.getUniformLocation(shade, "pixel"),
    scale = gl.getUniformLocation(shade, "scale"),
    clockTime = gl.getUniformLocation(shade, "clockTime"),
    pageY = gl.getUniformLocation(shade, "pageY");
  const vao = gl.createVertexArray(),
    buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  for (let i = 0; i < 2; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, 16 * i);
    gl.vertexAttribDivisor(i, 1);
  }
  const fp = !!gl.getExtension("EXT_color_buffer_float");
  const tex = gl.createTexture(),
    fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
  for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    tex,
    0,
  );
  let w = 0,
    h = 0;
  return (segments, width, height, density, time) => {
    const W = Math.round(width * density),
      H = Math.round(height * density);
    if (w !== W || h !== H) {
      canvas.width = w = W;
      canvas.height = h = H;
      gl.viewport(0, 0, w, h);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        fp ? gl.RGBA16F : gl.RGBA8,
        w,
        h,
        0,
        gl.RGBA,
        fp ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,
        null,
      );
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.useProgram(draw);
    gl.uniform2f(size, width, height);
    gl.bindVertexArray(vao);
    gl.bufferData(gl.ARRAY_BUFFER, segments, gl.STREAM_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, segments.length / 8);
    gl.bindVertexArray(null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.useProgram(shade);
    gl.uniform2f(pixel, 1 / w, 1 / h);
    gl.uniform1f(scale, density);
    gl.uniform1f(clockTime, time);
    gl.uniform1f(pageY, scrollY);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
// Attach the liquid to the ink of the underscore, even when the browser
// substitutes a different italic font or scales text on a phone.
function thoughtOrigin(em) {
  const index = em.textContent.indexOf("_");
  const range = document.createRange();
  range.setStart(em.firstChild, index);
  range.setEnd(em.firstChild, index + 1);
  const box = range.getBoundingClientRect();
  const style = getComputedStyle(em);
  const ctx = document.createElement("canvas").getContext("2d");
  ctx.font = [
    style.fontStyle,
    style.fontWeight,
    style.fontSize,
    style.fontFamily,
  ].join(" ");
  const glyph = ctx.measureText("_");
  const baseline = box.bottom - glyph.fontBoundingBoxDescent;
  return {
    x: box.left + box.width / 2,
    y: Number.isFinite(baseline)
      ? baseline + glyph.actualBoundingBoxDescent - 1
      : box.bottom - box.height * 0.1,
  };
}

function segmentChain(seg) {
  return function chain(n, at, accent = 0) {
    let [x, y, r] = at(0);
    for (let i = 1; i <= n; i++) {
      const [u, v, s] = at(i / n);
      seg(x, y, u, v, r, s, accent);
      x = u;
      y = v;
      r = s;
    }
  };
}
// Two tapered lobes sweeping to a common point form a folded leaf.
function foldedLeaf(chain, time, x, y, angle, length, seed) {
  const { sin, cos, PI } = Math;
  const a = angle + 0.055 * sin(time * 0.94 + seed);
  const dx = cos(a),
    dy = sin(a);
  for (const edge of [-1, 1]) {
    chain(11, (t) => {
      const bulge = sin(PI * t);
      const arc = length * (bulge * (edge * 0.099 + 0.105) + 0.09 * t * t);
      return [
        x + dx * length * t - dy * arc,
        y + dy * length * t + dx * arc,
        0.55 + length * (0.104 * bulge + 0.036 * (1 - t)),
      ];
    });
  }
}

// Pull existing material in the plane of the screen. This pass operates on
// the actual stem, branch, leaf and bud segments, including their motion.
// The field and its first derivative vanish at the edge of the disk.
function attractSurface(lines, field, strength, anchor) {
  const { x, y, touch } = field;
  const reach = touch ? 108 + 30 * ease(strength) : 135;
  let distance = reach,
    nearest = null,
    material = 0;
  const falloff = (d) => ease(1 - d / reach);
  for (let i = 0; i < lines.length; i += 8) {
    // Skip the dot products and square roots for segments outside the field.
    const margin = reach + Math.max(lines[i + 4], lines[i + 5]);
    if (
      (x + margin < lines[i] && x + margin < lines[i + 2]) ||
      (x - margin > lines[i] && x - margin > lines[i + 2]) ||
      (y + margin < lines[i + 1] && y + margin < lines[i + 3]) ||
      (y - margin > lines[i + 1] && y - margin > lines[i + 3])
    )
      continue;
    const dx = lines[i + 2] - lines[i],
      dy = lines[i + 3] - lines[i + 1];
    const x0 = x - lines[i],
      y0 = y - lines[i + 1];
    const t = clamp((x0 * dx + y0 * dy) / (dx * dx + dy * dy || 1));
    const gap = Math.max(
      0,
      Math.hypot(x0 - t * dx, y0 - t * dy) -
        lines[i + 4] * (1 - t) -
        lines[i + 5] * t,
    );
    if (gap >= reach) continue;
    // Integrate nearby stroke area, not segment count. A long tapered
    // strand should contribute the same amount after resampling it.
    if (strength > 0 && gap < 52) {
      const r = lines[i + 4] * (1 - t) + lines[i + 5] * t;
      const length = Math.hypot(dx, dy);
      const nearby = Math.min(t * length, 44) + Math.min((1 - t) * length, 44);
      const area = length < 0.1 ? Math.PI * r * r : 2 * r * nearby;
      material += area * ease(1 - gap / 52);
    }
    for (let j = 0; j <= 2; j += 2) {
      const a = x - lines[i + j],
        b = y - lines[i + j + 1];
      let weight = falloff(Math.hypot(a, b));
      // Keep the source attached to the type while the nearby stem stretches.
      if (anchor)
        weight *= ease(
          Math.hypot(lines[i + j] - anchor.x, lines[i + j + 1] - anchor.y) / 48,
        );
      const k = (touch ? 0.97 : 0.65) * strength * weight;
      lines[i + j] += a * k;
      lines[i + j + 1] += b * k;
    }
    if (gap < distance) {
      distance = gap;
      nearest = {
        x: lines[i] * (1 - t) + lines[i + 2] * t,
        y: lines[i + 1] * (1 - t) + lines[i + 3] * t,
        amount: strength * falloff(gap),
      };
    }
  }
  if (nearest) nearest.density = Math.sqrt(material / (material + 1650));
  return nearest;
}

// Two streams split under the glass and climb its rounded edges. Distances
// are measured along the rim so tall and wide forms have the same rhythm.
function noteVines(box, growth, time, chain, bead, crown, leaf) {
  const { sin, cos, PI } = Math;
  const half = box.width / 2,
    cx = box.left + half;
  const radius = Math.min(24, half * 0.24);
  const flat = half - radius,
    turn = (PI * radius) / 2;
  const side = box.height - 2 * radius;
  const length = 2 * (flat + turn) + side;
  const thickness = Math.min(8, half / 28) * ease(growth * 6);
  for (const sign of [-1, 1]) {
    const advance = growth + sign * 0.033 * sin(PI * growth);
    const front = advance * length;
    // Trace half the outline from bottom center up to the top seam.
    function at(d) {
      let x, y, angle;
      if (d < flat) {
        x = d;
        y = box.bottom;
        angle = PI / 2;
      } else if (d < flat + turn) {
        angle = PI / 2 - (d - flat) / radius;
        x = flat + radius * cos(angle);
        y = box.bottom - radius + radius * sin(angle);
      } else if (d < flat + turn + side) {
        x = half;
        y = box.bottom - radius - (d - flat - turn);
        angle = 0;
      } else if (d < length - flat) {
        angle = (length - flat - d) / radius - PI / 2;
        x = flat + radius * cos(angle);
        y = box.top + radius + radius * sin(angle);
      } else {
        x = length - d;
        y = box.top;
        angle = -PI / 2;
      }
      const wave = sin(d / 29 + sign * time) + 0.48 * cos(d / 13 - time);
      const lift = thickness * (0.44 + 0.38 * wave);
      return [
        cx + sign * (x + lift * cos(angle)),
        y + lift * sin(angle),
        thickness * (0.85 + 0.16 * wave),
        sign > 0 ? angle : PI - angle,
      ];
    }
    chain(Math.ceil(front / 8) || 1, (t) => at(front * t));
    const [x, y, r, normal] = at(front);
    const surge = sin(PI * advance);
    bead(x, y, r * (1.2 + surge));
    if (surge > 0.04)
      crown(x, y, r, normal, 2.4, 9, thickness * 4 * surge, sign, surge);
    // Stagger the small leaves and crests behind the leading bead.
    for (let i = 0; i < 7; i++) {
      const d = length * (0.09 + 0.137 * i + sign * 0.021 * (i % 3));
      const size = thickness * ease((front - d) / 52);
      if (size < 0.3) break;
      const [u, v, , a] = at(d);
      bead(u, v, size * 1.35);
      crown(u, v, size, a, 2.7, 9, size * 2.1, i + sign);
      if (i % 2 === 0) leaf(u, v, a - sign * 1.04, size * 4.8, i);
    }
  }
}

function startFluid(canvas, { items, calm, getView, scenes, finale, stats }) {
  let render,
    last = 0,
    raf = 0,
    timer,
    activeUntil = 0,
    resetAt = 0,
    sampleCount = 0;
  let quality = 1,
    hold,
    pointer = null,
    magnet = null;
  const orbits =
    finale && typeof Element.prototype.animate === "function"
      ? floatingOrbs($("#vine-track"))
      : null;
  let birth = performance.now();
  // Any deliberate scroll skips the opening flourish. No input is delayed.
  addEventListener(
    "scroll",
    () => {
      birth = -2000;
    },
    { once: true, passive: true },
  );
  function init() {
    try {
      render = renderer(canvas);
    } catch (error) {
      console.warn(error);
      render = null;
    }
    document.body.classList.toggle("live", !!render);
    wake();
  }
  function wake() {
    activeUntil = performance.now() + 240;
    clearTimeout(timer);
    if (!raf && render && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const note = document.querySelector("#note");
  let noteStart, noteBox, retreat;
  // Copy feedback and the manual copy field can change the settled form size.
  if (note && typeof ResizeObserver === "function")
    new ResizeObserver(() => {
      if (note.open) wake();
    }).observe(note);
  note?.addEventListener("noteopen", () => {
    cancel();
    noteStart = performance.now();
    retreat = noteBox = null;
    wake();
  });
  note?.addEventListener("close", () => {
    if (note.open) return;
    cancel();
    if (!noteBox || calm.checked) {
      noteStart = noteBox = retreat = null;
      return;
    }
    const now = performance.now();
    retreat = { at: now, from: clamp((now - noteStart) / 740) };
    wake();
  });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    render = null;
    document.body.classList.remove("live");
    finale?.drawFallback();
  });
  canvas.addEventListener("webglcontextrestored", init);
  const ring = $("#magnet");
  let strength = 0,
    releasedAt = 0,
    pull = null,
    suppress = null;
  function cancel() {
    clearTimeout(hold);
    if (magnet?.touch) releasedAt = performance.now();
    pointer = magnet = null;
    document.body.classList.remove("magnetic");
    wake();
  }
  function attract(x, y, touch) {
    // Once a finger catches the frame, follow the rim when it slips
    // slightly inside the opaque paper. Keep the peaks visible there.
    if (note?.open && noteBox && touch) {
      const { left, right, top, bottom } = noteBox;
      const nearest = Math.min(x - left, right - x, y - top, bottom - y);
      if (nearest >= 0 && nearest < 72) {
        const push = (nearest + 3) * ease((72 - nearest) / 32);
        if (nearest === x - left) x -= push;
        else if (nearest === right - x) x += push;
        else if (nearest === y - top) y -= push;
        else y += push;
      }
    }
    magnet = { x, y, touch };
    if (touch) {
      document.body.classList.add("magnetic");
      ring.style.transform = "translate(" + (x - 44) + "px," + (y - 44) + "px)";
    }
    wake();
  }
  function excluded(e) {
    // Native modal backdrops target the dialog itself. Let the glass rim
    // and backdrop catch a magnet, but leave editing and selection alone.
    if (note?.open)
      return e.target.closest("label,button,input,select,textarea,a,p,output");
    return e.target.closest("header,nav,a,input,button:not(.row)");
  }
  addEventListener(
    "pointerdown",
    (e) => {
      suppress = null;
      if (e.button !== 0) return;
      cancel();
      if (!render || calm.checked || !e.isPrimary || excluded(e)) return;
      const candidate = (pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        row: e.target.closest(".row"),
      });
      const engage = () => {
        if (pointer !== candidate) return;
        // Only claim a phone gesture that began within reach of liquid.
        // Probe at zero strength so hit testing never moves the geometry.
        if (
          e.pointerType === "touch" &&
          !attractSurface(
            segments.subarray(note?.open ? noteOffset : 0, segmentEnd),
            { ...candidate, touch: true },
            0,
          )
        ) {
          cancel();
          return;
        }
        birth = -2000;
        attract(candidate.x, candidate.y, true);
        if (candidate.row) suppress = candidate.row;
      };
      if (
        note?.open &&
        e.pointerType === "touch" &&
        e.target === note &&
        noteBox &&
        (e.clientX < noteBox.left ||
          e.clientX > noteBox.right ||
          e.clientY < noteBox.top ||
          e.clientY > noteBox.bottom)
      )
        engage();
      else hold = setTimeout(engage, 270);
    },
    { passive: true },
  );
  addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType === "mouse" && !pointer) {
        if (note?.open && excluded(e)) {
          if (magnet) cancel();
          return;
        }
        attract(e.clientX, e.clientY, false);
      } else if (pointer?.id === e.pointerId) {
        if (magnet?.touch) attract(e.clientX, e.clientY, true);
        else if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 13)
          cancel();
      }
    },
    { passive: true },
  );
  // Register before the gesture starts. Changing touch-action once a
  // hold has fired is too late for a browser that already allowed panning.
  addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) {
        if (pointer) cancel();
        return;
      }
      if (magnet?.touch && pointer && e.cancelable) e.preventDefault();
    },
    { passive: false, capture: true },
  );
  // Consume the synthetic row click after a successful hold.
  addEventListener(
    "click",
    (e) => {
      if (
        suppress &&
        e.detail &&
        suppress.contains(e.target) &&
        performance.now() - releasedAt < 750
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
      suppress = null;
    },
    true,
  );
  addEventListener("contextmenu", (e) => {
    if (pointer && !excluded(e)) e.preventDefault();
  });
  addEventListener("pointerup", (e) => {
    if (pointer?.id === e.pointerId) cancel();
  });
  addEventListener("pointercancel", cancel);
  addEventListener("blur", cancel);
  document.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") cancel();
  });
  document.addEventListener("visibilitychange", () => {
    cancelAnimationFrame(raf);
    raf = last = 0;
    cancel();
  });
  // Reuse the staging buffer. A full bloom adds about a thousand segments
  // while the visitor is scrolling or holding a magnet over the flower.
  let segments = new Float32Array(2048 * 8),
    noteOffset = 0,
    segmentEnd = 0;
  const springs = items.map(() => ({
    prev: 0,
    phase: 0.5,
    load: 0,
    shift: 0,
    velocity: 0,
  }));
  // WebGL clears its drawing buffer between frames. Copy on demand in
  // the drawing task instead of paying to preserve every frame.
  wake.snapshot = (context) => frame(performance.now(), context);
  function frame(now, capture) {
    if (!capture) raf = 0;
    if (!render || document.hidden || (!capture && $("#reflection")?.open))
      return;
    if (calm.checked) birth = -2000;
    const age = now - birth;
    const high =
      (now < activeUntil ||
        age < 1250 ||
        magnet?.touch ||
        (strength > 0.02 && !magnet)) &&
      !calm.checked;
    if (high && last && now - last < 100) {
      if (!sampleCount) resetAt = now;
      if (++sampleCount === 32) {
        const dt = (now - resetAt) / 31;
        quality =
          dt > 23
            ? Math.max(0.58, quality - 0.15)
            : dt < 18
              ? Math.min(1, quality + 0.06)
              : quality;
        sampleCount = 0;
      }
    } else sampleCount = 0;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (magnet) pull = magnet;
    strength += ((magnet ? 1 : 0) - strength) * (1 - Math.exp(-dt * 11));
    if (strength < 0.01 && !magnet) pull = null;
    if (calm.checked) {
      strength = 0;
      pull = null;
    }
    let settling = false;
    const view = getView();
    const w = view.w,
      h = view.fluidH,
      small = w <= 720;
    const flowering = finale?.position.progress > 0;
    if (flowering) finale.align();
    // A slow scroll must not leave an idle flower stuck at low resolution.
    // Hold the same pixel budget through the bloom and any interaction.
    const density =
      Math.min(
        devicePixelRatio,
        small ? 1.65 : 1.24,
        Math.sqrt((flowering ? 1280000 : 1900000) / (w * h)),
      ) * (flowering ? 1 : quality);
    let used = 0;
    const time = calm.checked ? 0 : now * 0.001;
    const { sin, cos, PI } = Math;
    const seg = (x, y, u, v, a, b = a, accent = 0, lift = 0) => {
      if (used === segments.length) {
        const next = new Float32Array(used * 2);
        next.set(segments);
        segments = next;
      }
      segments[used++] = x;
      segments[used++] = y;
      segments[used++] = u;
      segments[used++] = v;
      segments[used++] = a;
      segments[used++] = b;
      segments[used++] = accent;
      segments[used++] = lift;
    };
    const bead = (x, y, r, g = 0, lift = 0) =>
      seg(x, y, x + 0.01, y, r, r, g, lift);
    const chain = segmentChain(seg);
    const side = view.left,
      unit = Math.min(side * (finale ? 0.212 : 0.175), 39),
      base = side * 0.49;
    const y0 = view.rootY - scrollY,
      bloom = finale?.position,
      end = bloom
        ? Math.max(items.at(-1).y, bloom.y + 0.17 * bloom.r)
        : view.end - scrollY;
    const tau = PI * 2;
    const sw = (seed) => 0.5 + 0.5 * sin(seed * 71.79 + seed * seed * 7.51);
    const trunkX = (y) =>
      base +
      unit *
        (0.86 * sin((y - y0) * 0.013 + time * 0.13) +
          0.34 * sin((y - y0) * 0.029 - time * 0.18));
    const trunkR = (y) =>
      unit *
      (0.74 +
        0.17 * sin((y - y0) * 0.032 + time * 0.33) +
        0.13 * cos((y - y0) * 0.049 - time * 0.54));
    // A moving crest pools material at a wide base. Neighboring peaks
    // rise in sequence and fan out from the same point of attraction.
    function crown(x, y, r, angle, span, n, len, seed, force = 0) {
      // Small beads can't sustain the same peaks as a pooled branch.
      len = Math.min(len, r * (2.3 + force * 0.65));
      const phase = time * (1.4 + sw(seed) * 0.7) + seed * 3;
      const lean = sin(phase * 0.9) * (0.125 + 0.16 * force);
      const count = quality < 0.8 ? Math.max(4, n - 2) : n;
      for (let j = 0; j < count; j++) {
        const f = j / (count - 1) - 0.5,
          k = seed * 19 + j;
        const a = angle + f * span;
        const sway =
          lean + 0.095 * sin(phase - j * 0.58) + 0.09 * (sw(k) - 0.5);
        const pulse = ease(
          0.53 +
            0.36 * sin(phase * 1.4 - j * 0.91) +
            0.19 * cos(phase * 2.09 - j * 1.33),
        );
        const depth =
          (0.13 + 0.92 * pulse) *
          (0.62 + sw(k + 4) * 0.55) *
          (1 - 0.55 * f * f);
        const toe = (0.64 + 0.14 * sw(k)) * r;
        const sx = x + cos(a) * toe,
          sy = y + sin(a) * toe;
        const size = Math.max(
          0.8,
          ((r * span) / count) * (1.04 + sw(k + 2) * 0.36),
        );
        const reach = r - toe + len * (0.19 + depth) * (0.95 + 0.48 * force);
        const dx = cos(a + sway),
          dy = sin(a + sway);
        const mx = sx + dx * reach * 0.43,
          my = sy + dy * reach * 0.43;
        seg(sx, sy, mx, my, size, size * 0.51);
        seg(mx, my, sx + dx * reach, sy + dy * reach, size * 0.51, 0.42);
      }
    }
    const leaf = (x, y, angle, length, seed) =>
      foldedLeaf(chain, time, x, y, angle, length, seed);
    function tendril(x, y, length, dir, seed) {
      const a = time * 0.53 + seed;
      chain(36, (t) => {
        const radius = length * (1 - 0.83 * t),
          theta = PI * 2.36 * t + 0.1 * t * sin(a);
        return [
          x + dir * (length - radius * cos(theta)),
          y - radius * sin(theta) - length * t * 0.96,
          0.55 + length * 0.128 * (1 - t),
        ];
      });
    }
    const start = Math.max(-130, y0 + unit * 0.68);
    // Run from the thought to the first knot, then down the page.
    // As before, scrolling or reduced motion skips the whole flourish.
    const reach = finale ? ease(age / 480) : 1;
    const stop = Math.min(
      h + 100,
      start + (end - start) * ease(finale ? (age - 380) / 850 : age / 920),
    );
    if (y0 > -140) {
      const size = unit * 1.55,
        cy = y0 + unit * 0.88;
      const span = view.rootX - base;
      const origin = finale ? view.originY - scrollY : y0;
      const width = small ? 2.45 : 3.65;
      const stem = (t) => {
        // Curl out of the type and slope gently toward the trunk.
        const turn = Math.min(1, (span * t) / (small ? 29 : 57));
        const sway =
          sin(t * PI) * (small ? 2.7 : 4) + 1.4 * sin(time * 0.71 + t * 7);
        return [
          view.rootX - span * t * (1 - (1 - turn) ** 2),
          origin +
            (y0 - origin + sway) * (1 - (1 - turn) ** 3) +
            unit * t ** 3 * 0.95,
          width * (0.48 + 0.75 * Math.sqrt(t) + 0.08 * sin(15 * t + time)) +
            (size - width) * t ** 11,
        ];
      };
      chain(56, (t) => stem(t * reach));
      if (finale) bead(view.rootX, origin, width * 0.77, 1);
      if (finale && !view.nodes.length) {
        const sprig = (t, angle, length, seed) => {
          if (reach <= t) return;
          const [x, y] = stem(t);
          leaf(
            x,
            y,
            angle,
            length * ease((reach - t) / Math.min(0.15, 1 - t)),
            seed,
          );
        };
        // The title is centered independently of the left gutter.
        const room = view.titleLeft - base;
        const blade = Math.min(span * 0.084, room * 0.42, small ? 22 : 66);
        const fork = Math.max(
          0.74,
          1 - (room - blade * (small ? 0.6 : 1) - 5) / span,
        );
        sprig(fork, small ? -1.14 : -0.92, blade, 17);
        sprig(fork, 0.27, blade * 0.76, 32);
        sprig(0.54, 2.67, blade * (small ? 0.95 : 0.56), 8);
      }
      if (reach < 1) {
        const [x, y] = stem(reach);
        bead(x, y, width * 1.55 * (1 - reach ** 10), 1);
      }
      if (reach > 0.93) {
        const growth = ease((reach - 0.93) / 0.07);
        const bud = size * growth;
        bead(base, cy, bud);
        crown(base, cy, bud, -1.15, 2.55, 9, growth * unit * 2.23, 7);
        crown(base, cy, bud, 0.77, 1.5, 6, growth * unit * 1.94, 9);
        leaf(
          base - unit * 0.3,
          cy - unit * 0.5,
          -2.25,
          growth * unit * 3.16,
          2,
        );
        tendril(base, cy - unit * 0.38, growth * unit * 1.54, 1, 2);
        leaf(
          base + unit * 0.45,
          cy + 0.38 * unit,
          0.47,
          growth * unit * 2.18,
          6,
        );
        for (let i = 0; i < 5; i++) {
          const a = i * 1.22 + sin(time * 0.46 + i) * 0.1;
          bead(
            base + cos(a) * unit * 2.8,
            cy + sin(a) * unit * 2.55,
            growth * unit * (0.06 + 0.11 * sw(i)),
          );
        }
      }
    }
    if (stop > start) {
      const steps = Math.ceil((stop - start) / 8);
      chain(steps, (t) => {
        const y = start + t * (stop - start);
        return [trunkX(y), y, trunkR(y)];
      });
      chain(steps, (t) => {
        const y = start + t * (stop - start);
        const phase = (y - y0) * 0.032 + time * 0.19;
        return [
          trunkX(y) + unit * 1.16 * sin(phase),
          y,
          unit * (0.19 + 0.085 * cos(phase * 2.25)),
        ];
      });
      // Bind growth points to the document, so a tendril stays on its stem
      // when the user scrolls. Stagger the direction and silhouette.
      const spacing = small ? 91 : 147;
      for (let j = Math.max(1, Math.floor((start - y0) / spacing)); ; j++) {
        const y = y0 + spacing * (j + 0.17 * sw(j));
        if (y > stop) break;
        const x = trunkX(y),
          dir = j % 2 ? 1 : -1;
        const size = unit * (0.85 + sw(j) * 0.41);
        const a = dir === 1 ? -0.68 : -2.35;
        leaf(x, y, a, size * (2.3 + 0.7 * sw(j + 2)), j);
        leaf(x, y + 3, a + 0.92 * dir, size * 1.65, j + 9);
        if (j % 3 !== 2) tendril(x, y + 6, size * 0.97, -dir, j);
        const r = trunkR(y) + unit * 0.11;
        crown(x, y, r, dir === 1 ? PI : 0, 2.12, 6, size * 1.23, j * 7);
      }
    }
    for (let i = 0; i < items.length; i++) {
      const it = items[i],
        { p, grip, activity, pressure } = it;
      const direction = it.reverse ? -1 : 1;
      const y = it.reverse ? it.wrapY : it.y;
      const spring = springs[i];
      if (it.offstage || y < -100 || y > h + 80 || y > stop + 1) {
        spring.prev = p;
        spring.load = spring.shift = spring.velocity = 0;
        continue;
      }
      const bud =
        age > 1250 ? 1 : ease((stop - y + Math.max(0, age - 920) * 0.7) / 135);
      if (bud < 0.01) continue;
      // Sprout below the heading and climb to its hook. Keep the root on
      // the visible stem during growth and flatten it under edge pressure.
      const rise = Math.min(
        Math.max(0, stop - y),
        (small ? 29 : 46) *
          (0.76 + 0.46 * sw(i + 5)) *
          (1 - Math.abs(spring.load)) *
          bud,
      );
      const rootY = y + direction * rise;
      const x = trunkX(rootY),
        s = Math.max(unit * 0.94, trunkR(rootY));
      const scene = scenes?.[i];
      const prune = (scene?.pruning || 0) * ease((p - 0.65) / 0.35);
      const length =
        (1 - 0.98 * prune) *
        bud *
        (Math.max(it.hook + 5, side + view.width * (0.19 + 0.8 * p)) - x);
      // The edge sweeps the branch as a whole. Displaced fluid spreads
      // along it in shallow pools instead of bending into a hanging arc.
      const steps = Math.ceil(dt * 120),
        step = dt / steps;
      const change = p - spring.prev;
      spring.prev = p;
      if (calm.checked) {
        spring.load = spring.velocity = spring.shift = 0;
      } else {
        const drive = Math.max(-1, Math.min(1, (change / dt) * 0.17));
        for (let sub = 0; sub < steps; sub++) {
          spring.load += (pressure - spring.load) * (1 - Math.exp(-step * 11));
          spring.phase +=
            (0.5 +
              0.22 * sin((it.distance ?? it.lift) * 0.011 + i * 1.43) -
              spring.phase) *
            (1 - Math.exp(-step * 6));
          spring.velocity +=
            step * (-drive * 1800 - spring.shift * 108 - spring.velocity * 20);
          spring.shift += spring.velocity * step;
        }
      }
      const load = Math.abs(spring.load);
      const normal = Math.sign(spring.load);
      if (
        Math.abs(spring.velocity) > 1 ||
        Math.abs(pressure - spring.load) > 0.005
      )
        settling = true;
      const tip = x + length;
      const along = (t) =>
        x + t * length + spring.shift * sin(PI * t) * Math.min(1, length / 90);
      const bend = Math.min(length, side * (1.15 + sw(i) * 0.42));
      const arch = rise * (0.12 + 0.13 * sw(i + 23));
      const at = (t) => {
        const wave =
          sin(t * 7 + time * 0.78 + i) + 0.25 * sin(t * 19 - time * 0.79);
        const climb = Math.max(0, 1 - (t * length) / bend);
        // A shallow arch carries the shoot past the edge of the glass
        // and settles it back onto the label without shifting the hook.
        return (
          y +
          direction * (rise * climb * climb - arch * sin(PI * climb) ** 2) +
          sin(PI * t) * wave * (1.6 + activity * 2) * (1 - load * 0.8)
        );
      };
      bead(x, rootY, s * 1.06);
      crown(x, rootY, s, -0.16, 2.19, 7, unit * 1.62, i * 7 + 4, activity);
      if (i % 2 === 0)
        crown(x, rootY, s, PI, 2.21, 6, unit * 1.09, i * 13, activity);
      const branchR = (small ? 3.05 : 4.4) * (1 + load * 0.72);
      chain(40, (t) => [
        along(t),
        at(t),
        branchR * (0.94 + 0.18 * sin(i + time + t * 17)) * (1 - 0.32 * t) +
          s * 0.67 * (1 - t) ** 9 +
          branchR * t ** 12,
      ]);
      if (load > 0.01) {
        // The outer face rests against the edge. The inward face thickens
        // unevenly as the contact patch travels sideways.
        for (const [m, width, depth] of [
          [spring.phase, 0.39, 1],
          [0.15, 0.21, 0.35 + spring.phase * 0.45],
          [0.85, 0.21, 0.8 - spring.phase * 0.45],
        ]) {
          const b = branchR * load * depth * 2.55;
          chain(20, (t) => {
            const k = m + (t - 0.5) * width;
            const bulge = b * sin(PI * t) ** 2;
            return [
              along(k),
              at(k) + normal * bulge * 0.48,
              branchR * 0.55 + bulge * 0.86,
            ];
          });
          if (b > 1)
            crown(
              along(m),
              at(m) + normal * b * 0.48,
              b,
              normal * 1.57,
              1.95,
              8,
              b * 0.91,
              i * 12,
              load,
            );
        }
      }
      const node = Math.min(length * 0.44, bend * (0.32 + 0.2 * sw(i + 10)));
      const nodeY = at(node / length);
      if (length > unit * 2) {
        const z = unit * Math.min(1, length / 120);
        leaf(
          along(node / length),
          nodeY,
          0.53,
          z * (1.25 + sw(i) * 0.72),
          i * 4,
        );
        leaf(
          along(node / length),
          nodeY,
          -0.47,
          Math.min(40, z * (1.35 + sw(i + 3) * 0.8)),
          i + 13,
        );
        if (i % 2) tendril(along(node / length), nodeY, z * 0.64, 1, i);
        if (p > 0.24) {
          const u = 0.78,
            r = branchR * 1.84;
          const px = along(u),
            py = at(u);
          leaf(px, py, 0.47, r * 3.4 * ease((p - 0.24) / 0.6), i + 2);
          crown(px, py, r, -1.22, 1.95, 6, r * (0.6 + activity), i * 4);
        }
      }
      // Turn the shoot down the outer edge of the glass and curl it
      // back under the panel. The lower tip sweeps along the rail on
      // return, with the same pressure and magnetic field as the stem.
      if (it.wrap > 0 && prune < 0.2) {
        const height = it.wrapY - it.y;
        const reach = it.wrap * (1 - ease(prune * 5));
        const right = (it.left ?? side) + view.width + (small ? 3 : 5);
        const corner = Math.min(16, height * 0.2);
        const width = right - trunkX(it.reverse ? it.y : it.wrapY);
        const lead = right - tip;
        const extent = reach * (lead + height + width);
        const thick = branchR * 0.58;
        const border = (t) => {
          const distance = t * extent;
          const down = Math.min(Math.max(0, distance - lead), height);
          const across = Math.max(0, distance - lead - height);
          const turn = Math.max(
            0,
            1 - Math.abs(distance - lead - height) / corner,
          );
          const sway = Math.sin(distance * 0.049 + time * 1.12 + i);
          return [
            right -
              Math.max(0, lead - distance) -
              across -
              corner * 0.28 * turn ** 2 +
              1.5 * sway * sin((PI * down) / height),
            y +
              direction * (down - corner * 0.28 * turn ** 2) +
              sin((PI * across) / width) * 1.3 * sway,
            thick * (1 + 0.15 * sway),
          ];
        };
        if (extent > 1) {
          chain(Math.min(112, Math.max(8, Math.ceil(extent / 10))), border);
          const [tx, ty] = border(1);
          bead(tx, ty, thick * 1.55);
        }
      }
      bead(tip, at(1), branchR * (1.45 + activity * 0.8));
      if (activity > 0.05)
        crown(
          tip,
          at(1),
          branchR * 2.1,
          -0.26,
          2.4,
          8,
          activity * 17,
          i,
          activity,
        );
      if (grip > 0.01 && tip >= it.hook) {
        const u = it.hook;
        const ty = at(clamp((u - x) / length));
        const drop =
          direction * Math.max(1.6, it.drop + direction * (y - ty)) * grip;
        seg(u, ty, u, ty + drop, branchR * 1.6, 1.35);
        bead(u, ty + drop, branchR * 1.3);
      }
      if (prune > 0) {
        bead(tip, at(1), branchR * (1.5 + 1.6 * sin(PI * prune)), 1);
        bead(
          trunkX(rootY - prune * 15),
          rootY - prune * 15,
          unit * prune * 1.28,
          1,
        );
      }
      if (scene?.progress > 0 && p > 0.05) {
        const q = scene.progress;
        if (q >= 0.5 && q < 0.645) {
          const step = ease((q - 0.5) / 0.145);
          const t = step * clamp((scene.launchX - x) / length);
          bead(along(t), it.reverse ? it.y : at(t), 7, 1);
        }
        if (q > 0.76) {
          const a = clamp((q - 0.76) * 10);
          bead(x + s * 0.58, rootY - s * 0.52, a * (small ? 5 : 10), 1);
          bead(x + s * 1.1 + 6, rootY - 12, a * 3, 1);
        }
      }
    }
    // Each row grows out of the stem and passes through the icon centers.
    // Only the liquid sways. Labels and link hit targets stay fixed.
    for (const row of view.studyRows ?? []) {
      if (!view.activityVisible) break;
      const y = view.indexTop + row.y;
      if (y < -60 || y > h + 50) continue;
      let x = trunkX(y + 23),
        from = y + 23;
      bead(x, from, unit * 0.92);
      for (const [j, to] of row.centers.entries()) {
        const wave = (j % 2 ? 1 : -1) * (small ? 6 : 10);
        const mid = (to + x) / 2;
        chain(16, (t) => [
          x + (to - x) * t,
          from +
            (y - from) * ease(t) +
            Math.sin(PI * t) * (wave + 1.7 * sin(time + t * 6 + j)),
          (small ? 2.5 : 3.4) * (1 + 0.55 * cos(2 * PI * t)),
        ]);
        if (to - x > 72 && j % 2)
          leaf(mid, y + wave, -0.72, small ? 14 : 21, j);
        bead(to, y, 23, 0.3);
        crown(to, y, 21, -1.3, 1.75, 7, 9, j + row.y);
        x = to;
        from = y;
      }
    }
    // The trunk bends toward the contact flower underneath its petals.
    if (bloom && bloom.y < h + bloom.r && bloom.y > -bloom.r) {
      const y = bloom.y + 0.17 * bloom.r;
      const x = trunkX(y);
      const growth = 0.52 + 0.48 * bloom.amount;
      chain(48, (t) => {
        const f = t * growth;
        return [
          x + (bloom.x - x) * f,
          y + bloom.r * (0.16 * sin(f * PI * 1.7) - 0.03 * f),
          unit * (0.58 + 0.2 * cos(f * 12 + time * 0.3)),
        ];
      });
      leaf(x, y, -0.7, unit * 2.2, 34);
      if (bloom.amount > 0) bead(x, y, unit * 0.77 * bloom.amount, 1);
    }
    const drifting =
      orbits &&
      flowering &&
      bloom.progress >= 0.84 &&
      !calm.checked &&
      !capture &&
      (!pull ||
        Math.hypot(pull.x - bloom.x, pull.y - bloom.y) > bloom.r * 1.3 + 135);
    orbits?.(bloom, now, drifting);
    if (flowering) liquidFlower(bloom, time, seg, bead, 1, !drifting);
    noteOffset = used;
    if (noteStart != null && !calm.checked) {
      // The animated dialog's actual client rect follows the keyboard, browser
      // toolbar and orientation. Keep the last visible bounds for retraction.
      const phase = retreat
        ? retreat.from - (now - retreat.at) / 340
        : (now - noteStart) / 740;
      if (note.open && (phase < 1 || high || !noteBox))
        noteBox = note.getBoundingClientRect();
      if (noteBox && phase > 0)
        noteVines(noteBox, ease(phase), time, chain, bead, crown, leaf);
      if (retreat && phase <= 0) noteStart = noteBox = retreat = null;
      else if (retreat || phase < 1) activeUntil = now + 80;
    }
    if (pull && strength > 0.01) {
      const anchor =
        finale && y0 > -70 && Math.abs(pull.x - view.rootX) < 190
          ? { x: view.rootX, y: view.originY - scrollY }
          : null;
      const hit = attractSurface(
        segments.subarray(note?.open ? noteOffset : 0, used),
        pull,
        strength,
        anchor,
      );
      if (hit && hit.amount > 0.025) {
        const scale = 0.15 + 1.25 * hit.density ** 2;
        const r = (pull.touch ? 22 : 13) * hit.amount * scale;
        bead(hit.x, hit.y, r);
        crown(
          hit.x,
          hit.y,
          r,
          -1.5,
          tau - 0.32,
          Math.round(7 + 11 * hit.density),
          r * 1.5,
          4,
          0.95,
        );
      }
    }
    // Only the icon and liquid move. Keep the entire button, focus ring and
    // label stationary, with the bead inside its original 44px hit target.
    if (view.nodes.length && y0 > -70 && y0 < h) {
      let fromX = base,
        fromY = y0 + unit * 0.88;
      for (const [i, node] of view.nodes.entries()) {
        const { el, icon } = node;
        const centerY = node.y - scrollY;
        const focus = el.matches(":hover,:focus-visible,:active");
        const mx = pull ? pull.x - node.x : 0;
        const my = pull ? pull.y - centerY : 0;
        const d = Math.hypot(mx, my);
        const tug = pull ? strength * ease(1 - d / 110) : 0;
        const phase = time * 1.55 - i * 1.35;
        const dx = 1.8 * sin(phase) + (5 * tug * mx) / Math.max(18, d);
        const dy =
          2.7 * cos(phase) + (5 * tug * my) / Math.max(18, d) - (focus ? 3 : 0);
        const damp = 1 - Math.exp(-dt * 14);
        node.dx = calm.checked ? 0 : node.dx + (dx - node.dx) * damp;
        node.dy = calm.checked ? 0 : node.dy + (dy - node.dy) * damp;
        const x = node.x + node.dx,
          y = centerY + node.dy;
        icon.style.translate =
          node.dx.toFixed(2) + "px " + node.dy.toFixed(2) + "px";
        const bend = 2.6 * sin(phase + 1.1) + (9 * tug * my) / Math.max(20, d);
        const growth = calm.checked
          ? 1
          : ease((now - $("#roots").revealedAt - 85 * i) / 420);
        const radius = (small ? 13 : 15) * growth * (focus ? 1.16 : 1);
        if (growth < 1) settling = true;
        if (growth > 0) {
          chain(10, (t) => [
            fromX + (x - fromX) * t * growth,
            fromY +
              (y - fromY) * t * growth +
              (calm.checked ? 3 : bend) * sin(t * PI),
            growth * (5 + 1.3 * sin(5 * t + time)),
          ]);
          bead(x, y, radius + 3 * growth);
          bead(x, y, radius, 1, -(i === 0 ? unit * 1.65 : 5) * growth);
          if (focus) crown(x, y, radius, 1.6, 2.8, 7, 8, 14);
        }
        fromX = x;
        fromY = y;
      }
      chain(13, (t) => [
        fromX + (view.rootX - fromX) * t,
        fromY + (view.originY - scrollY - fromY) * ease(t),
        5 - 4.2 * t,
      ]);
    }
    segmentEnd = used;
    render(segments.subarray(0, used), w, h, density, time);
    if (capture) {
      capture.drawImage(canvas, 0, 0, w, h);
      return;
    }
    stats?.set(
      "Vine",
      density.toFixed(2) + "× · " + (high ? "active" : "idle"),
    );
    if (!calm.checked) {
      if (high || settling) raf = requestAnimationFrame(frame);
      else
        timer = setTimeout(
          () => {
            if (!raf) raf = requestAnimationFrame(frame);
          },
          // Aim for 30 fps at rest, accounting for the next display tick.
          flowering
            ? Math.max(0, 24 - (performance.now() - now))
            : quality < 0.8
              ? 72
              : 38,
        );
    }
  }
  init();
  return wake;
}

const $ = (s) => document.querySelector(s);
const clamp = (x) => Math.max(0, Math.min(1, x));
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const calm = { checked: reduced.matches };
const surface = $("#vine");
const contents = $("aside details");
const phone = matchMedia("(max-width: 930px)");
const view = { nodes: [] };
const links = contents.querySelectorAll("a");
// Keep full-size links in sync with the browser's choice after rotation.
for (const image of document.querySelectorAll("figure a picture img")) {
  const link = image.closest("a");
  const syncLink = () => {
    if (image.currentSrc) link.href = image.currentSrc;
  };
  image.addEventListener("load", syncLink);
  syncLink();
}
const items = Array.from(
  document.querySelectorAll("article section"),
  (section, i) => ({
    section,
    el: section,
    link: links[i],
    title: section.querySelector("h2"),
    button: section.querySelector("h2 button"),
    copy: section.querySelector(".copy"),
    p: 0,
    grip: 0,
    activity: 0,
    pressure: 0,
    lift: 0,
  }),
);
let wake = () => {},
  current;

// Keep the full article in normal flow. Fold only its visible surface and
// bring later titles up by the amount still concealed. No scroll correction,
// layout reads or full-panel background blur during a swipe.
let priorScroll = 0;
function place() {
  const y = Math.max(0, scrollY);
  const reversing = y < priorScroll;
  priorScroll = y;
  let folded = 0,
    selected;
  for (const item of items) {
    const { section, copy } = item;
    const top = item.start - y;
    const entry = copy.hidden
      ? 0
      : calm.checked || !item.run
        ? 1
        : ease((y - item.begin) / item.run);
    if (top <= view.dock + view.h * 0.18) selected = item;
    if (item.offset !== folded) {
      section.style.translate = folded ? "0 " + -folded + "px" : "";
      item.offset = folded;
    }
    folded += foldGlass(
      item,
      top - folded,
      view.dock,
      view.h - 8,
      entry,
      !calm.checked && !copy.hidden,
      reversing,
    );
  }
  if (current !== selected) {
    current?.link.removeAttribute("aria-current");
    selected?.link.setAttribute("aria-current", "location");
    current = selected;
  }
  wake();
}

function measure() {
  const title = $("h1").getBoundingClientRect();
  const column = $("article").getBoundingClientRect();
  const viewport = window.visualViewport;
  const h =
    viewport && viewport.scale === 1
      ? viewport.height + viewport.offsetTop
      : document.documentElement.clientHeight;
  const bottom = Math.max(
    0,
    document.documentElement.scrollHeight -
      document.documentElement.clientHeight,
  );
  Object.assign(view, {
    w: document.documentElement.clientWidth,
    h,
    dock: $("header").offsetHeight + 28,
    fluidH: surface.getBoundingClientRect().height,
    left: column.left * 0.86,
    width: column.width,
    rootX: title.left + title.width * 0.89,
    rootY: title.bottom + scrollY + 8,
    end: column.bottom + scrollY,
  });
  for (const item of items) {
    const { section, button, title, copy } = item;
    section.classList.add("edge-panel");
    item.left = column.left;
    item.width = view.width;
    // Undo the folded stack's translation and retain fractional document coordinates.
    item.start =
      section.getBoundingClientRect().top + scrollY + (item.offset || 0);
    item.row = parseFloat(getComputedStyle(title).height);
    item.height = copy.getBoundingClientRect().height;
    const label = button.firstElementChild;
    item.slide = Math.max(
      0,
      Math.min(
        (button.clientWidth - label.offsetWidth) / 2,
        button.lastElementChild.offsetLeft - label.offsetWidth - 8,
      ) - label.offsetLeft,
    );
    item.pose = null;
    // Taller sections start when the heading clears the bottom edge.
    // Short ones can wait a little longer. Use actual header height, not a
    // fraction of the content height, for wrapped headings on phones.
    const long = clamp(item.height / Math.max(1, h - view.dock - item.row));
    const line = h - item.row - 12 - (1 - long) * h * 0.12;
    const finish =
      bottom > 12
        ? Math.max(
            1,
            Math.min(
              bottom - 12,
              item.start - Math.max(view.dock, h * (0.5 + 0.1 * long)),
            ),
          )
        : 0;
    item.begin = Math.max(
      0,
      Math.min(finish - 1, item.start - line, finish - 95),
    );
    item.run = finish - item.begin;
  }
  place();
}

function go(item, focus = true, glide = false) {
  if (phone.matches) contents.open = false;
  item.copy.hidden = false;
  measure();
  const target = item.start - view.dock;
  window.scrollTo({
    top: target,
    behavior:
      glide && !calm.checked && Math.abs(target - scrollY) > 1
        ? "smooth"
        : "instant",
  });
  place();
  if (focus) item.button.focus({ preventScroll: true });
}
for (const item of items) {
  item.link.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    if (location.hash !== item.link.hash)
      history.pushState(null, "", item.link.hash);
    go(item);
  });
  item.button.onclick = () => {
    if (!item.expanded) return go(item, true, true);
    // An explicit fold removes the space as well. Keep a pinned title
    // under the finger even when closing a chapter several screens deep.
    // The eased contact band already lifts the glass a couple of pixels
    // before it actually crosses the dock. Only compensate real travel.
    const y = Math.min(scrollY, item.start - view.dock);
    item.copy.hidden = true;
    measure();
    if (Math.abs(y - scrollY) > 1) scrollTo(0, y);
    place();
  };
}
function followHash() {
  const item = items.find((it) => it.link.hash === location.hash);
  if (item) go(item, false);
}
function adapt() {
  contents.open = !phone.matches;
  measure();
}
phone.addEventListener("change", adapt);
reduced.addEventListener("change", () => {
  calm.checked = reduced.matches;
  place();
});
addEventListener("scroll", place, { passive: true });
addEventListener("resize", measure);
window.visualViewport?.addEventListener("resize", measure);
addEventListener("hashchange", followHash);
const observer = new ResizeObserver(measure);
for (const el of document.querySelectorAll(
  "main, article, article section, .lead, aside",
))
  observer.observe(el);
document.body.classList.add("folding");
adapt();
wake = startFluid(surface, { items, calm, getView: () => view });
document.fonts.ready.then(() => {
  measure();
  followHash();
});
