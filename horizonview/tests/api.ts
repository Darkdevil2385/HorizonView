import { createServer, type Server } from 'node:http';
import { join } from 'node:path';
import { api } from '../server/api';
import { OutsideWeather } from '../server/outside';
import { SharedState } from '../server/shared';
import { Store } from '../server/store';

/** Server von HorizonView mit einem Home Assistant unter `core` */
export class Api {
	admin = true;
	private constructor(private server: Server) {}
	static async start(dir: string, core: string): Promise<Api> {
		const store = new Store(join(dir, 'data'));
		const options = { store, shared: new SharedState(store), outside: new OutsideWeather(), admin: { allowed: async () => self.admin, known: async () => true, who: async () => ({ id: 'x', admin: self.admin }) } as any, version: '0', core: { url: core, token: 'test' }, hassInternal: '', shareDir: dir, mediaDir: dir, mdiFile: '' };
		const server = createServer(async (req, res) => void ((await api(options as any, req, res)) || res.writeHead(404).end()));
		const self: Api = new Api(server);
		await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
		return self;
	}
	call = (path: string, method: string, body?: unknown) => fetch(`http://127.0.0.1:${(this.server.address() as any).port}/hv/${path}`, { method, headers: { 'x-hv': '1' }, body: body === undefined ? undefined : JSON.stringify(body) });
	stop = () => this.server.close();
}
