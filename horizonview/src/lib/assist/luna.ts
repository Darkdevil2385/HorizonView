/**
 * Die Katze aus Licht: ein Schweif aus vielen feinen Punkten, die sich am Ziel zu der gemalten sitzenden Katze ordnen.
 * Punkte addieren sich zu Licht, darüber liegt ein enger und ein weiter Schein. Sitzt sie, liegt darüber ihr Fell als
 * deckendes Bild, damit sie auf hellem wie auf dunklem Grund gleich gut zu sehen ist.
 */
import { SIZE, type Body } from './body';
import { PATH, type Place } from './comet';

/** Wo sie sitzen soll, `from` und `to`: so breit ist die Kante */
export interface Seat extends Place {
	from: number;
	to: number;
}

/** Das Sitzbild: Helligkeit für die Punkte, `fur` in Farbe mit durchsichtigem Grund */
export interface Picture {
	w: number;
	h: number;
	light: Uint8Array;
	fur?: HTMLCanvasElement;
	body: Body;
	/** Leuchtende Fläche in Einheiten */
	area: number;
	/** So kräftig leuchten die Punkte über dem Bild */
	shine?: number;
}
export interface Scene {
	/** Sekunden */
	t: number;
	/** 0 Schweif, 1 Gestalt */
	form: number;
	/** Bahn vom Kopf zurück, in Bildpunkten */
	path: Float32Array;
	/** Hier sitzt sie: Mitte unten, in Bildpunkten */
	x: number;
	y: number;
	/** Bildpunkte je Einheit, sie ist 3,2 Einheiten hoch */
	unit: number;
	/** Spiegelverkehrt: der Schwanz liegt links */
	flip?: boolean;
	shown: number;
	/** Nur Lichtpunkte, ohne das Bild darüber */
	bare?: boolean;
	/** Lidschlag, 1 ist zu */
	lid: number;
	/** Stimme, 0 bis 1 */
	talk: number;
	ink?: boolean;
	low?: readonly number[];
	high?: readonly number[];
	/** Lose Funken: x, y, Halbmesser, Licht */
	dust?: Float32Array;
	grains?: number;
}
export interface Luna {
	paint(s: Scene): void;
	free(): void;
}
const LOW = [87 / 255, 186 / 255, 1];
const HIGH = [248 / 255, 249 / 255, 1];

/** Wo die Gestalt auf der Kante sitzt: mit dem Schwanz nach rechts, wenn der dort auf die Kante passt, sonst andersherum. Ohne Schwanz wechselt sie nie von selbst die Seite. */
export function placeOf(seat: Seat, unit: number, w: number, body: Pick<Body, 'left' | 'right'>, mirror = false): Place & { flip: boolean } {
	const { y } = seat;
	const [near, far] = [body.left, body.right];
	const [left, right] = mirror ? [far, near] : [near, far];
	const long = far > near * 1.3;
	const fits = seat.to - seat.from >= (left + right) * unit;
	if (fits || !long) {
		const [from, to] = fits ? [seat.from, seat.to] : [0, w];
		return { x: Math.max(from + left * unit, Math.min(seat.x, to - right * unit)), y, flip: mirror };
	}
	const x = Math.max(near * unit, Math.min(seat.x, w - near * unit));
	return { x, y, flip: x + far * unit > w && x > w / 2 };
}
/** Lidschlag: alle paar Sekunden kurz zu */
export function blink(t: number): number {
	const at = t % 5.3;
	return at < 0.24 ? Math.sin((at / 0.24) * Math.PI) : 0;
}

/** Streut Punkte nach der Helligkeit des Bildes: Ort, Licht, Zufall und vier Zufallszahlen für den Platz im Schweif */
export function cloudOf(p: Pick<Picture, 'w' | 'h' | 'light' | 'body'>): Float32Array {
	let seed = 3409;
	const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const dots: number[][] = [];
	const { body } = p;
	const k = p.w / SIZE;
	for (let y = 0; y < SIZE; y += 1.5) for (let x = 0; x < SIZE; x += 1.5) {
		const light = p.light[Math.min(p.h - 1, Math.floor(y * k)) * p.w + Math.min(p.w - 1, Math.floor(x * k))] / 255;
		if (light < 0.07 || rand() > 0.3 + 0.45 * light) continue;
		dots.push([(x + rand() * 1.5 - body.x) / body.px, (body.ground - y - rand() * 1.5) / body.px, light ** 1.46 * (0.69 + rand() ** 3 * 0.94), rand(), rand(), rand(), rand(), rand()]);
	}
	// Mischen: die ersten n sind immer eine gleichmäßige Auswahl
	for (let i = dots.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[dots[i], dots[j]] = [dots[j], dots[i]];
	}
	return Float32Array.from(dots.flat());
}

const float = (n: number) => n.toFixed(3);
/** Die Gestalt atmet und wedelt. Ohne Kopf, bei einem eigenen Bild, wiegt sie sich nur leicht. */
const aliveOf = ({ tail, head }: Body) => `uniform float time;float soft(float x){return smoothstep(0.,1.,x);}
vec2 alive(vec2 s){
	${head === 0 ? 'float up=soft(s.y/3.);s.x+=up*.035*sin(time*1.1);s.y*=1.+.01*sin(time*2.15);return s;' : ''}
	${tail ? `if(s.x>${float(tail.from)}&&s.y<${float(tail.top)}){float u=(s.x-${float(tail.from)})/${float(tail.long)};s.y+=u*u*${float(0.16 * (tail.wag ?? 1))}*(1.+sin(time*2.5-u*2.));s.x+=u*.03*sin(time*2.5);}
	else` : ''}{float head=soft((s.y-${float(head ?? 1.9)})/.5);s.x-=head*.012*sin(time*1.2);s.y+=sin(time*2.15)*(.006*head+.004*soft(s.y/2.));s.x*=1.+.008*sin(time*2.15)*(1.-head)*soft(s.y/1.4);}
	return s;}`;
const dotsOf = (body: Body) => `layout(location=0) in vec4 dot_;layout(location=1) in vec4 luck;
uniform vec3 view;uniform vec2 size;uniform vec2 path[${PATH}];uniform float form,dot,force,trail,settled,flip;out vec2 v;out float swell;
${aliveOf(body)}
void main(){
	float phase=dot_.w*6.283;
	// Von den Pfoten bis zu den Ohren, dazwischen etwas durcheinander
	float start=.46*clamp(dot_.y/3.2,0.,1.)+.14*luck.z;
	float f=soft((form-start)/.4);
	vec2 s=alive(dot_.xy);vec2 home=view.xy+vec2(s.x*flip,-s.y)*view.z;
	// Platz im Schweif: vorn dicht, nach hinten breit und dünn, in ein paar Strähnen um die Bahn gedreht
	float u=pow(luck.x,1.25);
	float at=u*${PATH - 1}.;int i=min(int(at),${PATH - 2});
	vec2 p=mix(path[i],path[i+1],at-float(i));
	vec2 way=path[max(i-2,0)]-path[min(i+3,${PATH - 1})];float fast=length(way);
	way=fast>1e-3?way/fast:vec2(1.,0.);
	vec2 side=vec2(-way.y,way.x);
	float loose=step(.74,luck.y);
	float strand=floor(luck.y/.74*12.);
	float turn=strand*2.4+u*(4.5+3.*fract(strand*.37))-time*(1.1+.5*fract(strand*.73));
	float wide=.85*pow(u,.58);
	vec2 off=vec2(luck.z+fract(luck.w*7.3)-1.,luck.w+fract(luck.z*5.7)-1.);
	float across=mix(cos(turn)*wide*(.35+.65*fract(strand*.618+.2))+off.x*(.025+.09*u),off.x*wide*1.45+.1*u*sin(time*1.3+phase),loose);
	float deep=mix(.62+.38*sin(turn),.7,loose);
	p+=(side*across+way*off.y*(.06+.25*u))*view.z;
	float glow=trail*pow(1.-u,1.5)*mix(.3,1.,smoothstep(0.,.16,u))*deep*(.35+1.5*luck.w*luck.w*luck.w)*mix(1.,.55,loose);
	// Auf dem Weg zum Platz ein Wirbel um die Mitte
	float arc=4.*f*(1.-f);float whirl=phase+f*5.+time*.8;
	vec2 q=mix(p,home,f)+arc*vec2(cos(whirl)*(.34+.3*luck.z),sin(whirl)*.2-.12)*view.z;
	float a=mix(glow,dot_.z*settled,f*f)*(1.+.35*arc);
	a*=.78+.22*sin(time*3.+phase);
	// Im Schweif blitzen viele Punkte kurz auf, sitzend nur wenige
	float free=1.-f;float chosen=fract(dot_.w*7.31+luck.x*3.1);
	float star=step(mix(.996,.9885,free),chosen)*soft((sin(time*mix(2.,3.2+3.*luck.w,free)+phase*9.)-.4)/.4)*mix(1.,pow(1.-u,.55)*smoothstep(.0,.05,u),free);
	gl_Position=vec4(q/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
	float big=2.2+free*(1.2+3.6*luck.z*luck.z);
	gl_PointSize=dot*(1.+big*star);
	v=vec2(a*force+star*.9,star);swell=big;
	if(v.x<.003)gl_Position=vec4(3.,3.,3.,1.);
}`;
const DOT = `in vec2 v;in float swell;out vec4 o;uniform float dot;
void main(){vec2 c=gl_PointCoord-.5;float r=length(c)*2.;float k=dot*(1.+swell*v.y)>1.6?1.27*(1.-smoothstep(.55,1.,r)):1.;
if(v.y>0.){float s=max(0.,1.-abs(c.x)*22.)*(1.-abs(c.y)*2.)+max(0.,1.-abs(c.y)*22.)*(1.-abs(c.x)*2.);k=max(1.-smoothstep(.0,.45,r),s*.8);}
o=vec4(v.x*k,v.y*k,0.,1.);}`;
/** Das Bild als bewegtes Blatt, damit Fell und Augen fein bleiben */
const pageOf = (body: Body) => `${aliveOf(body)}
uniform vec3 view;uniform vec2 size;uniform float flip;out vec2 at;
void main(){const float N=48.;float i=float(gl_VertexID/6);vec2 c=vec2(mod(i,N),floor(i/N));int k=gl_VertexID%6;c+=vec2(k==1||k==2||k==4?1.:0.,k==2||k==4||k==5?1.:0.);at=c/N;
	vec2 s=alive(vec2(at.x*${SIZE}.-${float(body.x)},${float(body.ground)}-at.y*${SIZE}.)/${float(body.px)});
	gl_Position=vec4((view.xy+vec2(s.x*flip,-s.y)*view.z)/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`;
const paintOf = ({ eyes, tips }: Body) => `in vec2 at;out vec4 o;uniform sampler2D sheet;uniform vec3 low;uniform float lid,force,talk,ink,tint;
void main(){vec4 c=texture(sheet,at,-.7);if(c.a<.004)discard;
	float eye=0.,open=1.-lid;
	${eyes ? `vec2 p=at*${SIZE}.;vec2 e=(p-(p.x<${float((eyes.at[0][0] + eyes.at[1][0]) / 2)}?vec2(${eyes.at[0].map(float)}):vec2(${eyes.at[1].map(float)})))/vec2(${float(eyes.wide)},${float(eyes.high)});
	eye=1.-smoothstep(.8,1.05,length(e));	// Das Lid ist das Fell über dem Auge
	if(lid>.01&&eye>0.&&abs(e.y)>open){vec4 fur=texture(sheet,at-vec2(0.,${float((eyes.high * 2) / SIZE)}),-.7);${eyes.lid ? `fur.rgb=mix(fur.rgb,vec3(${eyes.lid.map(float)})*fur.a*(1.-.25*e.y),.72);` : ''}c=mix(c,fur*vec4(vec3(abs(e.y)-open<.2?.45:.92),1.),eye);eye=0.;}` : ''}
	vec3 k=c.rgb/c.a;float l=dot(k,vec3(.3,.59,.11));
	// Die Farbe des Designs nur als Hauch: gleiche Helligkeit, anderer Ton. Die Augen behalten ihre.
	vec3 hue=low/max(.12,dot(low,vec3(.3,.59,.11)));
	k=mix(k,min(vec3(1.),mix(hue,vec3(1.),l*l*.55)*l),tint*(1.-eye));
	k*=1.+.14*talk;
	// Auf hellem Grund würden helle Haarspitzen und Schnurrhaare verschwinden
	${tips ? `float tip=smoothstep(.62,1.,max(k.r,max(k.g,k.b)))*(1.-eye);
	k=mix(k,k*k*mix(vec3(.42,.5,.66),hue*.5,tint),ink*tip*mix(1.,.2,smoothstep(.7,1.,c.a)));` : ''}
	float a=ink>.5?pow(c.a,.8):c.a;
	o=vec4(min(k,vec3(1.))*a,a)*force;}`;
const DUST = `layout(location=0) in vec4 p;uniform vec2 size;out float a;void main(){gl_Position=vec4(p.xy/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);gl_PointSize=max(2.,p.z*7.);a=p.w;}`;
const GRAIN = `in float a;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
float k=r<.2?1.:r<.42?mix(1.,.22,(r-.2)/.22):.22*(1.-(r-.42)/.58)*(1.-(r-.42)/.58);o=vec4(k*a,r<.2?.45*a:0.,0.,1.);}`;
const FULL = 'out vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const BLUR = `in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 way;
void main(){vec2 s=vec2(0.);float n=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/18.);s+=w*texture(a,uv+way*float(i)).rg;n+=w;}o=vec4(s/n,0.,1.);}`;
const MIX = `in vec2 uv;out vec4 o;uniform sampler2D a,b,c,d;uniform vec3 low,high;uniform vec4 halo,face;uniform float shown,ink,sat;uniform vec2 size;
vec4 tone(vec2 l){float x=min(1.,l.x);vec3 k=mix(low,high,x);k=mix(k,vec3(1.),min(1.,l.y));return vec4(k*x,x);}
float ball(vec4 h){float r=length((uv*size-h.xy)/h.z);return h.w*(r>1.?0.:r<.1?mix(1.,.6,r*10.):r<.3?mix(.6,.27,(r-.1)*5.):.27*(1.-(r-.3)/.7)*(1.-(r-.3)/.7));}
void main(){
	// Fell deckt, was dahinter leuchtet, nur Funken blitzen davor
	vec4 fur=sat>0.?texture(d,uv):vec4(0.);float spark=min(1.,texture(a,uv).g)*sat*.8;
	vec4 k=tone(texture(a,uv).rg)*.94+tone(texture(b,uv).rg)*.4+tone(texture(c,uv).rg)*.3;
	if(ink>.5){float x=min(1.,texture(a,uv).r*1.25+texture(b,uv).r*.3);vec3 deep=mix(low*vec3(.35,.45,.62),low*vec3(.12,.2,.42),x);x*=1.-.6*sat;o=(fur+vec4(deep*x,x)*(1.-fur.a))*shown;return;}
	float g=ball(halo)+ball(face);
	k+=vec4(low*vec3(.6,.85,1.)*g,g*.55);
	k=vec4(min(k.rgb,vec3(1.)),clamp(k.a,0.,1.));k=fur+k*(1.-fur.a);k+=(1.-k)*spark;
	o=k*shown;
}`;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function lunaOf(canvas: HTMLCanvasElement, picture: Picture, cloud: Float32Array): Luna | undefined {
	const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
	if (!gl) return undefined;
	const program = (vertex: string, fragment: string) => {
		const p = gl.createProgram()!;
		for (const [type, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
			const s = gl.createShader(type)!;
			gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp int;\n${code}`);
			gl.compileShader(s);
			if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? '');
			gl.attachShader(p, s);
		}
		gl.linkProgram(p);
		if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? '');
		const names = new Map<string, WebGLUniformLocation | null>();
		const at = (n: string) => (names.has(n) ? names.get(n)! : (names.set(n, gl.getUniformLocation(p, n)), names.get(n)!));
		return {
			use(list: Record<string, number | readonly number[]> = {}) {
				gl.useProgram(p);
				for (const [n, v] of Object.entries(list)) {
					if (typeof v === 'number') gl.uniform1f(at(n), v);
					else (v.length === 2 ? gl.uniform2fv : v.length === 3 ? gl.uniform3fv : gl.uniform4fv).call(gl, at(n), v as number[]);
				}
			},
			at
		};
	};
	const { body: me, area, shine = 1 } = picture;
	const { tall } = me;
	const [grain, page, dots, blur, last] = [program(DUST, GRAIN), program(pageOf(me), paintOf(me)), program(dotsOf(me), DOT), program(FULL, BLUR), program(FULL, MIX)];
	const array = (data: Float32Array | null, parts: number) => {
		const [v, b] = [gl.createVertexArray()!, gl.createBuffer()!];
		gl.bindVertexArray(v);
		gl.bindBuffer(gl.ARRAY_BUFFER, b);
		if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
		for (let i = 0; i < parts; i++) {
			gl.enableVertexAttribArray(i);
			gl.vertexAttribPointer(i, 4, gl.FLOAT, false, parts * 16, i * 16);
		}
		return { v, b };
	};
	const [body, loose, empty] = [array(cloud, 2), array(null, 1), gl.createVertexArray()];
	const count = cloud.length / 8;
	const sheet = gl.createTexture();
	gl.bindTexture(gl.TEXTURE_2D, sheet);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, picture.fur!);
	gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
	gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
	/** Punkte, enger Schein, weiter Schein, Fell */
	const layers = [1, 2, 2, 6, 6, 1].map((part) => ({ part, texture: gl.createTexture()!, frame: gl.createFramebuffer()!, w: 0, h: 0 }));
	const fit = (w: number, h: number) => {
		for (const l of layers) {
			[l.w, l.h] = [Math.ceil(w / l.part), Math.ceil(h / l.part)];
			gl.bindTexture(gl.TEXTURE_2D, l.texture);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, l.w, l.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
			for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
			gl.bindFramebuffer(gl.FRAMEBUFFER, l.frame);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, l.texture, 0);
		}
	};
	/** Nur wo etwas leuchtet, wird gerechnet: das spart auf großen Bildschirmen das meiste */
	const bounds = (s: Scene, w: number, h: number) => {
		let [x0, y0, x1, y1] = [w, h, 0, 0];
		const take = (x: number, y: number, r: number) => ([x0, y0, x1, y1] = [Math.min(x0, x - r), Math.min(y0, y - r), Math.max(x1, x + r), Math.max(y1, y + r)]);
		if (s.form < 1) for (let i = 0; i < PATH; i++) take(s.path[i * 2], s.path[i * 2 + 1], s.unit * 1.7);
		if (s.form > 0) take(s.x, s.y - 1.5 * s.unit, 2.7 * s.unit);
		for (let i = 0; s.dust && i < (s.grains ?? 0); i++) take(s.dust[i * 4], s.dust[i * 4 + 1], s.dust[i * 4 + 2] * 7);
		return [Math.max(0, x0), Math.max(0, h - y1), Math.min(w, x1), Math.min(h, h - y0)];
	};
	return {
		paint(s) {
			const [w, h] = [canvas.width, canvas.height];
			if (layers[0].w !== w || layers[0].h !== h) fit(w, h);
			const settled = smooth((s.form - 0.72) / 0.28);
			const voice = 1 + 0.16 * s.talk * settled;
			const box = bounds(s, w, h);
			if (box[2] <= box[0] || box[3] <= box[1]) return void (gl.bindFramebuffer(gl.FRAMEBUFFER, null), gl.clear(gl.COLOR_BUFFER_BIT));
			const cut = (l: { w: number; h: number; part: number }) => {
				gl.viewport(0, 0, l.w, l.h);
				const [x, y] = [Math.floor(box[0] / l.part), Math.floor(box[1] / l.part)];
				gl.scissor(x, y, Math.ceil(box[2] / l.part) - x, Math.ceil(box[3] / l.part) - y);
			};
			gl.clearColor(0, 0, 0, 0);
			for (const l of layers) (gl.bindFramebuffer(gl.FRAMEBUFFER, l.frame), gl.clear(gl.COLOR_BUFFER_BIT));
			gl.enable(gl.SCISSOR_TEST);
			const common = { flip: s.flip ? -1 : 1, time: s.t, view: [s.x, s.y, s.unit], size: [w, h] };
			gl.bindFramebuffer(gl.FRAMEBUFFER, layers[0].frame);
			cut(layers[0]);
			gl.enable(gl.BLEND);
			gl.blendFunc(gl.ONE, gl.ONE);
			gl.activeTexture(gl.TEXTURE0);
			if (settled > 0 && !s.bare) {
				gl.bindTexture(gl.TEXTURE_2D, sheet);
				gl.bindFramebuffer(gl.FRAMEBUFFER, layers[5].frame);
				page.use({ ...common, low: s.low ?? LOW, tint: s.low ? (me.tint ?? 0) : 0, ink: s.ink ? 1 : 0, talk: s.talk, lid: s.lid, force: settled });
				gl.uniform1i(page.at('sheet'), 0);
				// Die Blätter überlappen nicht, also ohne Mischen
				gl.disable(gl.BLEND);
				gl.bindVertexArray(empty);
				gl.drawArrays(gl.TRIANGLES, 0, 48 * 48 * 6);
				gl.enable(gl.BLEND);
				gl.bindFramebuffer(gl.FRAMEBUFFER, layers[0].frame);
			}
			// Klein reichen weniger Punkte, groß werden sie dicker: hell bleibt sie immer gleich
			const each = count / area / s.unit ** 2;
			const part = Math.min(1, 2.2 / each);
			const dot = Math.max(1, Math.min(4 * devicePixelRatio, Math.sqrt(1.5 / (each * part))));
			dots.use({ ...common, form: s.form, dot, force: 0.32 / (each * part * dot * dot), trail: 1.75, settled: mix(2.6, s.bare ? 2.8 : shine, settled) * voice });
			gl.uniform2fv(dots.at('path[0]'), s.path);
			gl.bindVertexArray(body.v);
			gl.drawArrays(gl.POINTS, 0, Math.floor(count * part));
			if (s.dust && s.grains) {
				grain.use({ size: [w, h] });
				gl.bindVertexArray(loose.v);
				gl.bindBuffer(gl.ARRAY_BUFFER, loose.b);
				gl.bufferData(gl.ARRAY_BUFFER, s.dust.subarray(0, s.grains * 4), gl.DYNAMIC_DRAW);
				gl.drawArrays(gl.POINTS, 0, s.grains);
			}
			gl.disable(gl.BLEND);
			gl.bindVertexArray(empty);
			const near = Math.max(0.5, s.unit / 290);
			for (const [to, source, wide] of [[1, 0, 0.7], [2, 1, 0.7], [3, 2, 4], [4, 3, 4]] as const) {
				const l = layers[to];
				gl.bindFramebuffer(gl.FRAMEBUFFER, l.frame);
				cut(l);
				gl.bindTexture(gl.TEXTURE_2D, layers[source].texture);
				blur.use({ way: to % 2 ? [(wide * near) / w, 0] : [0, (wide * near) / h] });
				gl.drawArrays(gl.TRIANGLES, 0, 3);
			}
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			cut(layers[0]);
			// Der Lichthof wandert vom Kopf des Schweifs zum Gesicht
			const k = smooth(s.form);
			const [cx, cy] = [s.path[0], h - s.path[1]];
			const breath = 1 + 0.5 * s.talk;
			last.use({
				low: s.low ?? LOW, high: s.high ?? HIGH, shown: s.shown, ink: s.ink ? 1 : 0, sat: s.bare ? 0 : settled, size: [w, h],
				halo: [mix(cx, s.x, k), mix(cy, h - s.y + 0.476 * tall * s.unit, k), mix(1.6, 2.4, k) * s.unit, mix(0.24, 0.28, k)],
				face: [mix(cx, s.x, k), mix(cy, h - s.y + 0.825 * tall * s.unit, k), mix(0.42, 1.1, k) * s.unit, mix(0.75, 0.32 * breath, k)]
			});
			[0, 2, 4, 5].forEach((l, i) => {
				gl.activeTexture(gl.TEXTURE0 + i);
				gl.bindTexture(gl.TEXTURE_2D, layers[l].texture);
				gl.uniform1i(last.at('abcd'[i]), i);
			});
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.disable(gl.SCISSOR_TEST);
		},
		free: () => gl.getExtension('WEBGL_lose_context')?.loseContext()
	};
}
/** Ohne Grafikkarte: einfacher Schweif aus weichen Punkten, am Ziel erscheint das Bild */
export function plainOf(canvas: HTMLCanvasElement, picture: Picture): Luna {
	const c = canvas.getContext('2d')!;
	let [key, sheet, glow] = ['', document.createElement('canvas'), document.createElement('canvas')];
	const dye = (s: Scene) => {
		const [low, high] = [s.low ?? LOW, s.high ?? HIGH];
		const now = `${low} ${high} ${s.ink}`;
		if (now === key) return;
		key = now;
		const tone = (l: number) => low.map((v, i) => 255 * (s.ink ? v * (0.45 - 0.25 * l) : mix(v, high[i], l)));
		[sheet.width, sheet.height, glow.width, glow.height] = [SIZE, SIZE, 48, 48];
		const g = sheet.getContext('2d')!;
		g.drawImage(picture.fur!, 0, 0, SIZE, SIZE);
		if (s.low && picture.body.tint) {
			// Ein Hauch der Farbe, nur wo Fell ist
			g.globalCompositeOperation = 'color';
			g.globalAlpha = picture.body.tint;
			g.fillStyle = `rgb(${low.map((v) => v * 255)})`;
			g.fillRect(0, 0, SIZE, SIZE);
			g.globalCompositeOperation = 'destination-in';
			g.globalAlpha = 1;
			g.drawImage(picture.fur!, 0, 0, SIZE, SIZE);
		}
		const b = glow.getContext('2d')!;
		const ball = b.createRadialGradient(24, 24, 0, 24, 24, 24);
		for (const [at, a] of [[0, 1], [0.2, 0.6], [0.5, 0.12], [1, 0]]) ball.addColorStop(at, `rgba(${tone(a)},${a})`);
		b.fillStyle = ball;
		b.fillRect(0, 0, 48, 48);
	};
	return {
		paint(s) {
			dye(s);
			c.setTransform(1, 0, 0, 1, 0, 0);
			c.globalAlpha = 1;
			c.clearRect(0, 0, canvas.width, canvas.height);
			const dot = (x: number, y: number, r: number, a: number) => {
				c.globalAlpha = clamp(a * s.shown);
				c.drawImage(glow, x - r, y - r, r * 2, r * 2);
			};
			for (let i = 0; i < PATH && s.form < 1; i++) dot(s.path[i * 2], s.path[i * 2 + 1], s.unit * (0.42 - 0.2 * (i / PATH)), (1 - i / PATH) ** 1.6 * 0.8 * (1 - s.form));
			for (let i = 0; s.dust && i < (s.grains ?? 0); i++) dot(s.dust[i * 4], s.dust[i * 4 + 1], s.dust[i * 4 + 2] * 3, s.dust[i * 4 + 3]);
			if (!s.form) return;
			const { px, x, ground } = picture.body;
			const k = s.unit / px;
			c.setTransform(s.flip ? -k : k, 0, 0, k, s.x, s.y);
			c.globalAlpha = clamp(smooth(s.form) * s.shown);
			c.drawImage(sheet, -x, -ground, SIZE, SIZE);
		},
		free: () => {}
	};
}
/** Liest die Katze: ihr Fell ist zugleich das Licht der Punkte */
export async function pictureOf(url: string, body: Body): Promise<Picture> {
	const image = new Image();
	image.src = url;
	await image.decode();
	const c = document.createElement('canvas');
	[c.width, c.height] = [image.naturalWidth, image.naturalHeight];
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.drawImage(image, 0, 0);
	const { data } = g.getImageData(0, 0, c.width, c.height);
	return { w: c.width, h: c.height, fur: c, body, area: 4.6, light: Uint8Array.from({ length: c.width * c.height }, (_, i) => ((data[i * 4 + 1] * 0.6 + data[i * 4 + 2] * 0.4) * data[i * 4 + 3]) / 255) };
}
