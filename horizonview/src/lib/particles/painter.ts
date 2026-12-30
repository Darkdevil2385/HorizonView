/**
 * Zeichnet leuchtende Punkte. Die Grafikkarte malt alle in einem Zug, auch auf schwachen Tablets.
 * Ohne WebGL malt der Browser sie einzeln, das sieht gleich aus und kostet nur mehr Leistung.
 */
export interface Painter {
	/** `points`: je Punkt x, y, Halbmesser in Bildpunkten, Rot, Grün, Blau, Deckkraft */
	paint(points: Float32Array, count: number): void;
	free(): void;
}
export const STRIDE = 7;

const VERTEX = `attribute vec3 p;attribute vec4 c;uniform vec2 s;varying vec4 v;
void main(){gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0.,1.);gl_PointSize=max(p.z*2.,1.);v=c;}`;
/** Heller Kern, dann schnell weicher Schein. Gleiche Stufen wie beim Farbverlauf unten. */
const FRAGMENT = `precision mediump float;varying vec4 v;
void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
float a=r<.105?1.:r<.18?mix(1.,.35,(r-.105)/.075):r<.4?mix(.35,.075,(r-.18)/.22):mix(.075,0.,(r-.4)/.6);
a*=v.a;gl_FragColor=vec4(mix(vec3(1.),v.rgb,min(r/.105,1.))*a,a);}`;

function webgl(canvas: HTMLCanvasElement, ink: boolean): Painter | undefined {
	const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, failIfMajorPerformanceCaveat: true });
	if (!gl) return undefined;
	const program = gl.createProgram()!;
	for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, ink ? FRAGMENT.replace('vec3(1.)', 'v.rgb') : FRAGMENT]] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, code);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	gl.useProgram(program);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	const [p, c, size] = [gl.getAttribLocation(program, 'p'), gl.getAttribLocation(program, 'c'), gl.getUniformLocation(program, 's')];
	gl.enableVertexAttribArray(p);
	gl.enableVertexAttribArray(c);
	gl.vertexAttribPointer(p, 3, gl.FLOAT, false, STRIDE * 4, 0);
	gl.vertexAttribPointer(c, 4, gl.FLOAT, false, STRIDE * 4, 12);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, ink ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
	return {
		paint(points, count) {
			gl.viewport(0, 0, canvas.width, canvas.height);
			gl.clearColor(0, 0, 0, 0);
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.uniform2f(size, canvas.width, canvas.height);
			gl.bufferData(gl.ARRAY_BUFFER, points.subarray(0, count * STRIDE), gl.DYNAMIC_DRAW);
			gl.drawArrays(gl.POINTS, 0, count);
		},
		// Browser erlauben nur wenige gleichzeitig
		free: () => gl.getExtension('WEBGL_lose_context')?.loseContext()
	};
}

function plain(canvas: HTMLCanvasElement, ink: boolean): Painter {
	const c = canvas.getContext('2d')!;
	const sprites = new Map<number, HTMLCanvasElement>();
	const sprite = (key: number) => {
		let s = sprites.get(key);
		if (s) return s;
		s = document.createElement('canvas');
		s.width = s.height = 48;
		const g = s.getContext('2d')!;
		const rgb = [key >> 8, (key >> 4) & 15, key & 15].map((x) => x * 17).join();
		const glow = g.createRadialGradient(24, 24, 0, 24, 24, 24);
		for (const [at, color] of [[0, ink ? `${rgb},1` : '255,255,255,1'], [0.105, `${rgb},1`], [0.18, `${rgb},.35`], [0.4, `${rgb},.075`], [1, `${rgb},0`]] as const) glow.addColorStop(at, `rgba(${color})`);
		g.fillStyle = glow;
		g.fillRect(0, 0, 48, 48);
		sprites.set(key, s);
		return s;
	};
	return {
		paint(points, count) {
			c.globalCompositeOperation = 'source-over';
			c.globalAlpha = 1;
			c.clearRect(0, 0, canvas.width, canvas.height);
			if (!ink) c.globalCompositeOperation = 'lighter';
			for (let i = 0; i < count * STRIDE; i += STRIDE) {
				const r = points[i + 2];
				c.globalAlpha = Math.min(1, points[i + 6]);
				c.drawImage(sprite((Math.round(Math.min(1, points[i + 3]) * 15) << 8) | (Math.round(Math.min(1, points[i + 4]) * 15) << 4) | Math.round(Math.min(1, points[i + 5]) * 15)), points[i] - r, points[i + 1] - r, r * 2, r * 2);
			}
		},
		free: () => {}
	};
}
/** `ink`: für hellen Grund. Dort addiert sich Licht zu Weiß, deshalb decken die Punkte statt zu leuchten. */
export const painterFor = (canvas: HTMLCanvasElement, simple: boolean, ink = false): Painter => (simple ? undefined : webgl(canvas, ink)) ?? plain(canvas, ink);
