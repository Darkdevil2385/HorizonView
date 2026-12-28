import { createRequire } from "node:module";
import { createReadStream, readFileSync } from "node:fs";
import { copyFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { createHash, createHmac, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { request as request$1 } from "node:https";
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esmMin = (fn, res, err) => () => {
	if (err) throw err[0];
	try {
		return fn && (res = fn(fn = 0)), res;
	} catch (e) {
		throw err = [e], e;
	}
};
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) if (!__hasOwnProp.call(to, key) && key !== except) {
			desc = __getOwnPropDesc(from, key);
			__defProp(to, key, {
				get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
				enumerable: !desc || desc.enumerable
			});
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));
var __toCommonJS = (mod) => __hasOwnProp.call(mod, "module.exports") ? mod["module.exports"] : __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __requireESM = /* @__PURE__ */ (() => {
	var cache = /* @__PURE__ */ new WeakMap();
	return (mod) => {
		var value = cache.get(mod);
		if (value) return value;
		value = __toCommonJS(mod);
		cache.set(mod, value);
		return value;
	};
})();
var __require = /* #__PURE__ */ (() => createRequire(import.meta.url))();
// src/lib/migrate.ts
/** Kennung des alten Jellyfin-Players. An seine Stelle ist Skyfin getreten. */
var OLD_APP = "com.github.damontecres.wholphin";
var SKYFIN = "io.github.darkdevil2385.skyfin.tv";
/** Apps, die seit einem Update anders heißen. Unter dem alten Namen startet nichts mehr. */
var RENAMED = { "io.github.darkdevil2385.skyfin.neu": SKYFIN };
/** Trägt neue Kennungen überall ein, auch in gestapelten Karten. Ändert `node` und meldet, ob sich etwas getan hat. */
function renameApps(node) {
	if (!node || typeof node !== "object") return false;
	let changed = false;
	for (const [key, value] of Object.entries(node)) if (key === "app" && typeof value === "string" && RENAMED[value]) {
		node.app = RENAMED[value];
		changed = true;
	} else if (renameApps(value)) changed = true;
	return changed;
}
function toSkyfin(b) {
	if (b.app !== OLD_APP || !/jellyfin/i.test(`${b.image ?? ""} ${b.name ?? ""}`)) return b;
	return {
		...b,
		app: SKYFIN,
		image: "/local/streamlogos/Skyfin.svg",
		...b.name ? { name: "Skyfin" } : {}
	};
}
/** Am Verstärker lässt sich nicht erkennen, ob Fernseher oder Beamer läuft. Diese Geräte verraten es. */
var TELLS = {
	"script.tv_ein": "media_player.samsung_6_series_65",
	"script.kino_an": "cover.shelly2pmg3_8cbfea9df158_cover_0"
};
function lightButtons(node) {
	if (!node || typeof node !== "object") return false;
	const b = node;
	const tell = b.entity === "media_player.rx_v685_main" && b.action?.type === "service" && !b.on?.length ? [
		b.action.service,
		b.action.target?.entity_id,
		b.action.data?.entity_id
	].flat().map((id) => TELLS[id]).find(Boolean) : void 0;
	if (tell) b.on = [tell];
	return Object.values(node).map(lightButtons).some(Boolean) || Boolean(tell);
}
/**
* Bringt gespeicherte Dashboards einmalig auf den Stand, den eine neue Übernahme hätte.
* Ändert `d` und meldet, ob sich etwas getan hat.
*/
function migrate(d) {
	const before = JSON.stringify(d);
	for (const card of d.views.flatMap((v) => v.rows ?? []).flatMap((r) => r.columns ?? []).flatMap((c) => c.cards ?? [])) {
		const c = card.config ?? {};
		if (card.type === "buttons" && Array.isArray(c.buttons)) c.buttons = c.buttons.map(toSkyfin);
		else if (card.type === "device") card.config = toSkyfin(c);
		else if (card.type === "waste" && c.columns === void 0 && (c.types?.length ?? 0) > 2) c.columns = 2;
	}
	return JSON.stringify(d) !== before;
}
// node_modules/ws/lib/constants.js
var require_constants = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var BINARY_TYPES = [
		"nodebuffer",
		"arraybuffer",
		"fragments"
	];
	var hasBlob = typeof Blob !== "undefined";
	if (hasBlob) BINARY_TYPES.push("blob");
	module.exports = {
		BINARY_TYPES,
		CLOSE_TIMEOUT: 3e4,
		EMPTY_BUFFER: Buffer.alloc(0),
		GUID: "258EAFA5-E914-47DA-95CA-C5AB0DC85B11",
		hasBlob,
		kForOnEventAttribute: Symbol("kIsForOnEventAttribute"),
		kListener: Symbol("kListener"),
		kStatusCode: Symbol("status-code"),
		kWebSocket: Symbol("websocket"),
		NOOP: () => {}
	};
}));
// __vite-optional-peer-dep:bufferutil:ws
var __vite_optional_peer_dep_bufferutil_ws_exports = /* @__PURE__ */ __exportAll({ default: () => __vite_optional_peer_dep_bufferutil_ws_default });
var __vite_optional_peer_dep_bufferutil_ws_default;
var init___vite_optional_peer_dep_bufferutil_ws = __esmMin((() => {
	__vite_optional_peer_dep_bufferutil_ws_default = {};
	throw new Error(`Could not resolve "bufferutil" imported by "ws". Is it installed?`);
}));
// node_modules/ws/lib/buffer-util.js
var require_buffer_util = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { websocketMask, websocketUnmask } = __require("http");
	var { types: { isAnyArrayBuffer } } = __require("util");
	var { EMPTY_BUFFER } = require_constants();
	var FastBuffer = Buffer[Symbol.species];
	/**
	* Merges an array of buffers into a new buffer.
	*
	* @param {Buffer[]} list The array of buffers to concat
	* @param {Number} totalLength The total length of buffers in the list
	* @return {Buffer} The resulting buffer
	* @public
	*/
	function concat(list, totalLength) {
		if (list.length === 0) return EMPTY_BUFFER;
		if (list.length === 1) return list[0];
		const target = Buffer.allocUnsafe(totalLength);
		let offset = 0;
		for (let i = 0; i < list.length; i++) {
			const buf = list[i];
			target.set(buf, offset);
			offset += buf.length;
		}
		if (offset < totalLength) return new FastBuffer(target.buffer, target.byteOffset, offset);
		return target;
	}
	/**
	* Merges an array of buffers into a new unpooled buffer.
	*
	* @param {Buffer[]} list The array of buffers to concat
	* @param {Number} totalLength The total length of buffers in the list
	* @return {Buffer} The resulting buffer
	* @public
	*/
	function concatSlow(list, totalLength) {
		if (list.length === 0) return EMPTY_BUFFER;
		if (list.length === 1) {
			const buf = list[0];
			if (buf.length === buf.buffer.byteLength) return buf;
			const target = Buffer.allocUnsafeSlow(buf.length);
			target.set(buf);
			return target;
		}
		const target = Buffer.allocUnsafeSlow(totalLength);
		let offset = 0;
		for (let i = 0; i < list.length; i++) {
			const buf = list[i];
			target.set(buf, offset);
			offset += buf.length;
		}
		if (offset < totalLength) return new FastBuffer(target.buffer, target.byteOffset, offset);
		return target;
	}
	/**
	* Masks a buffer using the given mask.
	*
	* @param {Buffer} source The buffer to mask
	* @param {Buffer} mask The mask to use
	* @param {Buffer} output The buffer where to store the result
	* @param {Number} offset The offset at which to start writing
	* @param {Number} length The number of bytes to mask.
	* @public
	*/
	function _mask(source, mask, output, offset, length) {
		for (let i = 0; i < length; i++) output[offset + i] = source[i] ^ mask[i & 3];
	}
	/**
	* Unmasks a buffer using the given mask.
	*
	* @param {Buffer} buffer The buffer to unmask
	* @param {Buffer} mask The mask to use
	* @public
	*/
	function _unmask(buffer, mask) {
		for (let i = 0; i < buffer.length; i++) buffer[i] ^= mask[i & 3];
	}
	/**
	* Converts a buffer to an `ArrayBuffer`.
	*
	* @param {Buffer} buf The buffer to convert
	* @return {ArrayBuffer} Converted buffer
	* @public
	*/
	function toArrayBuffer(buf) {
		if (buf.length === buf.buffer.byteLength) return buf.buffer;
		return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
	}
	/**
	* Converts `data` to a `Buffer`.
	*
	* @param {*} data The data to convert
	* @return {Buffer} The buffer
	* @throws {TypeError}
	* @public
	*/
	function toBuffer(data) {
		toBuffer.readOnly = true;
		if (Buffer.isBuffer(data)) return data;
		let buf;
		if (isAnyArrayBuffer(data)) buf = new FastBuffer(data);
		else if (ArrayBuffer.isView(data)) buf = new FastBuffer(data.buffer, data.byteOffset, data.byteLength);
		else {
			buf = Buffer.from(data);
			toBuffer.readOnly = false;
		}
		return buf;
	}
	module.exports = {
		concat,
		concatSlow,
		mask: _mask,
		toArrayBuffer,
		toBuffer,
		unmask: _unmask
	};
	/* istanbul ignore else */
	if (websocketMask) {
		module.exports.mask = function(source, mask, output, offset, length) {
			if (length < 24) _mask(source, mask, output, offset, length);
			else websocketMask(source, mask, output, offset, length);
		};
		module.exports.unmask = function(buffer, mask) {
			if (buffer.length < 24) _unmask(buffer, mask);
			else websocketUnmask(buffer, mask);
		};
	} else if (!process.env.WS_NO_BUFFER_UTIL) try {
		const bufferUtil = (init___vite_optional_peer_dep_bufferutil_ws(), __requireESM(__vite_optional_peer_dep_bufferutil_ws_exports));
		module.exports.mask = function(source, mask, output, offset, length) {
			if (length < 48) _mask(source, mask, output, offset, length);
			else bufferUtil.mask(source, mask, output, offset, length);
		};
		module.exports.unmask = function(buffer, mask) {
			if (buffer.length < 32) _unmask(buffer, mask);
			else bufferUtil.unmask(buffer, mask);
		};
	} catch (e) {}
}));
// node_modules/ws/lib/limiter.js
var require_limiter = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var kDone = Symbol("kDone");
	var kRun = Symbol("kRun");
	/**
	* A very simple job queue with adjustable concurrency. Adapted from
	* https://github.com/STRML/async-limiter
	*/
	var Limiter = class {
		/**
		* Creates a new `Limiter`.
		*
		* @param {Number} [concurrency=Infinity] The maximum number of jobs allowed
		*     to run concurrently
		*/
		constructor(concurrency) {
			this[kDone] = () => {
				this.pending--;
				this[kRun]();
			};
			this.concurrency = concurrency || 1e400;
			this.jobs = [];
			this.pending = 0;
		}
		/**
		* Adds a job to the queue.
		*
		* @param {Function} job The job to run
		* @public
		*/
		add(job) {
			this.jobs.push(job);
			this[kRun]();
		}
		/**
		* Removes a job from the queue and runs it if possible.
		*
		* @private
		*/
		[kRun]() {
			if (this.pending === this.concurrency) return;
			if (this.jobs.length) {
				const job = this.jobs.shift();
				this.pending++;
				job(this[kDone]);
			}
		}
	};
	module.exports = Limiter;
}));
// node_modules/ws/lib/permessage-deflate.js
var require_permessage_deflate = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var zlib = __require("zlib");
	var bufferUtil = require_buffer_util();
	var Limiter = require_limiter();
	var { kStatusCode, NOOP } = require_constants();
	var FastBuffer = Buffer[Symbol.species];
	var TRAILER = Buffer.from([
		0,
		0,
		255,
		255
	]);
	var kPerMessageDeflate = Symbol("permessage-deflate");
	var kTotalLength = Symbol("total-length");
	var kCallback = Symbol("callback");
	var kBuffers = Symbol("buffers");
	var windowBitsRegex = /^(?:[89]|1[0-5])$/;
	var zlibLimiter;
	/**
	* permessage-deflate implementation.
	*/
	var PerMessageDeflate = class {
		/**
		* Creates a PerMessageDeflate instance.
		*
		* @param {Object} [options] Configuration options
		* @param {(Boolean|Number)} [options.clientMaxWindowBits] Advertise support
		*     for, or request, a custom client window size
		* @param {Boolean} [options.clientNoContextTakeover=false] Advertise/
		*     acknowledge disabling of client context takeover
		* @param {Number} [options.concurrencyLimit=10] The number of concurrent
		*     calls to zlib
		* @param {Boolean} [options.isServer=false] Create the instance in either
		*     server or client mode
		* @param {Number} [options.maxPayload=0] The maximum allowed message length
		* @param {(Boolean|Number)} [options.serverMaxWindowBits] Request/confirm the
		*     use of a custom server window size
		* @param {Boolean} [options.serverNoContextTakeover=false] Request/accept
		*     disabling of server context takeover
		* @param {Number} [options.threshold=1024] Size (in bytes) below which
		*     messages should not be compressed if context takeover is disabled
		* @param {Object} [options.zlibDeflateOptions] Options to pass to zlib on
		*     deflate
		* @param {Object} [options.zlibInflateOptions] Options to pass to zlib on
		*     inflate
		*/
		constructor(options) {
			this._options = options || {};
			this._threshold = this._options.threshold !== void 0 ? this._options.threshold : 1024;
			this._maxPayload = this._options.maxPayload | 0;
			this._isServer = !!this._options.isServer;
			this._deflate = null;
			this._inflate = null;
			this.params = null;
			if (!zlibLimiter) zlibLimiter = new Limiter(this._options.concurrencyLimit !== void 0 ? this._options.concurrencyLimit : 10);
		}
		/**
		* @type {String}
		*/
		static get extensionName() {
			return "permessage-deflate";
		}
		/**
		* Create an extension negotiation offer.
		*
		* @return {Object} Extension parameters
		* @public
		*/
		offer() {
			const params = {};
			if (this._options.serverNoContextTakeover) params.server_no_context_takeover = true;
			if (this._options.clientNoContextTakeover) params.client_no_context_takeover = true;
			if (this._options.serverMaxWindowBits) params.server_max_window_bits = this._options.serverMaxWindowBits;
			if (this._options.clientMaxWindowBits) params.client_max_window_bits = this._options.clientMaxWindowBits;
			else if (this._options.clientMaxWindowBits == null) params.client_max_window_bits = true;
			return params;
		}
		/**
		* Accept an extension negotiation offer/response.
		*
		* @param {Array} configurations The extension negotiation offers/response
		* @return {Object} Accepted configuration
		* @public
		*/
		accept(configurations) {
			configurations = this.normalizeParams(configurations);
			this.params = this._isServer ? this.acceptAsServer(configurations) : this.acceptAsClient(configurations);
			return this.params;
		}
		/**
		* Releases all resources used by the extension.
		*
		* @public
		*/
		cleanup() {
			if (this._inflate) {
				this._inflate.close();
				this._inflate = null;
			}
			if (this._deflate) {
				const callback = this._deflate[kCallback];
				this._deflate.close();
				this._deflate = null;
				if (callback) callback(/* @__PURE__ */ new Error("The deflate stream was closed while data was being processed"));
			}
		}
		/**
		*  Accept an extension negotiation offer.
		*
		* @param {Array} offers The extension negotiation offers
		* @return {Object} Accepted configuration
		* @private
		*/
		acceptAsServer(offers) {
			const opts = this._options;
			const accepted = offers.find((params) => {
				if (opts.serverNoContextTakeover === false && params.server_no_context_takeover || params.server_max_window_bits && (opts.serverMaxWindowBits === false || typeof opts.serverMaxWindowBits === "number" && opts.serverMaxWindowBits > params.server_max_window_bits) || typeof opts.clientMaxWindowBits === "number" && (typeof params.client_max_window_bits === "number" ? opts.clientMaxWindowBits > params.client_max_window_bits : !params.client_max_window_bits)) return false;
				return true;
			});
			if (!accepted) throw new Error("None of the extension offers can be accepted");
			if (opts.serverNoContextTakeover) accepted.server_no_context_takeover = true;
			if (opts.clientNoContextTakeover) accepted.client_no_context_takeover = true;
			if (typeof opts.serverMaxWindowBits === "number") accepted.server_max_window_bits = opts.serverMaxWindowBits;
			if (typeof opts.clientMaxWindowBits === "number") accepted.client_max_window_bits = opts.clientMaxWindowBits;
			else if (accepted.client_max_window_bits === true || opts.clientMaxWindowBits === false) delete accepted.client_max_window_bits;
			return accepted;
		}
		/**
		* Accept the extension negotiation response.
		*
		* @param {Array} response The extension negotiation response
		* @return {Object} Accepted configuration
		* @private
		*/
		acceptAsClient(response) {
			if (response.length > 1) throw new Error("Multiple extension negotiation responses");
			const params = response[0];
			if (!params.client_no_context_takeover) {
				if (this._options.clientNoContextTakeover) params.client_no_context_takeover = true;
			} else if (this._options.clientNoContextTakeover === false) throw new Error("Unexpected parameter \"client_no_context_takeover\"");
			if (this._options.serverNoContextTakeover && !params.server_no_context_takeover) throw new Error("Missing parameter \"server_no_context_takeover\"");
			if (!params.client_max_window_bits) {
				if (typeof this._options.clientMaxWindowBits === "number") params.client_max_window_bits = this._options.clientMaxWindowBits;
			} else if (this._options.clientMaxWindowBits === false || typeof this._options.clientMaxWindowBits === "number" && params.client_max_window_bits > this._options.clientMaxWindowBits) throw new Error("Unexpected or invalid parameter \"client_max_window_bits\"");
			if (typeof this._options.serverMaxWindowBits === "number" && (!params.server_max_window_bits || params.server_max_window_bits > this._options.serverMaxWindowBits)) throw new Error("Missing or invalid parameter \"server_max_window_bits\"");
			return params;
		}
		/**
		* Normalize parameters.
		*
		* @param {Array} configurations The extension negotiation offers/response
		* @return {Array} The offers/response with normalized parameters
		* @private
		*/
		normalizeParams(configurations) {
			configurations.forEach((params) => {
				Object.keys(params).forEach((key) => {
					let value = params[key];
					if (value.length > 1) throw new Error(`Parameter "${key}" must have only a single value`);
					value = value[0];
					if (key === "client_max_window_bits") {
						if (value !== true) {
							if (!windowBitsRegex.test(value)) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
							value = +value;
						} else if (!this._isServer) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
					} else if (key === "server_max_window_bits") {
						if (!windowBitsRegex.test(value)) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
						value = +value;
					} else if (key === "client_no_context_takeover" || key === "server_no_context_takeover") {
						if (value !== true) throw new TypeError(`Invalid value for parameter "${key}": ${value}`);
					} else throw new Error(`Unknown parameter "${key}"`);
					params[key] = value;
				});
			});
			return configurations;
		}
		/**
		* Decompress data. Concurrency limited.
		*
		* @param {Buffer} data Compressed data
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @public
		*/
		decompress(data, fin, callback) {
			zlibLimiter.add((done) => {
				this._decompress(data, fin, (err, result) => {
					done();
					callback(err, result);
				});
			});
		}
		/**
		* Compress data. Concurrency limited.
		*
		* @param {(Buffer|String)} data Data to compress
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @public
		*/
		compress(data, fin, callback) {
			zlibLimiter.add((done) => {
				this._compress(data, fin, (err, result) => {
					done();
					callback(err, result);
				});
			});
		}
		/**
		* Decompress data.
		*
		* @param {Buffer} data Compressed data
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @private
		*/
		_decompress(data, fin, callback) {
			const endpoint = this._isServer ? "client" : "server";
			if (!this._inflate) {
				const key = `${endpoint}_max_window_bits`;
				const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
				this._inflate = zlib.createInflateRaw({
					...this._options.zlibInflateOptions,
					windowBits
				});
				this._inflate[kPerMessageDeflate] = this;
				this._inflate[kTotalLength] = 0;
				this._inflate[kBuffers] = [];
				this._inflate.on("error", inflateOnError);
				this._inflate.on("data", inflateOnData);
			}
			this._inflate[kCallback] = callback;
			this._inflate.write(data);
			if (fin) this._inflate.write(TRAILER);
			this._inflate.flush(() => {
				if (!this._inflate) return;
				const data = (fin ? bufferUtil.concat : bufferUtil.concatSlow)(this._inflate[kBuffers], this._inflate[kTotalLength]);
				if (this._inflate._readableState.endEmitted) {
					this._inflate.close();
					this._inflate = null;
				} else {
					this._inflate[kTotalLength] = 0;
					this._inflate[kBuffers] = [];
					if (fin && this.params[`${endpoint}_no_context_takeover`]) this._inflate.reset();
				}
				callback(null, data);
			});
		}
		/**
		* Compress data.
		*
		* @param {(Buffer|String)} data Data to compress
		* @param {Boolean} fin Specifies whether or not this is the last fragment
		* @param {Function} callback Callback
		* @private
		*/
		_compress(data, fin, callback) {
			const endpoint = this._isServer ? "server" : "client";
			if (!this._deflate) {
				const key = `${endpoint}_max_window_bits`;
				const windowBits = typeof this.params[key] !== "number" ? zlib.Z_DEFAULT_WINDOWBITS : this.params[key];
				this._deflate = zlib.createDeflateRaw({
					...this._options.zlibDeflateOptions,
					windowBits
				});
				this._deflate[kTotalLength] = 0;
				this._deflate[kBuffers] = [];
				this._deflate.on("data", deflateOnData);
			}
			this._deflate[kCallback] = callback;
			this._deflate.write(data);
			this._deflate.flush(zlib.Z_SYNC_FLUSH, () => {
				if (!this._deflate) return;
				let data = bufferUtil.concat(this._deflate[kBuffers], this._deflate[kTotalLength]);
				if (fin) data = new FastBuffer(data.buffer, data.byteOffset, data.length - 4);
				this._deflate[kCallback] = null;
				this._deflate[kTotalLength] = 0;
				this._deflate[kBuffers] = [];
				if (fin && this.params[`${endpoint}_no_context_takeover`]) this._deflate.reset();
				callback(null, data);
			});
		}
	};
	module.exports = PerMessageDeflate;
	/**
	* The listener of the `zlib.DeflateRaw` stream `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function deflateOnData(chunk) {
		this[kBuffers].push(chunk);
		this[kTotalLength] += chunk.length;
	}
	/**
	* The listener of the `zlib.InflateRaw` stream `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function inflateOnData(chunk) {
		this[kTotalLength] += chunk.length;
		if (this[kPerMessageDeflate]._maxPayload < 1 || this[kTotalLength] <= this[kPerMessageDeflate]._maxPayload) {
			this[kBuffers].push(chunk);
			return;
		}
		this.removeListener("data", inflateOnData);
		this.removeListener("error", inflateOnError);
		this.on("error", NOOP);
		this.close();
		this[kPerMessageDeflate]._inflate = null;
		const err = /* @__PURE__ */ new RangeError("Max payload size exceeded");
		err.code = "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH";
		err[kStatusCode] = 1009;
		this[kCallback](err);
	}
	/**
	* The listener of the `zlib.InflateRaw` stream `'error'` event.
	*
	* @param {Error} err The emitted error
	* @private
	*/
	function inflateOnError(err) {
		this[kPerMessageDeflate]._inflate = null;
		err[kStatusCode] = 1007;
		this[kCallback](err);
	}
}));
// __vite-optional-peer-dep:utf-8-validate:ws
var __vite_optional_peer_dep_utf_8_validate_ws_exports = /* @__PURE__ */ __exportAll({ default: () => __vite_optional_peer_dep_utf_8_validate_ws_default });
var __vite_optional_peer_dep_utf_8_validate_ws_default;
var init___vite_optional_peer_dep_utf_8_validate_ws = __esmMin((() => {
	__vite_optional_peer_dep_utf_8_validate_ws_default = {};
	throw new Error(`Could not resolve "utf-8-validate" imported by "ws". Is it installed?`);
}));
// node_modules/ws/lib/validation.js
var require_validation = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { isUtf8 } = __require("buffer");
	var { hasBlob } = require_constants();
	/**
	* Checks if a status code is allowed in a close frame.
	*
	* @param {Number} code The status code
	* @return {Boolean} `true` if the status code is valid, else `false`
	* @public
	*/
	function isValidStatusCode(code) {
		return code >= 1e3 && code <= 1014 && code !== 1004 && code !== 1005 && code !== 1006 || code >= 3e3 && code <= 4999;
	}
	/**
	* Checks if a given buffer contains only correct UTF-8.
	* Ported from https://www.cl.cam.ac.uk/%7Emgk25/ucs/utf8_check.c by
	* Markus Kuhn.
	*
	* @param {Buffer} buf The buffer to check
	* @return {Boolean} `true` if `buf` contains only correct UTF-8, else `false`
	* @public
	*/
	function _isValidUTF8(buf) {
		const len = buf.length;
		let i = 0;
		while (i < len) if ((buf[i] & 128) === 0) i++;
		else if ((buf[i] & 224) === 192) {
			if (i + 1 === len || (buf[i + 1] & 192) !== 128 || (buf[i] & 254) === 192) return false;
			i += 2;
		} else if ((buf[i] & 240) === 224) {
			if (i + 2 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || buf[i] === 224 && (buf[i + 1] & 224) === 128 || buf[i] === 237 && (buf[i + 1] & 224) === 160) return false;
			i += 3;
		} else if ((buf[i] & 248) === 240) {
			if (i + 3 >= len || (buf[i + 1] & 192) !== 128 || (buf[i + 2] & 192) !== 128 || (buf[i + 3] & 192) !== 128 || buf[i] === 240 && (buf[i + 1] & 240) === 128 || buf[i] === 244 && buf[i + 1] > 143 || buf[i] > 244) return false;
			i += 4;
		} else return false;
		return true;
	}
	/**
	* Determines whether a value is a `Blob`.
	*
	* @param {*} value The value to be tested
	* @return {Boolean} `true` if `value` is a `Blob`, else `false`
	* @private
	*/
	function isBlob(value) {
		return hasBlob && typeof value === "object" && typeof value.arrayBuffer === "function" && typeof value.type === "string" && typeof value.stream === "function" && (value[Symbol.toStringTag] === "Blob" || value[Symbol.toStringTag] === "File");
	}
	module.exports = {
		isBlob,
		isValidStatusCode,
		isValidUTF8: _isValidUTF8,
		tokenChars: [
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			1,
			0,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			1,
			1,
			0,
			1,
			1,
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			0,
			0,
			0,
			0,
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			0,
			0,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			1,
			0,
			1,
			0,
			1,
			0
		]
	};
	/* istanbul ignore else */
	if (isUtf8) module.exports.isValidUTF8 = function(buf) {
		return buf.length < 24 ? _isValidUTF8(buf) : isUtf8(buf);
	};
	else if (!process.env.WS_NO_UTF_8_VALIDATE) try {
		const isValidUTF8 = (init___vite_optional_peer_dep_utf_8_validate_ws(), __requireESM(__vite_optional_peer_dep_utf_8_validate_ws_exports));
		module.exports.isValidUTF8 = function(buf) {
			return buf.length < 32 ? _isValidUTF8(buf) : isValidUTF8(buf);
		};
	} catch (e) {}
}));
// node_modules/ws/lib/receiver.js
var require_receiver = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { Writable } = __require("stream");
	var PerMessageDeflate = require_permessage_deflate();
	var { BINARY_TYPES, EMPTY_BUFFER, kStatusCode, kWebSocket } = require_constants();
	var { concat, toArrayBuffer, unmask } = require_buffer_util();
	var { isValidStatusCode, isValidUTF8 } = require_validation();
	var FastBuffer = Buffer[Symbol.species];
	var GET_INFO = 0;
	var GET_PAYLOAD_LENGTH_16 = 1;
	var GET_PAYLOAD_LENGTH_64 = 2;
	var GET_MASK = 3;
	var GET_DATA = 4;
	var INFLATING = 5;
	var DEFER_EVENT = 6;
	/**
	* HyBi Receiver implementation.
	*
	* @extends Writable
	*/
	var Receiver = class extends Writable {
		/**
		* Creates a Receiver instance.
		*
		* @param {Object} [options] Options object
		* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
		*     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
		*     multiple times in the same tick
		* @param {String} [options.binaryType=nodebuffer] The type for binary data
		* @param {Object} [options.extensions] An object containing the negotiated
		*     extensions
		* @param {Boolean} [options.isServer=false] Specifies whether to operate in
		*     client or server mode
		* @param {Number} [options.maxBufferedChunks=0] The maximum number of
		*     buffered data chunks
		* @param {Number} [options.maxFragments=0] The maximum number of message
		*     fragments
		* @param {Number} [options.maxPayload=0] The maximum allowed message length
		* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
		*     not to skip UTF-8 validation for text and close messages
		*/
		constructor(options = {}) {
			super();
			this._allowSynchronousEvents = options.allowSynchronousEvents !== void 0 ? options.allowSynchronousEvents : true;
			this._binaryType = options.binaryType || BINARY_TYPES[0];
			this._extensions = options.extensions || {};
			this._isServer = !!options.isServer;
			this._maxBufferedChunks = options.maxBufferedChunks | 0;
			this._maxFragments = options.maxFragments | 0;
			this._maxPayload = options.maxPayload | 0;
			this._skipUTF8Validation = !!options.skipUTF8Validation;
			this[kWebSocket] = void 0;
			this._bufferedBytes = 0;
			this._buffers = [];
			this._headIndex = 0;
			this._compressed = false;
			this._payloadLength = 0;
			this._mask = void 0;
			this._fragmented = 0;
			this._masked = false;
			this._fin = false;
			this._opcode = 0;
			this._totalPayloadLength = 0;
			this._messageLength = 0;
			this._numFragments = 0;
			this._fragments = [];
			this._errored = false;
			this._loop = false;
			this._state = GET_INFO;
		}
		/**
		* Implements `Writable.prototype._write()`.
		*
		* @param {Buffer} chunk The chunk of data to write
		* @param {String} encoding The character encoding of `chunk`
		* @param {Function} cb Callback
		* @private
		*/
		_write(chunk, encoding, cb) {
			if (this._errored || this._opcode === 8 && this._state === GET_INFO) {
				cb();
				return;
			}
			if (this._maxBufferedChunks > 0 && this._buffers.length >= this._maxBufferedChunks) {
				cb(this.createError(RangeError, "Too many buffered chunks", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS"));
				return;
			}
			this._bufferedBytes += chunk.length;
			this._buffers.push(chunk);
			this.startLoop(cb);
		}
		/**
		* Consumes `n` bytes from the buffered data.
		*
		* @param {Number} n The number of bytes to consume
		* @return {Buffer} The consumed bytes
		* @private
		*/
		consume(n) {
			this._bufferedBytes -= n;
			const head = this._buffers[this._headIndex];
			if (n === head.length) {
				this._headIndex++;
				if (!this._fin && !this._compressed && this._state === GET_DATA && head.length !== head.buffer.byteLength) {
					const dst = Buffer.allocUnsafeSlow(n);
					dst.set(head);
					return dst;
				}
				return head;
			}
			if (n < head.length) {
				this._buffers[this._headIndex] = new FastBuffer(head.buffer, head.byteOffset + n, head.length - n);
				if (!this._fin && !this._compressed && this._state === GET_DATA) {
					const dst = Buffer.allocUnsafeSlow(n);
					dst.set(new Uint8Array(head.buffer, head.byteOffset, n));
					return dst;
				}
				return new FastBuffer(head.buffer, head.byteOffset, n);
			}
			let dst;
			if (!this._fin && !this._compressed && this._state === GET_DATA) dst = Buffer.allocUnsafeSlow(n);
			else dst = Buffer.allocUnsafe(n);
			do {
				const buf = this._buffers[this._headIndex];
				const offset = dst.length - n;
				if (n >= buf.length) {
					dst.set(buf, offset);
					this._headIndex++;
				} else {
					dst.set(new Uint8Array(buf.buffer, buf.byteOffset, n), offset);
					this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + n, buf.length - n);
				}
				n -= buf.length;
			} while (n > 0);
			return dst;
		}
		/**
		* Flushes already consumed buffers.
		*
		* @private
		*/
		flushConsumedBuffers() {
			if (this._headIndex === 0) return;
			this._buffers.splice(0, this._headIndex);
			this._headIndex = 0;
		}
		/**
		* Starts the parsing loop.
		*
		* @param {Function} cb Callback
		* @private
		*/
		startLoop(cb) {
			this._loop = true;
			do
				switch (this._state) {
					case GET_INFO:
						this.getInfo(cb);
						break;
					case GET_PAYLOAD_LENGTH_16:
						this.getPayloadLength16(cb);
						break;
					case GET_PAYLOAD_LENGTH_64:
						this.getPayloadLength64(cb);
						break;
					case GET_MASK:
						this.getMask();
						break;
					case GET_DATA:
						this.getData(cb);
						break;
					case INFLATING:
					case DEFER_EVENT:
						this.flushConsumedBuffers();
						this._loop = false;
						return;
				}
			while (this._loop);
			this.flushConsumedBuffers();
			if (!this._errored) cb();
		}
		/**
		* Reads the first two bytes of a frame.
		*
		* @param {Function} cb Callback
		* @private
		*/
		getInfo(cb) {
			if (this._bufferedBytes < 2) {
				this._loop = false;
				return;
			}
			let buf = this._buffers[this._headIndex];
			if (buf.length > 2) {
				this._bufferedBytes -= 2;
				this._buffers[this._headIndex] = new FastBuffer(buf.buffer, buf.byteOffset + 2, buf.length - 2);
			} else buf = this.consume(2);
			if ((buf[0] & 48) !== 0) {
				cb(this.createError(RangeError, "RSV2 and RSV3 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_2_3"));
				return;
			}
			const compressed = (buf[0] & 64) === 64;
			if (compressed && !this._extensions[PerMessageDeflate.extensionName]) {
				cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
				return;
			}
			this._fin = (buf[0] & 128) === 128;
			this._opcode = buf[0] & 15;
			this._payloadLength = buf[1] & 127;
			if (this._opcode === 0) {
				if (compressed) {
					cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
					return;
				}
				if (!this._fragmented) {
					cb(this.createError(RangeError, "invalid opcode 0", true, 1002, "WS_ERR_INVALID_OPCODE"));
					return;
				}
				this._opcode = this._fragmented;
			} else if (this._opcode === 1 || this._opcode === 2) {
				if (this._fragmented) {
					cb(this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE"));
					return;
				}
				this._compressed = compressed;
			} else if (this._opcode > 7 && this._opcode < 11) {
				if (!this._fin) {
					cb(this.createError(RangeError, "FIN must be set", true, 1002, "WS_ERR_EXPECTED_FIN"));
					return;
				}
				if (compressed) {
					cb(this.createError(RangeError, "RSV1 must be clear", true, 1002, "WS_ERR_UNEXPECTED_RSV_1"));
					return;
				}
				if (this._payloadLength > 125 || this._opcode === 8 && this._payloadLength === 1) {
					cb(this.createError(RangeError, `invalid payload length ${this._payloadLength}`, true, 1002, "WS_ERR_INVALID_CONTROL_PAYLOAD_LENGTH"));
					return;
				}
			} else {
				cb(this.createError(RangeError, `invalid opcode ${this._opcode}`, true, 1002, "WS_ERR_INVALID_OPCODE"));
				return;
			}
			if (!this._fin && !this._fragmented) this._fragmented = this._opcode;
			this._masked = (buf[1] & 128) === 128;
			if (this._isServer) {
				if (!this._masked) {
					cb(this.createError(RangeError, "MASK must be set", true, 1002, "WS_ERR_EXPECTED_MASK"));
					return;
				}
			} else if (this._masked) {
				cb(this.createError(RangeError, "MASK must be clear", true, 1002, "WS_ERR_UNEXPECTED_MASK"));
				return;
			}
			if (this._payloadLength === 126) this._state = GET_PAYLOAD_LENGTH_16;
			else if (this._payloadLength === 127) this._state = GET_PAYLOAD_LENGTH_64;
			else this.haveLength(cb);
		}
		/**
		* Gets extended payload length (7+16).
		*
		* @param {Function} cb Callback
		* @private
		*/
		getPayloadLength16(cb) {
			if (this._bufferedBytes < 2) {
				this._loop = false;
				return;
			}
			this._payloadLength = this.consume(2).readUInt16BE(0);
			this.haveLength(cb);
		}
		/**
		* Gets extended payload length (7+64).
		*
		* @param {Function} cb Callback
		* @private
		*/
		getPayloadLength64(cb) {
			if (this._bufferedBytes < 8) {
				this._loop = false;
				return;
			}
			const buf = this.consume(8);
			const num = buf.readUInt32BE(0);
			if (num > Math.pow(2, 21) - 1) {
				cb(this.createError(RangeError, "Unsupported WebSocket frame: payload length > 2^53 - 1", false, 1009, "WS_ERR_UNSUPPORTED_DATA_PAYLOAD_LENGTH"));
				return;
			}
			this._payloadLength = num * Math.pow(2, 32) + buf.readUInt32BE(4);
			this.haveLength(cb);
		}
		/**
		* Payload length has been read.
		*
		* @param {Function} cb Callback
		* @private
		*/
		haveLength(cb) {
			if (this._payloadLength && this._opcode < 8) {
				this._totalPayloadLength += this._payloadLength;
				if (this._totalPayloadLength > this._maxPayload && this._maxPayload > 0) {
					cb(this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"));
					return;
				}
			}
			if (this._masked) this._state = GET_MASK;
			else this._state = GET_DATA;
		}
		/**
		* Reads mask bytes.
		*
		* @private
		*/
		getMask() {
			if (this._bufferedBytes < 4) {
				this._loop = false;
				return;
			}
			this._mask = this.consume(4);
			this._state = GET_DATA;
		}
		/**
		* Reads data bytes.
		*
		* @param {Function} cb Callback
		* @private
		*/
		getData(cb) {
			let data = EMPTY_BUFFER;
			if (this._payloadLength) {
				if (this._bufferedBytes < this._payloadLength) {
					this._loop = false;
					return;
				}
				data = this.consume(this._payloadLength);
				if (this._masked && (this._mask[0] | this._mask[1] | this._mask[2] | this._mask[3]) !== 0) unmask(data, this._mask);
			}
			this._mask = void 0;
			if (this._opcode > 7) {
				this.controlMessage(data, cb);
				return;
			}
			if (this._maxFragments > 0 && ++this._numFragments > this._maxFragments) {
				cb(this.createError(RangeError, "Too many message fragments", false, 1008, "WS_ERR_TOO_MANY_BUFFERED_PARTS"));
				return;
			}
			if (this._compressed) {
				this._state = INFLATING;
				this.decompress(data, cb);
				return;
			}
			if (data.length) {
				this._messageLength = this._totalPayloadLength;
				this._fragments.push(data);
			}
			this.dataMessage(cb);
		}
		/**
		* Decompresses data.
		*
		* @param {Buffer} data Compressed data
		* @param {Function} cb Callback
		* @private
		*/
		decompress(data, cb) {
			this._extensions[PerMessageDeflate.extensionName].decompress(data, this._fin, (err, buf) => {
				if (err) return cb(err);
				if (buf.length) {
					this._messageLength += buf.length;
					if (this._messageLength > this._maxPayload && this._maxPayload > 0) {
						cb(this.createError(RangeError, "Max payload size exceeded", false, 1009, "WS_ERR_UNSUPPORTED_MESSAGE_LENGTH"));
						return;
					}
					this._fragments.push(buf);
				}
				this.dataMessage(cb);
				if (this._state === GET_INFO) this.startLoop(cb);
			});
		}
		/**
		* Handles a data message.
		*
		* @param {Function} cb Callback
		* @private
		*/
		dataMessage(cb) {
			if (!this._fin) {
				this._state = GET_INFO;
				return;
			}
			const messageLength = this._messageLength;
			const fragments = this._fragments;
			this._totalPayloadLength = 0;
			this._messageLength = 0;
			this._fragmented = 0;
			this._numFragments = 0;
			this._fragments = [];
			if (this._opcode === 2) {
				let data;
				if (this._binaryType === "nodebuffer") data = concat(fragments, messageLength);
				else if (this._binaryType === "arraybuffer") data = toArrayBuffer(concat(fragments, messageLength));
				else if (this._binaryType === "blob") data = new Blob(fragments);
				else data = fragments;
				if (this._allowSynchronousEvents) {
					this.emit("message", data, true);
					this._state = GET_INFO;
				} else {
					this._state = DEFER_EVENT;
					setImmediate(() => {
						this.emit("message", data, true);
						this._state = GET_INFO;
						this.startLoop(cb);
					});
				}
			} else {
				const buf = concat(fragments, messageLength);
				if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
					cb(this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8"));
					return;
				}
				if (this._state === INFLATING || this._allowSynchronousEvents) {
					this.emit("message", buf, false);
					this._state = GET_INFO;
				} else {
					this._state = DEFER_EVENT;
					setImmediate(() => {
						this.emit("message", buf, false);
						this._state = GET_INFO;
						this.startLoop(cb);
					});
				}
			}
		}
		/**
		* Handles a control message.
		*
		* @param {Buffer} data Data to handle
		* @return {(Error|RangeError|undefined)} A possible error
		* @private
		*/
		controlMessage(data, cb) {
			if (this._opcode === 8) {
				if (data.length === 0) {
					this._loop = false;
					this.emit("conclude", 1005, EMPTY_BUFFER);
					this.end();
				} else {
					const code = data.readUInt16BE(0);
					if (!isValidStatusCode(code)) {
						cb(this.createError(RangeError, `invalid status code ${code}`, true, 1002, "WS_ERR_INVALID_CLOSE_CODE"));
						return;
					}
					const buf = new FastBuffer(data.buffer, data.byteOffset + 2, data.length - 2);
					if (!this._skipUTF8Validation && !isValidUTF8(buf)) {
						cb(this.createError(Error, "invalid UTF-8 sequence", true, 1007, "WS_ERR_INVALID_UTF8"));
						return;
					}
					this._loop = false;
					this.emit("conclude", code, buf);
					this.end();
				}
				this._state = GET_INFO;
				return;
			}
			if (this._allowSynchronousEvents) {
				this.emit(this._opcode === 9 ? "ping" : "pong", data);
				this._state = GET_INFO;
			} else {
				this._state = DEFER_EVENT;
				setImmediate(() => {
					this.emit(this._opcode === 9 ? "ping" : "pong", data);
					this._state = GET_INFO;
					this.startLoop(cb);
				});
			}
		}
		/**
		* Builds an error object.
		*
		* @param {function(new:Error|RangeError)} ErrorCtor The error constructor
		* @param {String} message The error message
		* @param {Boolean} prefix Specifies whether or not to add a default prefix to
		*     `message`
		* @param {Number} statusCode The status code
		* @param {String} errorCode The exposed error code
		* @return {(Error|RangeError)} The error
		* @private
		*/
		createError(ErrorCtor, message, prefix, statusCode, errorCode) {
			this._loop = false;
			this._errored = true;
			const err = new ErrorCtor(prefix ? `Invalid WebSocket frame: ${message}` : message);
			Error.captureStackTrace(err, this.createError);
			err.code = errorCode;
			err[kStatusCode] = statusCode;
			return err;
		}
	};
	module.exports = Receiver;
}));
// node_modules/ws/lib/sender.js
var require_sender = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { Duplex } = __require("stream");
	var { randomFillSync } = __require("crypto");
	var { types: { isUint8Array } } = __require("util");
	var PerMessageDeflate = require_permessage_deflate();
	var { EMPTY_BUFFER, kWebSocket, NOOP } = require_constants();
	var { isBlob, isValidStatusCode } = require_validation();
	var { mask: applyMask, toBuffer } = require_buffer_util();
	var kByteLength = Symbol("kByteLength");
	var maskBuffer = Buffer.alloc(4);
	var RANDOM_POOL_SIZE = 8192;
	var randomPool;
	var randomPoolPointer = RANDOM_POOL_SIZE;
	var DEFAULT = 0;
	var DEFLATING = 1;
	var GET_BLOB_DATA = 2;
	module.exports = class Sender {
		/**
		* Creates a Sender instance.
		*
		* @param {Duplex} socket The connection socket
		* @param {Object} [extensions] An object containing the negotiated extensions
		* @param {Function} [generateMask] The function used to generate the masking
		*     key
		*/
		constructor(socket, extensions, generateMask) {
			this._extensions = extensions || {};
			if (generateMask) {
				this._generateMask = generateMask;
				this._maskBuffer = Buffer.alloc(4);
			}
			this._socket = socket;
			this._firstFragment = true;
			this._compress = false;
			this._bufferedBytes = 0;
			this._queue = [];
			this._state = DEFAULT;
			this.onerror = NOOP;
			this[kWebSocket] = void 0;
		}
		/**
		* Frames a piece of data according to the HyBi WebSocket protocol.
		*
		* @param {(Buffer|String)} data The data to frame
		* @param {Object} options Options object
		* @param {Boolean} [options.fin=false] Specifies whether or not to set the
		*     FIN bit
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Buffer} [options.maskBuffer] The buffer used to store the masking
		*     key
		* @param {Number} options.opcode The opcode
		* @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
		*     modified
		* @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
		*     RSV1 bit
		* @return {(Buffer|String)[]} The framed data
		* @public
		*/
		static frame(data, options) {
			let mask;
			let merge = false;
			let offset = 2;
			let skipMasking = false;
			if (options.mask) {
				mask = options.maskBuffer || maskBuffer;
				if (options.generateMask) options.generateMask(mask);
				else {
					if (randomPoolPointer === RANDOM_POOL_SIZE) {
						/* istanbul ignore else  */
						if (randomPool === void 0) randomPool = Buffer.alloc(RANDOM_POOL_SIZE);
						randomFillSync(randomPool, 0, RANDOM_POOL_SIZE);
						randomPoolPointer = 0;
					}
					mask[0] = randomPool[randomPoolPointer++];
					mask[1] = randomPool[randomPoolPointer++];
					mask[2] = randomPool[randomPoolPointer++];
					mask[3] = randomPool[randomPoolPointer++];
				}
				skipMasking = (mask[0] | mask[1] | mask[2] | mask[3]) === 0;
				offset = 6;
			}
			let dataLength;
			if (typeof data === "string") {
				if ((!options.mask || skipMasking) && options[kByteLength] !== void 0) dataLength = options[kByteLength];
				else {
					data = Buffer.from(data);
					dataLength = data.length;
				}
			} else {
				dataLength = data.length;
				merge = options.mask && options.readOnly && !skipMasking;
			}
			let payloadLength = dataLength;
			if (dataLength >= 65536) {
				offset += 8;
				payloadLength = 127;
			} else if (dataLength > 125) {
				offset += 2;
				payloadLength = 126;
			}
			const target = Buffer.allocUnsafe(merge ? dataLength + offset : offset);
			target[0] = options.fin ? options.opcode | 128 : options.opcode;
			if (options.rsv1) target[0] |= 64;
			target[1] = payloadLength;
			if (payloadLength === 126) target.writeUInt16BE(dataLength, 2);
			else if (payloadLength === 127) {
				target[2] = target[3] = 0;
				target.writeUIntBE(dataLength, 4, 6);
			}
			if (!options.mask) return dataLength ? [target, data] : [target];
			target[1] |= 128;
			target[offset - 4] = mask[0];
			target[offset - 3] = mask[1];
			target[offset - 2] = mask[2];
			target[offset - 1] = mask[3];
			if (!dataLength) return [target];
			if (skipMasking) return [target, data];
			if (merge) {
				applyMask(data, mask, target, offset, dataLength);
				return [target];
			}
			applyMask(data, mask, data, 0, dataLength);
			return [target, data];
		}
		/**
		* Sends a close message to the other peer.
		*
		* @param {Number} [code] The status code component of the body
		* @param {(String|Buffer)} [data] The message component of the body
		* @param {Boolean} [mask=false] Specifies whether or not to mask the message
		* @param {Function} [cb] Callback
		* @public
		*/
		close(code, data, mask, cb) {
			let buf;
			if (code === void 0) buf = EMPTY_BUFFER;
			else if (typeof code !== "number" || !isValidStatusCode(code)) throw new TypeError("First argument must be a valid error code number");
			else if (data === void 0 || !data.length) {
				buf = Buffer.allocUnsafe(2);
				buf.writeUInt16BE(code, 0);
			} else {
				const length = Buffer.byteLength(data);
				if (length > 123) throw new RangeError("The message must not be greater than 123 bytes");
				buf = Buffer.allocUnsafe(2 + length);
				buf.writeUInt16BE(code, 0);
				if (typeof data === "string") buf.write(data, 2);
				else if (isUint8Array(data)) buf.set(data, 2);
				else throw new TypeError("Second argument must be a string or a Uint8Array");
			}
			const options = {
				[kByteLength]: buf.length,
				fin: true,
				generateMask: this._generateMask,
				mask,
				maskBuffer: this._maskBuffer,
				opcode: 8,
				readOnly: false,
				rsv1: false
			};
			if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				buf,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(buf, options), cb);
		}
		/**
		* Sends a ping message to the other peer.
		*
		* @param {*} data The message to send
		* @param {Boolean} [mask=false] Specifies whether or not to mask `data`
		* @param {Function} [cb] Callback
		* @public
		*/
		ping(data, mask, cb) {
			let byteLength;
			let readOnly;
			if (typeof data === "string") {
				byteLength = Buffer.byteLength(data);
				readOnly = false;
			} else if (isBlob(data)) {
				byteLength = data.size;
				readOnly = false;
			} else {
				data = toBuffer(data);
				byteLength = data.length;
				readOnly = toBuffer.readOnly;
			}
			if (byteLength > 125) throw new RangeError("The data size must not be greater than 125 bytes");
			const options = {
				[kByteLength]: byteLength,
				fin: true,
				generateMask: this._generateMask,
				mask,
				maskBuffer: this._maskBuffer,
				opcode: 9,
				readOnly,
				rsv1: false
			};
			if (isBlob(data)) {
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					false,
					options,
					cb
				]);
				else this.getBlobData(data, false, options, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(data, options), cb);
		}
		/**
		* Sends a pong message to the other peer.
		*
		* @param {*} data The message to send
		* @param {Boolean} [mask=false] Specifies whether or not to mask `data`
		* @param {Function} [cb] Callback
		* @public
		*/
		pong(data, mask, cb) {
			let byteLength;
			let readOnly;
			if (typeof data === "string") {
				byteLength = Buffer.byteLength(data);
				readOnly = false;
			} else if (isBlob(data)) {
				byteLength = data.size;
				readOnly = false;
			} else {
				data = toBuffer(data);
				byteLength = data.length;
				readOnly = toBuffer.readOnly;
			}
			if (byteLength > 125) throw new RangeError("The data size must not be greater than 125 bytes");
			const options = {
				[kByteLength]: byteLength,
				fin: true,
				generateMask: this._generateMask,
				mask,
				maskBuffer: this._maskBuffer,
				opcode: 10,
				readOnly,
				rsv1: false
			};
			if (isBlob(data)) {
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					false,
					options,
					cb
				]);
				else this.getBlobData(data, false, options, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				false,
				options,
				cb
			]);
			else this.sendFrame(Sender.frame(data, options), cb);
		}
		/**
		* Sends a data message to the other peer.
		*
		* @param {*} data The message to send
		* @param {Object} options Options object
		* @param {Boolean} [options.binary=false] Specifies whether `data` is binary
		*     or text
		* @param {Boolean} [options.compress=false] Specifies whether or not to
		*     compress `data`
		* @param {Boolean} [options.fin=false] Specifies whether the fragment is the
		*     last one
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Function} [cb] Callback
		* @public
		*/
		send(data, options, cb) {
			const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
			let opcode = options.binary ? 2 : 1;
			let rsv1 = options.compress;
			let byteLength;
			let readOnly;
			if (typeof data === "string") {
				byteLength = Buffer.byteLength(data);
				readOnly = false;
			} else if (isBlob(data)) {
				byteLength = data.size;
				readOnly = false;
			} else {
				data = toBuffer(data);
				byteLength = data.length;
				readOnly = toBuffer.readOnly;
			}
			if (this._firstFragment) {
				this._firstFragment = false;
				if (rsv1 && perMessageDeflate && perMessageDeflate.params[perMessageDeflate._isServer ? "server_no_context_takeover" : "client_no_context_takeover"]) rsv1 = byteLength >= perMessageDeflate._threshold;
				this._compress = rsv1;
			} else {
				rsv1 = false;
				opcode = 0;
			}
			if (options.fin) this._firstFragment = true;
			const opts = {
				[kByteLength]: byteLength,
				fin: options.fin,
				generateMask: this._generateMask,
				mask: options.mask,
				maskBuffer: this._maskBuffer,
				opcode,
				readOnly,
				rsv1
			};
			if (isBlob(data)) {
				if (this._state !== DEFAULT) this.enqueue([
					this.getBlobData,
					data,
					this._compress,
					opts,
					cb
				]);
				else this.getBlobData(data, this._compress, opts, cb);
			} else if (this._state !== DEFAULT) this.enqueue([
				this.dispatch,
				data,
				this._compress,
				opts,
				cb
			]);
			else this.dispatch(data, this._compress, opts, cb);
		}
		/**
		* Gets the contents of a blob as binary data.
		*
		* @param {Blob} blob The blob
		* @param {Boolean} [compress=false] Specifies whether or not to compress
		*     the data
		* @param {Object} options Options object
		* @param {Boolean} [options.fin=false] Specifies whether or not to set the
		*     FIN bit
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Buffer} [options.maskBuffer] The buffer used to store the masking
		*     key
		* @param {Number} options.opcode The opcode
		* @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
		*     modified
		* @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
		*     RSV1 bit
		* @param {Function} [cb] Callback
		* @private
		*/
		getBlobData(blob, compress, options, cb) {
			this._bufferedBytes += options[kByteLength];
			this._state = GET_BLOB_DATA;
			blob.arrayBuffer().then((arrayBuffer) => {
				if (this._socket.destroyed) {
					const err = /* @__PURE__ */ new Error("The socket was closed while the blob was being read");
					process.nextTick(callCallbacks, this, err, cb);
					return;
				}
				this._bufferedBytes -= options[kByteLength];
				const data = toBuffer(arrayBuffer);
				if (!compress) {
					this._state = DEFAULT;
					this.sendFrame(Sender.frame(data, options), cb);
					this.dequeue();
				} else this.dispatch(data, compress, options, cb);
			}).catch((err) => {
				process.nextTick(onError, this, err, cb);
			});
		}
		/**
		* Dispatches a message.
		*
		* @param {(Buffer|String)} data The message to send
		* @param {Boolean} [compress=false] Specifies whether or not to compress
		*     `data`
		* @param {Object} options Options object
		* @param {Boolean} [options.fin=false] Specifies whether or not to set the
		*     FIN bit
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Boolean} [options.mask=false] Specifies whether or not to mask
		*     `data`
		* @param {Buffer} [options.maskBuffer] The buffer used to store the masking
		*     key
		* @param {Number} options.opcode The opcode
		* @param {Boolean} [options.readOnly=false] Specifies whether `data` can be
		*     modified
		* @param {Boolean} [options.rsv1=false] Specifies whether or not to set the
		*     RSV1 bit
		* @param {Function} [cb] Callback
		* @private
		*/
		dispatch(data, compress, options, cb) {
			if (!compress) {
				this.sendFrame(Sender.frame(data, options), cb);
				return;
			}
			const perMessageDeflate = this._extensions[PerMessageDeflate.extensionName];
			this._bufferedBytes += options[kByteLength];
			this._state = DEFLATING;
			perMessageDeflate.compress(data, options.fin, (_, buf) => {
				if (this._socket.destroyed) {
					const err = /* @__PURE__ */ new Error("The socket was closed while data was being compressed");
					callCallbacks(this, err, cb);
					return;
				}
				this._bufferedBytes -= options[kByteLength];
				this._state = DEFAULT;
				options.readOnly = false;
				this.sendFrame(Sender.frame(buf, options), cb);
				this.dequeue();
			});
		}
		/**
		* Executes queued send operations.
		*
		* @private
		*/
		dequeue() {
			while (this._state === DEFAULT && this._queue.length) {
				const params = this._queue.shift();
				this._bufferedBytes -= params[3][kByteLength];
				Reflect.apply(params[0], this, params.slice(1));
			}
		}
		/**
		* Enqueues a send operation.
		*
		* @param {Array} params Send operation parameters.
		* @private
		*/
		enqueue(params) {
			this._bufferedBytes += params[3][kByteLength];
			this._queue.push(params);
		}
		/**
		* Sends a frame.
		*
		* @param {(Buffer | String)[]} list The frame to send
		* @param {Function} [cb] Callback
		* @private
		*/
		sendFrame(list, cb) {
			if (list.length === 2) {
				this._socket.cork();
				this._socket.write(list[0]);
				this._socket.write(list[1], cb);
				this._socket.uncork();
			} else this._socket.write(list[0], cb);
		}
	};
	/**
	* Calls queued callbacks with an error.
	*
	* @param {Sender} sender The `Sender` instance
	* @param {Error} err The error to call the callbacks with
	* @param {Function} [cb] The first callback
	* @private
	*/
	function callCallbacks(sender, err, cb) {
		if (typeof cb === "function") cb(err);
		for (let i = 0; i < sender._queue.length; i++) {
			const params = sender._queue[i];
			const callback = params[params.length - 1];
			if (typeof callback === "function") callback(err);
		}
	}
	/**
	* Handles a `Sender` error.
	*
	* @param {Sender} sender The `Sender` instance
	* @param {Error} err The error
	* @param {Function} [cb] The first pending callback
	* @private
	*/
	function onError(sender, err, cb) {
		callCallbacks(sender, err, cb);
		sender.onerror(err);
	}
}));
// node_modules/ws/lib/event-target.js
var require_event_target = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { kForOnEventAttribute, kListener } = require_constants();
	var kCode = Symbol("kCode");
	var kData = Symbol("kData");
	var kError = Symbol("kError");
	var kMessage = Symbol("kMessage");
	var kReason = Symbol("kReason");
	var kTarget = Symbol("kTarget");
	var kType = Symbol("kType");
	var kWasClean = Symbol("kWasClean");
	/**
	* Class representing an event.
	*/
	var Event = class {
		/**
		* Create a new `Event`.
		*
		* @param {String} type The name of the event
		* @throws {TypeError} If the `type` argument is not specified
		*/
		constructor(type) {
			this[kTarget] = null;
			this[kType] = type;
		}
		/**
		* @type {*}
		*/
		get target() {
			return this[kTarget];
		}
		/**
		* @type {String}
		*/
		get type() {
			return this[kType];
		}
	};
	Object.defineProperty(Event.prototype, "target", { enumerable: true });
	Object.defineProperty(Event.prototype, "type", { enumerable: true });
	/**
	* Class representing a close event.
	*
	* @extends Event
	*/
	var CloseEvent = class extends Event {
		/**
		* Create a new `CloseEvent`.
		*
		* @param {String} type The name of the event
		* @param {Object} [options] A dictionary object that allows for setting
		*     attributes via object members of the same name
		* @param {Number} [options.code=0] The status code explaining why the
		*     connection was closed
		* @param {String} [options.reason=''] A human-readable string explaining why
		*     the connection was closed
		* @param {Boolean} [options.wasClean=false] Indicates whether or not the
		*     connection was cleanly closed
		*/
		constructor(type, options = {}) {
			super(type);
			this[kCode] = options.code === void 0 ? 0 : options.code;
			this[kReason] = options.reason === void 0 ? "" : options.reason;
			this[kWasClean] = options.wasClean === void 0 ? false : options.wasClean;
		}
		/**
		* @type {Number}
		*/
		get code() {
			return this[kCode];
		}
		/**
		* @type {String}
		*/
		get reason() {
			return this[kReason];
		}
		/**
		* @type {Boolean}
		*/
		get wasClean() {
			return this[kWasClean];
		}
	};
	Object.defineProperty(CloseEvent.prototype, "code", { enumerable: true });
	Object.defineProperty(CloseEvent.prototype, "reason", { enumerable: true });
	Object.defineProperty(CloseEvent.prototype, "wasClean", { enumerable: true });
	/**
	* Class representing an error event.
	*
	* @extends Event
	*/
	var ErrorEvent = class extends Event {
		/**
		* Create a new `ErrorEvent`.
		*
		* @param {String} type The name of the event
		* @param {Object} [options] A dictionary object that allows for setting
		*     attributes via object members of the same name
		* @param {*} [options.error=null] The error that generated this event
		* @param {String} [options.message=''] The error message
		*/
		constructor(type, options = {}) {
			super(type);
			this[kError] = options.error === void 0 ? null : options.error;
			this[kMessage] = options.message === void 0 ? "" : options.message;
		}
		/**
		* @type {*}
		*/
		get error() {
			return this[kError];
		}
		/**
		* @type {String}
		*/
		get message() {
			return this[kMessage];
		}
	};
	Object.defineProperty(ErrorEvent.prototype, "error", { enumerable: true });
	Object.defineProperty(ErrorEvent.prototype, "message", { enumerable: true });
	/**
	* Class representing a message event.
	*
	* @extends Event
	*/
	var MessageEvent = class extends Event {
		/**
		* Create a new `MessageEvent`.
		*
		* @param {String} type The name of the event
		* @param {Object} [options] A dictionary object that allows for setting
		*     attributes via object members of the same name
		* @param {*} [options.data=null] The message content
		*/
		constructor(type, options = {}) {
			super(type);
			this[kData] = options.data === void 0 ? null : options.data;
		}
		/**
		* @type {*}
		*/
		get data() {
			return this[kData];
		}
	};
	Object.defineProperty(MessageEvent.prototype, "data", { enumerable: true });
	module.exports = {
		CloseEvent,
		ErrorEvent,
		Event,
		EventTarget: {
			/**
			* Register an event listener.
			*
			* @param {String} type A string representing the event type to listen for
			* @param {(Function|Object)} handler The listener to add
			* @param {Object} [options] An options object specifies characteristics about
			*     the event listener
			* @param {Boolean} [options.once=false] A `Boolean` indicating that the
			*     listener should be invoked at most once after being added. If `true`,
			*     the listener would be automatically removed when invoked.
			* @public
			*/
			addEventListener(type, handler, options = {}) {
				for (const listener of this.listeners(type)) if (!options[kForOnEventAttribute] && listener[kListener] === handler && !listener[kForOnEventAttribute]) return;
				let wrapper;
				if (type === "message") wrapper = function onMessage(data, isBinary) {
					const event = new MessageEvent("message", { data: isBinary ? data : data.toString() });
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "close") wrapper = function onClose(code, message) {
					const event = new CloseEvent("close", {
						code,
						reason: message.toString(),
						wasClean: this._closeFrameReceived && this._closeFrameSent
					});
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "error") wrapper = function onError(error) {
					const event = new ErrorEvent("error", {
						error,
						message: error.message
					});
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else if (type === "open") wrapper = function onOpen() {
					const event = new Event("open");
					event[kTarget] = this;
					callListener(handler, this, event);
				};
				else return;
				wrapper[kForOnEventAttribute] = !!options[kForOnEventAttribute];
				wrapper[kListener] = handler;
				if (options.once) this.once(type, wrapper);
				else this.on(type, wrapper);
			},
			/**
			* Remove an event listener.
			*
			* @param {String} type A string representing the event type to remove
			* @param {(Function|Object)} handler The listener to remove
			* @public
			*/
			removeEventListener(type, handler) {
				for (const listener of this.listeners(type)) if (listener[kListener] === handler && !listener[kForOnEventAttribute]) {
					this.removeListener(type, listener);
					break;
				}
			}
		},
		MessageEvent
	};
	/**
	* Call an event listener
	*
	* @param {(Function|Object)} listener The listener to call
	* @param {*} thisArg The value to use as `this`` when calling the listener
	* @param {Event} event The event to pass to the listener
	* @private
	*/
	function callListener(listener, thisArg, event) {
		if (typeof listener === "object" && listener.handleEvent) listener.handleEvent.call(listener, event);
		else listener.call(thisArg, event);
	}
}));
// node_modules/ws/lib/extension.js
var require_extension = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { tokenChars } = require_validation();
	/**
	* Adds an offer to the map of extension offers or a parameter to the map of
	* parameters.
	*
	* @param {Object} dest The map of extension offers or parameters
	* @param {String} name The extension or parameter name
	* @param {(Object|Boolean|String)} elem The extension parameters or the
	*     parameter value
	* @private
	*/
	function push(dest, name, elem) {
		if (dest[name] === void 0) dest[name] = [elem];
		else dest[name].push(elem);
	}
	/**
	* Parses the `Sec-WebSocket-Extensions` header into an object.
	*
	* @param {String} header The field value of the header
	* @return {Object} The parsed object
	* @public
	*/
	function parse(header) {
		const offers = Object.create(null);
		let params = Object.create(null);
		let mustUnescape = false;
		let isEscaping = false;
		let inQuotes = false;
		let extensionName;
		let paramName;
		let start = -1;
		let code = -1;
		let end = -1;
		let i = 0;
		for (; i < header.length; i++) {
			code = header.charCodeAt(i);
			if (extensionName === void 0) {
				if (end === -1 && tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (i !== 0 && (code === 32 || code === 9)) {
					if (end === -1 && start !== -1) end = i;
				} else if (code === 59 || code === 44) {
					if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
					if (end === -1) end = i;
					const name = header.slice(start, end);
					if (code === 44) {
						push(offers, name, params);
						params = Object.create(null);
					} else extensionName = name;
					start = end = -1;
				} else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (paramName === void 0) {
				if (end === -1 && tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (code === 32 || code === 9) {
					if (end === -1 && start !== -1) end = i;
				} else if (code === 59 || code === 44) {
					if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
					if (end === -1) end = i;
					push(params, header.slice(start, end), true);
					if (code === 44) {
						push(offers, extensionName, params);
						params = Object.create(null);
						extensionName = void 0;
					}
					start = end = -1;
				} else if (code === 61 && start !== -1 && end === -1) {
					paramName = header.slice(start, i);
					start = end = -1;
				} else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (isEscaping) {
				if (tokenChars[code] !== 1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (start === -1) start = i;
				else if (!mustUnescape) mustUnescape = true;
				isEscaping = false;
			} else if (inQuotes) {
				if (tokenChars[code] === 1) {
					if (start === -1) start = i;
				} else if (code === 34 && start !== -1) {
					inQuotes = false;
					end = i;
				} else if (code === 92) isEscaping = true;
				else throw new SyntaxError(`Unexpected character at index ${i}`);
			} else if (code === 34 && header.charCodeAt(i - 1) === 61) inQuotes = true;
			else if (end === -1 && tokenChars[code] === 1) {
				if (start === -1) start = i;
			} else if (start !== -1 && (code === 32 || code === 9)) {
				if (end === -1) end = i;
			} else if (code === 59 || code === 44) {
				if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (end === -1) end = i;
				let value = header.slice(start, end);
				if (mustUnescape) {
					value = value.replace(/\\/g, "");
					mustUnescape = false;
				}
				push(params, paramName, value);
				if (code === 44) {
					push(offers, extensionName, params);
					params = Object.create(null);
					extensionName = void 0;
				}
				paramName = void 0;
				start = end = -1;
			} else throw new SyntaxError(`Unexpected character at index ${i}`);
		}
		if (start === -1 || inQuotes || code === 32 || code === 9) throw new SyntaxError("Unexpected end of input");
		if (end === -1) end = i;
		const token = header.slice(start, end);
		if (extensionName === void 0) push(offers, token, params);
		else {
			if (paramName === void 0) push(params, token, true);
			else if (mustUnescape) push(params, paramName, token.replace(/\\/g, ""));
			else push(params, paramName, token);
			push(offers, extensionName, params);
		}
		return offers;
	}
	/**
	* Builds the `Sec-WebSocket-Extensions` header field value.
	*
	* @param {Object} extensions The map of extensions and parameters to format
	* @return {String} A string representing the given object
	* @public
	*/
	function format(extensions) {
		return Object.keys(extensions).map((extension) => {
			let configurations = extensions[extension];
			if (!Array.isArray(configurations)) configurations = [configurations];
			return configurations.map((params) => {
				return [extension].concat(Object.keys(params).map((k) => {
					let values = params[k];
					if (!Array.isArray(values)) values = [values];
					return values.map((v) => v === true ? k : `${k}=${v}`).join("; ");
				})).join("; ");
			}).join(", ");
		}).join(", ");
	}
	module.exports = {
		format,
		parse
	};
}));
// node_modules/ws/lib/websocket.js
var require_websocket = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var EventEmitter = __require("events");
	var https = __require("https");
	var http = __require("http");
	var net = __require("net");
	var querystring = __require("querystring");
	var tls = __require("tls");
	var { randomBytes, createHash } = __require("crypto");
	var { Duplex, Readable } = __require("stream");
	var { URL } = __require("url");
	var PerMessageDeflate = require_permessage_deflate();
	var Receiver = require_receiver();
	var Sender = require_sender();
	var { isBlob } = require_validation();
	var { BINARY_TYPES, CLOSE_TIMEOUT, EMPTY_BUFFER, GUID, kForOnEventAttribute, kListener, kStatusCode, kWebSocket, NOOP } = require_constants();
	var { EventTarget: { addEventListener, removeEventListener } } = require_event_target();
	var { format, parse } = require_extension();
	var { toBuffer } = require_buffer_util();
	var kAborted = Symbol("kAborted");
	var protocolVersions = [8, 13];
	var readyStates = [
		"CONNECTING",
		"OPEN",
		"CLOSING",
		"CLOSED"
	];
	var subprotocolRegex = /^[!#$%&'*+\-.0-9A-Z^_`|a-z~]+$/;
	/**
	* Class representing a WebSocket.
	*
	* @extends EventEmitter
	*/
	var WebSocket = class WebSocket extends EventEmitter {
		/**
		* Create a new `WebSocket`.
		*
		* @param {(String|URL)} address The URL to which to connect
		* @param {(String|String[])} [protocols] The subprotocols
		* @param {Object} [options] Connection options
		*/
		constructor(address, protocols, options) {
			super();
			this._binaryType = BINARY_TYPES[0];
			this._closeCode = 1006;
			this._closeFrameReceived = false;
			this._closeFrameSent = false;
			this._closeMessage = EMPTY_BUFFER;
			this._closeTimer = null;
			this._errorEmitted = false;
			this._extensions = {};
			this._paused = false;
			this._protocol = "";
			this._readyState = WebSocket.CONNECTING;
			this._receiver = null;
			this._sender = null;
			this._socket = null;
			if (address !== null) {
				this._bufferedAmount = 0;
				this._isServer = false;
				this._redirects = 0;
				if (protocols === void 0) {
					if (!options || options.protocols === void 0) protocols = [];
					else if (Array.isArray(options.protocols)) protocols = options.protocols;
					else protocols = [options.protocols];
				} else if (!Array.isArray(protocols)) {
					if (typeof protocols === "object" && protocols !== null) {
						options = protocols;
						if (options.protocols === void 0) protocols = [];
						else if (Array.isArray(options.protocols)) protocols = options.protocols;
						else protocols = [options.protocols];
					} else protocols = [protocols];
				}
				options = initAsClient(this, address, protocols, options);
			} else this._isServer = true;
			if (options.autoPong) {
				this._autoPong = true;
				this._autoPongComplete = () => autoPongComplete(this);
				this._pendingAutoPongs = 0;
				this._maxPendingAutoPongs = options.maxPendingAutoPongs | 0;
			}
			this._closeTimeout = options.closeTimeout;
		}
		/**
		* For historical reasons, the custom "nodebuffer" type is used by the default
		* instead of "blob".
		*
		* @type {String}
		*/
		get binaryType() {
			return this._binaryType;
		}
		set binaryType(type) {
			if (!BINARY_TYPES.includes(type)) return;
			this._binaryType = type;
			if (this._receiver) this._receiver._binaryType = type;
		}
		/**
		* @type {Number}
		*/
		get bufferedAmount() {
			if (!this._socket) return this._bufferedAmount;
			return this._socket._writableState.length + this._sender._bufferedBytes;
		}
		/**
		* @type {String}
		*/
		get extensions() {
			return Object.keys(this._extensions).join();
		}
		/**
		* @type {Boolean}
		*/
		get isPaused() {
			return this._paused;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onclose() {
			return null;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onerror() {
			return null;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onopen() {
			return null;
		}
		/**
		* @type {Function}
		*/
		/* istanbul ignore next */
		get onmessage() {
			return null;
		}
		/**
		* @type {String}
		*/
		get protocol() {
			return this._protocol;
		}
		/**
		* @type {Number}
		*/
		get readyState() {
			return this._readyState;
		}
		/**
		* @type {String}
		*/
		get url() {
			return this._url;
		}
		/**
		* Set up the socket and the internal resources.
		*
		* @param {Duplex} socket The network socket between the server and client
		* @param {Buffer} head The first packet of the upgraded stream
		* @param {Object} options Options object
		* @param {Boolean} [options.allowSynchronousEvents=false] Specifies whether
		*     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
		*     multiple times in the same tick
		* @param {Function} [options.generateMask] The function used to generate the
		*     masking key
		* @param {Number} [options.maxBufferedChunks=0] The maximum number of
		*     buffered data chunks
		* @param {Number} [options.maxFragments=0] The maximum number of message
		*     fragments
		* @param {Number} [options.maxPayload=0] The maximum allowed message size
		* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
		*     not to skip UTF-8 validation for text and close messages
		* @private
		*/
		setSocket(socket, head, options) {
			const receiver = new Receiver({
				allowSynchronousEvents: options.allowSynchronousEvents,
				binaryType: this.binaryType,
				extensions: this._extensions,
				isServer: this._isServer,
				maxBufferedChunks: options.maxBufferedChunks,
				maxFragments: options.maxFragments,
				maxPayload: options.maxPayload,
				skipUTF8Validation: options.skipUTF8Validation
			});
			const sender = new Sender(socket, this._extensions, options.generateMask);
			this._receiver = receiver;
			this._sender = sender;
			this._socket = socket;
			receiver[kWebSocket] = this;
			sender[kWebSocket] = this;
			socket[kWebSocket] = this;
			receiver.on("conclude", receiverOnConclude);
			receiver.on("drain", receiverOnDrain);
			receiver.on("error", receiverOnError);
			receiver.on("message", receiverOnMessage);
			receiver.on("ping", receiverOnPing);
			receiver.on("pong", receiverOnPong);
			sender.onerror = senderOnError;
			if (socket.setTimeout) socket.setTimeout(0);
			if (socket.setNoDelay) socket.setNoDelay();
			if (head.length > 0) socket.unshift(head);
			socket.on("close", socketOnClose);
			socket.on("data", socketOnData);
			socket.on("end", socketOnEnd);
			socket.on("error", socketOnError);
			this._readyState = WebSocket.OPEN;
			this.emit("open");
		}
		/**
		* Emit the `'close'` event.
		*
		* @private
		*/
		emitClose() {
			if (!this._socket) {
				this._readyState = WebSocket.CLOSED;
				this.emit("close", this._closeCode, this._closeMessage);
				return;
			}
			if (this._extensions[PerMessageDeflate.extensionName]) this._extensions[PerMessageDeflate.extensionName].cleanup();
			this._receiver.removeAllListeners();
			this._readyState = WebSocket.CLOSED;
			this.emit("close", this._closeCode, this._closeMessage);
		}
		/**
		* Start a closing handshake.
		*
		*          +----------+   +-----------+   +----------+
		*     - - -|ws.close()|-->|close frame|-->|ws.close()|- - -
		*    |     +----------+   +-----------+   +----------+     |
		*          +----------+   +-----------+         |
		* CLOSING  |ws.close()|<--|close frame|<--+-----+       CLOSING
		*          +----------+   +-----------+   |
		*    |           |                        |   +---+        |
		*                +------------------------+-->|fin| - - - -
		*    |         +---+                      |   +---+
		*     - - - - -|fin|<---------------------+
		*              +---+
		*
		* @param {Number} [code] Status code explaining why the connection is closing
		* @param {(String|Buffer)} [data] The reason why the connection is
		*     closing
		* @public
		*/
		close(code, data) {
			if (this.readyState === WebSocket.CLOSED) return;
			if (this.readyState === WebSocket.CONNECTING) {
				abortHandshake(this, this._req, "WebSocket was closed before the connection was established");
				return;
			}
			if (this.readyState === WebSocket.CLOSING) {
				if (this._closeFrameSent && (this._closeFrameReceived || this._receiver._writableState.errorEmitted)) this._socket.end();
				return;
			}
			this._sender.close(code, data, !this._isServer, (err) => {
				if (err) return;
				this._closeFrameSent = true;
				if (this._closeFrameReceived || this._receiver._writableState.errorEmitted) this._socket.end();
			});
			this._readyState = WebSocket.CLOSING;
			setCloseTimer(this);
		}
		/**
		* Pause the socket.
		*
		* @public
		*/
		pause() {
			if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) return;
			this._paused = true;
			this._socket.pause();
		}
		/**
		* Send a ping.
		*
		* @param {*} [data] The data to send
		* @param {Boolean} [mask] Indicates whether or not to mask `data`
		* @param {Function} [cb] Callback which is executed when the ping is sent
		* @public
		*/
		ping(data, mask, cb) {
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof data === "function") {
				cb = data;
				data = mask = void 0;
			} else if (typeof mask === "function") {
				cb = mask;
				mask = void 0;
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
				sendAfterClose(this, data, cb);
				return;
			}
			if (mask === void 0) mask = !this._isServer;
			this._sender.ping(data || EMPTY_BUFFER, mask, cb);
		}
		/**
		* Send a pong.
		*
		* @param {*} [data] The data to send
		* @param {Boolean} [mask] Indicates whether or not to mask `data`
		* @param {Function} [cb] Callback which is executed when the pong is sent
		* @public
		*/
		pong(data, mask, cb) {
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof data === "function") {
				cb = data;
				data = mask = void 0;
			} else if (typeof mask === "function") {
				cb = mask;
				mask = void 0;
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
				sendAfterClose(this, data, cb);
				return;
			}
			if (mask === void 0) mask = !this._isServer;
			this._sender.pong(data || EMPTY_BUFFER, mask, cb);
		}
		/**
		* Resume the socket.
		*
		* @public
		*/
		resume() {
			if (this.readyState === WebSocket.CONNECTING || this.readyState === WebSocket.CLOSED) return;
			this._paused = false;
			if (!this._receiver._writableState.needDrain) this._socket.resume();
		}
		/**
		* Send a data message.
		*
		* @param {*} data The message to send
		* @param {Object} [options] Options object
		* @param {Boolean} [options.binary] Specifies whether `data` is binary or
		*     text
		* @param {Boolean} [options.compress] Specifies whether or not to compress
		*     `data`
		* @param {Boolean} [options.fin=true] Specifies whether the fragment is the
		*     last one
		* @param {Boolean} [options.mask] Specifies whether or not to mask `data`
		* @param {Function} [cb] Callback which is executed when data is written out
		* @public
		*/
		send(data, options, cb) {
			if (this.readyState === WebSocket.CONNECTING) throw new Error("WebSocket is not open: readyState 0 (CONNECTING)");
			if (typeof options === "function") {
				cb = options;
				options = {};
			}
			if (typeof data === "number") data = data.toString();
			if (this.readyState !== WebSocket.OPEN) {
				sendAfterClose(this, data, cb);
				return;
			}
			const opts = {
				binary: typeof data !== "string",
				mask: !this._isServer,
				compress: true,
				fin: true,
				...options
			};
			if (!this._extensions[PerMessageDeflate.extensionName]) opts.compress = false;
			this._sender.send(data || EMPTY_BUFFER, opts, cb);
		}
		/**
		* Forcibly close the connection.
		*
		* @public
		*/
		terminate() {
			if (this.readyState === WebSocket.CLOSED) return;
			if (this.readyState === WebSocket.CONNECTING) {
				abortHandshake(this, this._req, "WebSocket was closed before the connection was established");
				return;
			}
			if (this._socket) {
				this._readyState = WebSocket.CLOSING;
				this._socket.destroy();
			}
		}
	};
	/**
	* @constant {Number} CONNECTING
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CONNECTING", {
		enumerable: true,
		value: readyStates.indexOf("CONNECTING")
	});
	/**
	* @constant {Number} CONNECTING
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CONNECTING", {
		enumerable: true,
		value: readyStates.indexOf("CONNECTING")
	});
	/**
	* @constant {Number} OPEN
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "OPEN", {
		enumerable: true,
		value: readyStates.indexOf("OPEN")
	});
	/**
	* @constant {Number} OPEN
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "OPEN", {
		enumerable: true,
		value: readyStates.indexOf("OPEN")
	});
	/**
	* @constant {Number} CLOSING
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CLOSING", {
		enumerable: true,
		value: readyStates.indexOf("CLOSING")
	});
	/**
	* @constant {Number} CLOSING
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CLOSING", {
		enumerable: true,
		value: readyStates.indexOf("CLOSING")
	});
	/**
	* @constant {Number} CLOSED
	* @memberof WebSocket
	*/
	Object.defineProperty(WebSocket, "CLOSED", {
		enumerable: true,
		value: readyStates.indexOf("CLOSED")
	});
	/**
	* @constant {Number} CLOSED
	* @memberof WebSocket.prototype
	*/
	Object.defineProperty(WebSocket.prototype, "CLOSED", {
		enumerable: true,
		value: readyStates.indexOf("CLOSED")
	});
	[
		"binaryType",
		"bufferedAmount",
		"extensions",
		"isPaused",
		"protocol",
		"readyState",
		"url"
	].forEach((property) => {
		Object.defineProperty(WebSocket.prototype, property, { enumerable: true });
	});
	[
		"open",
		"error",
		"close",
		"message"
	].forEach((method) => {
		Object.defineProperty(WebSocket.prototype, `on${method}`, {
			enumerable: true,
			get() {
				for (const listener of this.listeners(method)) if (listener[kForOnEventAttribute]) return listener[kListener];
				return null;
			},
			set(handler) {
				for (const listener of this.listeners(method)) if (listener[kForOnEventAttribute]) {
					this.removeListener(method, listener);
					break;
				}
				if (typeof handler !== "function") return;
				this.addEventListener(method, handler, { [kForOnEventAttribute]: true });
			}
		});
	});
	WebSocket.prototype.addEventListener = addEventListener;
	WebSocket.prototype.removeEventListener = removeEventListener;
	module.exports = WebSocket;
	/**
	* Initialize a WebSocket client.
	*
	* @param {WebSocket} websocket The client to initialize
	* @param {(String|URL)} address The URL to which to connect
	* @param {Array} protocols The subprotocols
	* @param {Object} [options] Connection options
	* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether any
	*     of the `'message'`, `'ping'`, and `'pong'` events can be emitted multiple
	*     times in the same tick
	* @param {Boolean} [options.autoPong=true] Specifies whether or not to
	*     automatically send a pong in response to a ping
	* @param {Number} [options.closeTimeout=30000] Duration in milliseconds to wait
	*     for the closing handshake to finish after `websocket.close()` is called
	* @param {Function} [options.finishRequest] A function which can be used to
	*     customize the headers of each http request before it is sent
	* @param {Boolean} [options.followRedirects=false] Whether or not to follow
	*     redirects
	* @param {Function} [options.generateMask] The function used to generate the
	*     masking key
	* @param {Number} [options.handshakeTimeout] Timeout in milliseconds for the
	*     handshake request
	* @param {Number} [options.maxBufferedChunks=262144] The maximum number of
	*     buffered data chunks
	* @param {Number} [options.maxFragments=16384] The maximum number of message
	*     fragments
	* @param {Number} [options.maxPayload=104857600] The maximum allowed message
	*     size
	* @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
	*     pending automatic pongs
	* @param {Number} [options.maxRedirects=10] The maximum number of redirects
	*     allowed
	* @param {String} [options.origin] Value of the `Origin` or
	*     `Sec-WebSocket-Origin` header
	* @param {(Boolean|Object)} [options.perMessageDeflate=true] Enable/disable
	*     permessage-deflate
	* @param {Number} [options.protocolVersion=13] Value of the
	*     `Sec-WebSocket-Version` header
	* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
	*     not to skip UTF-8 validation for text and close messages
	* @return {Object} The resolved options object used for initialization
	* @private
	*/
	function initAsClient(websocket, address, protocols, options) {
		const opts = {
			allowSynchronousEvents: true,
			autoPong: true,
			closeTimeout: CLOSE_TIMEOUT,
			protocolVersion: protocolVersions[1],
			maxBufferedChunks: 262144,
			maxFragments: 16384,
			maxPayload: 0x6400000,
			maxPendingAutoPongs: 60,
			skipUTF8Validation: false,
			perMessageDeflate: true,
			followRedirects: false,
			maxRedirects: 10,
			...options,
			socketPath: void 0,
			hostname: void 0,
			protocol: void 0,
			protocols: void 0,
			timeout: void 0,
			method: "GET",
			host: void 0,
			path: void 0,
			port: void 0
		};
		if (!protocolVersions.includes(opts.protocolVersion)) throw new RangeError(`Unsupported protocol version: ${opts.protocolVersion} (supported versions: ${protocolVersions.join(", ")})`);
		let parsedUrl;
		if (address instanceof URL) parsedUrl = address;
		else try {
			parsedUrl = new URL(address);
		} catch {
			throw new SyntaxError(`Invalid URL: ${address}`);
		}
		if (parsedUrl.protocol === "http:" || parsedUrl.protocol === "https:") {
			parsedUrl = new URL(parsedUrl);
			parsedUrl.protocol = parsedUrl.protocol === "http:" ? "ws:" : "wss:";
		}
		websocket._url = parsedUrl.href;
		const isSecure = parsedUrl.protocol === "wss:";
		const isIpcUrl = parsedUrl.protocol === "ws+unix:";
		let invalidUrlMessage;
		if (parsedUrl.protocol !== "ws:" && !isSecure && !isIpcUrl) invalidUrlMessage = "The URL's protocol must be one of \"ws:\", \"wss:\", \"http:\", \"https:\", or \"ws+unix:\"";
		else if (isIpcUrl && !parsedUrl.pathname) invalidUrlMessage = "The URL's pathname is empty";
		else if (parsedUrl.hash) invalidUrlMessage = "The URL contains a fragment identifier";
		if (invalidUrlMessage) {
			const err = new SyntaxError(invalidUrlMessage);
			if (websocket._redirects === 0) throw err;
			else {
				emitErrorAndClose(websocket, err);
				return;
			}
		}
		const defaultPort = isSecure ? 443 : 80;
		const key = randomBytes(16).toString("base64");
		const request = isSecure ? https.request : http.request;
		const protocolSet = /* @__PURE__ */ new Set();
		let perMessageDeflate;
		opts.createConnection = opts.createConnection || (isSecure ? tlsConnect : netConnect);
		opts.defaultPort = opts.defaultPort || defaultPort;
		opts.port = parsedUrl.port || defaultPort;
		opts.host = parsedUrl.hostname.startsWith("[") ? parsedUrl.hostname.slice(1, -1) : parsedUrl.hostname;
		opts.headers = {
			...opts.headers,
			"Sec-WebSocket-Version": opts.protocolVersion,
			"Sec-WebSocket-Key": key,
			Connection: "Upgrade",
			Upgrade: "websocket"
		};
		opts.path = parsedUrl.pathname + parsedUrl.search;
		opts.timeout = opts.handshakeTimeout;
		if (opts.perMessageDeflate) {
			perMessageDeflate = new PerMessageDeflate({
				...opts.perMessageDeflate,
				isServer: false,
				maxPayload: opts.maxPayload
			});
			opts.headers["Sec-WebSocket-Extensions"] = format({ [PerMessageDeflate.extensionName]: perMessageDeflate.offer() });
		}
		if (protocols.length) {
			for (const protocol of protocols) {
				if (typeof protocol !== "string" || !subprotocolRegex.test(protocol) || protocolSet.has(protocol)) throw new SyntaxError("An invalid or duplicated subprotocol was specified");
				protocolSet.add(protocol);
			}
			opts.headers["Sec-WebSocket-Protocol"] = protocols.join(",");
		}
		if (opts.origin) {
			if (opts.protocolVersion < 13) opts.headers["Sec-WebSocket-Origin"] = opts.origin;
			else opts.headers.Origin = opts.origin;
		}
		if (parsedUrl.username || parsedUrl.password) opts.auth = `${querystring.unescape(parsedUrl.username)}:${querystring.unescape(parsedUrl.password)}`;
		if (isIpcUrl) {
			const i = opts.path.indexOf(":");
			if (i === -1) {
				opts.socketPath = opts.path;
				opts.path = "";
			} else {
				opts.socketPath = opts.path.slice(0, i);
				opts.path = opts.path.slice(i + 1);
			}
		}
		let req;
		if (opts.followRedirects) {
			if (websocket._redirects === 0) {
				websocket._originalIpc = isIpcUrl;
				websocket._originalSecure = isSecure;
				websocket._originalHostOrSocketPath = isIpcUrl ? opts.socketPath : parsedUrl.host;
				const headers = options && options.headers;
				options = {
					...options,
					headers: {}
				};
				if (headers) for (const [key, value] of Object.entries(headers)) options.headers[key.toLowerCase()] = value;
			} else if (websocket.listenerCount("redirect") === 0) {
				const isSameHost = isIpcUrl ? websocket._originalIpc ? opts.socketPath === websocket._originalHostOrSocketPath : false : websocket._originalIpc ? false : parsedUrl.host === websocket._originalHostOrSocketPath;
				if (!isSameHost || websocket._originalSecure && !isSecure) {
					delete opts.headers.authorization;
					delete opts.headers.cookie;
					if (!isSameHost) delete opts.headers.host;
					opts.auth = void 0;
				}
			}
			if (opts.auth && !options.headers.authorization) options.headers.authorization = "Basic " + Buffer.from(opts.auth).toString("base64");
			try {
				req = websocket._req = request(opts);
			} catch (err) {
				if (websocket._redirects === 0) throw err;
				emitErrorAndClose(websocket, err);
				return;
			}
			if (websocket._redirects) websocket.emit("redirect", websocket.url, req);
		} else req = websocket._req = request(opts);
		if (opts.timeout) req.on("timeout", () => {
			abortHandshake(websocket, req, "Opening handshake has timed out");
		});
		req.on("error", (err) => {
			if (req === null || req[kAborted]) return;
			req = websocket._req = null;
			emitErrorAndClose(websocket, err);
		});
		req.on("information", (info) => {
			if (req[kAborted]) return;
			abortHandshake(websocket, req, `Unexpected server response: ${info.statusCode}`);
		});
		req.on("response", (res) => {
			if (req[kAborted]) return;
			const location = res.headers.location;
			const statusCode = res.statusCode;
			if (location && opts.followRedirects && statusCode >= 300 && statusCode < 400) {
				if (++websocket._redirects > opts.maxRedirects) {
					abortHandshake(websocket, req, "Maximum redirects exceeded");
					return;
				}
				req.abort();
				let addr;
				try {
					addr = new URL(location, address);
				} catch (e) {
					emitErrorAndClose(websocket, /* @__PURE__ */ new SyntaxError(`Invalid URL: ${location}`));
					return;
				}
				initAsClient(websocket, addr, protocols, options);
			} else if (!websocket.emit("unexpected-response", req, res)) abortHandshake(websocket, req, `Unexpected server response: ${res.statusCode}`);
		});
		req.on("upgrade", (res, socket, head) => {
			if (req[kAborted]) return;
			websocket.emit("upgrade", res);
			if (websocket.readyState !== WebSocket.CONNECTING) return;
			req = websocket._req = null;
			const upgrade = res.headers.upgrade;
			if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
				abortHandshake(websocket, socket, "Invalid Upgrade header");
				return;
			}
			const digest = createHash("sha1").update(key + GUID).digest("base64");
			if (res.headers["sec-websocket-accept"] !== digest) {
				abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Accept header");
				return;
			}
			const serverProt = res.headers["sec-websocket-protocol"];
			let protError;
			if (serverProt !== void 0) {
				if (!protocolSet.size) protError = "Server sent a subprotocol but none was requested";
				else if (!protocolSet.has(serverProt)) protError = "Server sent an invalid subprotocol";
			} else if (protocolSet.size) protError = "Server sent no subprotocol";
			if (protError) {
				abortHandshake(websocket, socket, protError);
				return;
			}
			if (serverProt) websocket._protocol = serverProt;
			const secWebSocketExtensions = res.headers["sec-websocket-extensions"];
			if (secWebSocketExtensions !== void 0) {
				if (!perMessageDeflate) {
					abortHandshake(websocket, socket, "Server sent a Sec-WebSocket-Extensions header but no extension was requested");
					return;
				}
				let extensions;
				try {
					extensions = parse(secWebSocketExtensions);
				} catch (err) {
					abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Extensions header");
					return;
				}
				const extensionNames = Object.keys(extensions);
				if (extensionNames.length !== 1 || extensionNames[0] !== PerMessageDeflate.extensionName) {
					abortHandshake(websocket, socket, "Server indicated an extension that was not requested");
					return;
				}
				try {
					perMessageDeflate.accept(extensions[PerMessageDeflate.extensionName]);
				} catch (err) {
					abortHandshake(websocket, socket, "Invalid Sec-WebSocket-Extensions header");
					return;
				}
				websocket._extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
			}
			websocket.setSocket(socket, head, {
				allowSynchronousEvents: opts.allowSynchronousEvents,
				generateMask: opts.generateMask,
				maxBufferedChunks: opts.maxBufferedChunks,
				maxFragments: opts.maxFragments,
				maxPayload: opts.maxPayload,
				skipUTF8Validation: opts.skipUTF8Validation
			});
		});
		if (opts.finishRequest) opts.finishRequest(req, websocket);
		else req.end();
		return opts;
	}
	/**
	* Emit the `'error'` and `'close'` events.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {Error} err The error to emit
	* @private
	*/
	function emitErrorAndClose(websocket, err) {
		websocket._readyState = WebSocket.CLOSING;
		websocket._errorEmitted = true;
		websocket.emit("error", err);
		websocket.emitClose();
	}
	/**
	* Create a `net.Socket` and initiate a connection.
	*
	* @param {Object} options Connection options
	* @return {net.Socket} The newly created socket used to start the connection
	* @private
	*/
	function netConnect(options) {
		options.path = options.socketPath;
		return net.connect(options);
	}
	/**
	* Create a `tls.TLSSocket` and initiate a connection.
	*
	* @param {Object} options Connection options
	* @return {tls.TLSSocket} The newly created socket used to start the connection
	* @private
	*/
	function tlsConnect(options) {
		options.path = void 0;
		if (!options.servername && options.servername !== "") options.servername = net.isIP(options.host) ? "" : options.host;
		return tls.connect(options);
	}
	/**
	* Abort the handshake and emit an error.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {(http.ClientRequest|net.Socket|tls.Socket)} stream The request to
	*     abort or the socket to destroy
	* @param {String} message The error message
	* @private
	*/
	function abortHandshake(websocket, stream, message) {
		websocket._readyState = WebSocket.CLOSING;
		const err = new Error(message);
		Error.captureStackTrace(err, abortHandshake);
		if (stream.setHeader) {
			stream[kAborted] = true;
			stream.abort();
			if (stream.socket && !stream.socket.destroyed) stream.socket.destroy();
			process.nextTick(emitErrorAndClose, websocket, err);
		} else {
			stream.destroy(err);
			stream.once("error", websocket.emit.bind(websocket, "error"));
			stream.once("close", websocket.emitClose.bind(websocket));
		}
	}
	/**
	* Handle cases where the `ping()`, `pong()`, or `send()` methods are called
	* when the `readyState` attribute is `CLOSING` or `CLOSED`.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @param {*} [data] The data to send
	* @param {Function} [cb] Callback
	* @private
	*/
	function sendAfterClose(websocket, data, cb) {
		if (data) {
			const length = isBlob(data) ? data.size : toBuffer(data).length;
			if (websocket._socket) websocket._sender._bufferedBytes += length;
			else websocket._bufferedAmount += length;
		}
		if (cb) {
			const err = /* @__PURE__ */ new Error(`WebSocket is not open: readyState ${websocket.readyState} (${readyStates[websocket.readyState]})`);
			process.nextTick(cb, err);
		}
	}
	/**
	* The listener of the `Receiver` `'conclude'` event.
	*
	* @param {Number} code The status code
	* @param {Buffer} reason The reason for closing
	* @private
	*/
	function receiverOnConclude(code, reason) {
		const websocket = this[kWebSocket];
		websocket._closeFrameReceived = true;
		websocket._closeCode = code;
		if (reason.length === 0) websocket._closeMessage = EMPTY_BUFFER;
		else {
			websocket._closeMessage = Buffer.allocUnsafeSlow(reason.length);
			websocket._closeMessage.set(reason);
		}
		if (websocket._socket[kWebSocket] === void 0) return;
		websocket._socket.removeListener("data", socketOnData);
		process.nextTick(resume, websocket._socket);
		if (code === 1005) websocket.close();
		else websocket.close(code, reason);
	}
	/**
	* The listener of the `Receiver` `'drain'` event.
	*
	* @private
	*/
	function receiverOnDrain() {
		const websocket = this[kWebSocket];
		if (!websocket.isPaused) websocket._socket.resume();
	}
	/**
	* The listener of the `Receiver` `'error'` event.
	*
	* @param {(RangeError|Error)} err The emitted error
	* @private
	*/
	function receiverOnError(err) {
		const websocket = this[kWebSocket];
		if (websocket._socket[kWebSocket] !== void 0) {
			websocket._socket.removeListener("data", socketOnData);
			process.nextTick(resume, websocket._socket);
			websocket.close(err[kStatusCode]);
		}
		if (!websocket._errorEmitted) {
			websocket._errorEmitted = true;
			websocket.emit("error", err);
		}
	}
	/**
	* The listener of the `Receiver` `'finish'` event.
	*
	* @private
	*/
	function receiverOnFinish() {
		this[kWebSocket].emitClose();
	}
	/**
	* The listener of the `Receiver` `'message'` event.
	*
	* @param {Buffer|ArrayBuffer|Buffer[])} data The message
	* @param {Boolean} isBinary Specifies whether the message is binary or not
	* @private
	*/
	function receiverOnMessage(data, isBinary) {
		this[kWebSocket].emit("message", data, isBinary);
	}
	/**
	* The listener of the `Receiver` `'ping'` event.
	*
	* @param {Buffer} data The data included in the ping frame
	* @private
	*/
	function receiverOnPing(data) {
		const websocket = this[kWebSocket];
		if (websocket._autoPong && websocket.readyState === WebSocket.OPEN) {
			if (websocket._maxPendingAutoPongs > 0 && websocket._pendingAutoPongs >= websocket._maxPendingAutoPongs) websocket.terminate();
			else {
				websocket._pendingAutoPongs++;
				websocket.pong(data, !this._isServer, websocket._autoPongComplete);
			}
		}
		websocket.emit("ping", data);
	}
	/**
	* The callback for automatic pong responses.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @private
	*/
	function autoPongComplete(websocket) {
		websocket._pendingAutoPongs--;
	}
	/**
	* The listener of the `Receiver` `'pong'` event.
	*
	* @param {Buffer} data The data included in the pong frame
	* @private
	*/
	function receiverOnPong(data) {
		this[kWebSocket].emit("pong", data);
	}
	/**
	* Resume a readable stream
	*
	* @param {Readable} stream The readable stream
	* @private
	*/
	function resume(stream) {
		stream.resume();
	}
	/**
	* The `Sender` error event handler.
	*
	* @param {Error} err The error
	* @private
	*/
	function senderOnError(err) {
		const websocket = this[kWebSocket];
		if (websocket.readyState === WebSocket.CLOSED) return;
		if (websocket.readyState === WebSocket.OPEN) {
			websocket._readyState = WebSocket.CLOSING;
			setCloseTimer(websocket);
		}
		this._socket.end();
		if (!websocket._errorEmitted) {
			websocket._errorEmitted = true;
			websocket.emit("error", err);
		}
	}
	/**
	* Set a timer to destroy the underlying raw socket of a WebSocket.
	*
	* @param {WebSocket} websocket The WebSocket instance
	* @private
	*/
	function setCloseTimer(websocket) {
		websocket._closeTimer = setTimeout(websocket._socket.destroy.bind(websocket._socket), websocket._closeTimeout);
	}
	/**
	* The listener of the socket `'close'` event.
	*
	* @private
	*/
	function socketOnClose() {
		const websocket = this[kWebSocket];
		this.removeListener("close", socketOnClose);
		this.removeListener("data", socketOnData);
		this.removeListener("end", socketOnEnd);
		websocket._readyState = WebSocket.CLOSING;
		if (!this._readableState.endEmitted && !websocket._closeFrameReceived && !websocket._receiver._writableState.errorEmitted && this._readableState.length !== 0) {
			const chunk = this.read(this._readableState.length);
			websocket._receiver.write(chunk);
		}
		websocket._receiver.end();
		this[kWebSocket] = void 0;
		clearTimeout(websocket._closeTimer);
		if (websocket._receiver._writableState.finished || websocket._receiver._writableState.errorEmitted) websocket.emitClose();
		else {
			websocket._receiver.on("error", receiverOnFinish);
			websocket._receiver.on("finish", receiverOnFinish);
		}
	}
	/**
	* The listener of the socket `'data'` event.
	*
	* @param {Buffer} chunk A chunk of data
	* @private
	*/
	function socketOnData(chunk) {
		if (!this[kWebSocket]._receiver.write(chunk)) this.pause();
	}
	/**
	* The listener of the socket `'end'` event.
	*
	* @private
	*/
	function socketOnEnd() {
		const websocket = this[kWebSocket];
		websocket._readyState = WebSocket.CLOSING;
		websocket._receiver.end();
		this.end();
	}
	/**
	* The listener of the socket `'error'` event.
	*
	* @private
	*/
	function socketOnError() {
		const websocket = this[kWebSocket];
		this.removeListener("error", socketOnError);
		this.on("error", NOOP);
		if (websocket) {
			websocket._readyState = WebSocket.CLOSING;
			this.destroy();
		}
	}
}));
// node_modules/ws/lib/stream.js
var require_stream = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	require_websocket();
	var { Duplex } = __require("stream");
	/**
	* Emits the `'close'` event on a stream.
	*
	* @param {Duplex} stream The stream.
	* @private
	*/
	function emitClose(stream) {
		stream.emit("close");
	}
	/**
	* The listener of the `'end'` event.
	*
	* @private
	*/
	function duplexOnEnd() {
		if (!this.destroyed && this._writableState.finished) this.destroy();
	}
	/**
	* The listener of the `'error'` event.
	*
	* @param {Error} err The error
	* @private
	*/
	function duplexOnError(err) {
		this.removeListener("error", duplexOnError);
		this.destroy();
		if (this.listenerCount("error") === 0) this.emit("error", err);
	}
	/**
	* Wraps a `WebSocket` in a duplex stream.
	*
	* @param {WebSocket} ws The `WebSocket` to wrap
	* @param {Object} [options] The options for the `Duplex` constructor
	* @return {Duplex} The duplex stream
	* @public
	*/
	function createWebSocketStream(ws, options) {
		let terminateOnDestroy = true;
		const duplex = new Duplex({
			...options,
			autoDestroy: false,
			emitClose: false,
			objectMode: false,
			writableObjectMode: false
		});
		ws.on("message", function message(msg, isBinary) {
			const data = !isBinary && duplex._readableState.objectMode ? msg.toString() : msg;
			if (!duplex.push(data)) ws.pause();
		});
		ws.once("error", function error(err) {
			if (duplex.destroyed) return;
			terminateOnDestroy = false;
			duplex.destroy(err);
		});
		ws.once("close", function close() {
			if (duplex.destroyed) return;
			duplex.push(null);
		});
		duplex._destroy = function(err, callback) {
			if (ws.readyState === ws.CLOSED) {
				callback(err);
				process.nextTick(emitClose, duplex);
				return;
			}
			let called = false;
			ws.once("error", function error(err) {
				called = true;
				callback(err);
			});
			ws.once("close", function close() {
				if (!called) callback(err);
				process.nextTick(emitClose, duplex);
			});
			if (terminateOnDestroy) ws.terminate();
		};
		duplex._final = function(callback) {
			if (ws.readyState === ws.CONNECTING) {
				ws.once("open", function open() {
					duplex._final(callback);
				});
				return;
			}
			if (ws._socket === null) return;
			if (ws._socket._writableState.finished) {
				callback();
				if (duplex._readableState.endEmitted) duplex.destroy();
			} else {
				ws._socket.once("finish", function finish() {
					callback();
				});
				ws.close();
			}
		};
		duplex._read = function() {
			if (ws.isPaused) ws.resume();
		};
		duplex._write = function(chunk, encoding, callback) {
			if (ws.readyState === ws.CONNECTING) {
				ws.once("open", function open() {
					duplex._write(chunk, encoding, callback);
				});
				return;
			}
			ws.send(chunk, callback);
		};
		duplex.on("end", duplexOnEnd);
		duplex.on("error", duplexOnError);
		return duplex;
	}
	module.exports = createWebSocketStream;
}));
// node_modules/ws/lib/subprotocol.js
var require_subprotocol = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var { tokenChars } = require_validation();
	/**
	* Parses the `Sec-WebSocket-Protocol` header into a set of subprotocol names.
	*
	* @param {String} header The field value of the header
	* @return {Set} The subprotocol names
	* @public
	*/
	function parse(header) {
		const protocols = /* @__PURE__ */ new Set();
		let start = -1;
		let end = -1;
		let i = 0;
		for (; i < header.length; i++) {
			const code = header.charCodeAt(i);
			if (end === -1 && tokenChars[code] === 1) {
				if (start === -1) start = i;
			} else if (i !== 0 && (code === 32 || code === 9)) {
				if (end === -1 && start !== -1) end = i;
			} else if (code === 44) {
				if (start === -1) throw new SyntaxError(`Unexpected character at index ${i}`);
				if (end === -1) end = i;
				const protocol = header.slice(start, end);
				if (protocols.has(protocol)) throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
				protocols.add(protocol);
				start = end = -1;
			} else throw new SyntaxError(`Unexpected character at index ${i}`);
		}
		if (start === -1 || end !== -1) throw new SyntaxError("Unexpected end of input");
		const protocol = header.slice(start, i);
		if (protocols.has(protocol)) throw new SyntaxError(`The "${protocol}" subprotocol is duplicated`);
		protocols.add(protocol);
		return protocols;
	}
	module.exports = { parse };
}));
// node_modules/ws/lib/websocket-server.js
var require_websocket_server = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	var EventEmitter = __require("events");
	var http = __require("http");
	var { Duplex } = __require("stream");
	var { createHash } = __require("crypto");
	var extension = require_extension();
	var PerMessageDeflate = require_permessage_deflate();
	var subprotocol = require_subprotocol();
	var WebSocket = require_websocket();
	var { CLOSE_TIMEOUT, GUID, kWebSocket } = require_constants();
	var keyRegex = /^[+/0-9A-Za-z]{22}==$/;
	var RUNNING = 0;
	var CLOSING = 1;
	var CLOSED = 2;
	/**
	* Class representing a WebSocket server.
	*
	* @extends EventEmitter
	*/
	var WebSocketServer = class extends EventEmitter {
		/**
		* Create a `WebSocketServer` instance.
		*
		* @param {Object} options Configuration options
		* @param {Boolean} [options.allowSynchronousEvents=true] Specifies whether
		*     any of the `'message'`, `'ping'`, and `'pong'` events can be emitted
		*     multiple times in the same tick
		* @param {Boolean} [options.autoPong=true] Specifies whether or not to
		*     automatically send a pong in response to a ping
		* @param {Number} [options.backlog=511] The maximum length of the queue of
		*     pending connections
		* @param {Boolean} [options.clientTracking=true] Specifies whether or not to
		*     track clients
		* @param {Number} [options.closeTimeout=30000] Duration in milliseconds to
		*     wait for the closing handshake to finish after `websocket.close()` is
		*     called
		* @param {Function} [options.handleProtocols] A hook to handle protocols
		* @param {String} [options.host] The hostname where to bind the server
		* @param {Number} [options.maxBufferedChunks=262144] The maximum number of
		*     buffered data chunks
		* @param {Number} [options.maxFragments=16384] The maximum number of message
		*     fragments
		* @param {Number} [options.maxPayload=104857600] The maximum allowed message
		*     size
		* @param {Number} [options.maxPendingAutoPongs=60] The maximum number of
		*     pending automatic pongs
		* @param {Boolean} [options.noServer=false] Enable no server mode
		* @param {String} [options.path] Accept only connections matching this path
		* @param {(Boolean|Object)} [options.perMessageDeflate=false] Enable/disable
		*     permessage-deflate
		* @param {Number} [options.port] The port where to bind the server
		* @param {(http.Server|https.Server)} [options.server] A pre-created HTTP/S
		*     server to use
		* @param {Boolean} [options.skipUTF8Validation=false] Specifies whether or
		*     not to skip UTF-8 validation for text and close messages
		* @param {Function} [options.verifyClient] A hook to reject connections
		* @param {Function} [options.WebSocket=WebSocket] Specifies the `WebSocket`
		*     class to use. It must be the `WebSocket` class or class that extends it
		* @param {Function} [callback] A listener for the `listening` event
		*/
		constructor(options, callback) {
			super();
			options = {
				allowSynchronousEvents: true,
				autoPong: true,
				maxBufferedChunks: 262144,
				maxFragments: 16384,
				maxPayload: 0x6400000,
				maxPendingAutoPongs: 60,
				skipUTF8Validation: false,
				perMessageDeflate: false,
				handleProtocols: null,
				clientTracking: true,
				closeTimeout: CLOSE_TIMEOUT,
				verifyClient: null,
				noServer: false,
				backlog: null,
				server: null,
				host: null,
				path: null,
				port: null,
				WebSocket,
				...options
			};
			if (options.port == null && !options.server && !options.noServer || options.port != null && (options.server || options.noServer) || options.server && options.noServer) throw new TypeError("One and only one of the \"port\", \"server\", or \"noServer\" options must be specified");
			if (options.port != null) {
				this._server = http.createServer((req, res) => {
					const body = http.STATUS_CODES[426];
					res.writeHead(426, {
						Connection: "Upgrade",
						"Content-Length": body.length,
						"Content-Type": "text/plain",
						Upgrade: "websocket"
					});
					res.end(body);
				});
				this._server.listen(options.port, options.host, options.backlog, callback);
			} else if (options.server) this._server = options.server;
			if (this._server) {
				const emitConnection = this.emit.bind(this, "connection");
				this._removeListeners = addListeners(this._server, {
					listening: this.emit.bind(this, "listening"),
					error: this.emit.bind(this, "error"),
					upgrade: (req, socket, head) => {
						this.handleUpgrade(req, socket, head, emitConnection);
					}
				});
			}
			if (options.perMessageDeflate === true) options.perMessageDeflate = {};
			if (options.clientTracking) {
				this.clients = /* @__PURE__ */ new Set();
				this._shouldEmitClose = false;
			}
			this.options = options;
			this._state = RUNNING;
		}
		/**
		* Returns the bound address, the address family name, and port of the server
		* as reported by the operating system if listening on an IP socket.
		* If the server is listening on a pipe or UNIX domain socket, the name is
		* returned as a string.
		*
		* @return {(Object|String|null)} The address of the server
		* @public
		*/
		address() {
			if (this.options.noServer) throw new Error("The server is operating in \"noServer\" mode");
			if (!this._server) return null;
			return this._server.address();
		}
		/**
		* Stop the server from accepting new connections and emit the `'close'` event
		* when all existing connections are closed.
		*
		* @param {Function} [cb] A one-time listener for the `'close'` event
		* @public
		*/
		close(cb) {
			if (this._state === CLOSED) {
				if (cb) this.once("close", () => {
					cb(/* @__PURE__ */ new Error("The server is not running"));
				});
				process.nextTick(emitClose, this);
				return;
			}
			if (cb) this.once("close", cb);
			if (this._state === CLOSING) return;
			this._state = CLOSING;
			if (this.options.noServer || this.options.server) {
				if (this._server) {
					this._removeListeners();
					this._removeListeners = this._server = null;
				}
				if (this.clients) {
					if (!this.clients.size) process.nextTick(emitClose, this);
					else this._shouldEmitClose = true;
				} else process.nextTick(emitClose, this);
			} else {
				const server = this._server;
				this._removeListeners();
				this._removeListeners = this._server = null;
				server.close(() => {
					emitClose(this);
				});
			}
		}
		/**
		* See if a given request should be handled by this server instance.
		*
		* @param {http.IncomingMessage} req Request object to inspect
		* @return {Boolean} `true` if the request is valid, else `false`
		* @public
		*/
		shouldHandle(req) {
			if (this.options.path) {
				const index = req.url.indexOf("?");
				if ((index !== -1 ? req.url.slice(0, index) : req.url) !== this.options.path) return false;
			}
			return true;
		}
		/**
		* Handle a HTTP Upgrade request.
		*
		* @param {http.IncomingMessage} req The request object
		* @param {Duplex} socket The network socket between the server and client
		* @param {Buffer} head The first packet of the upgraded stream
		* @param {Function} cb Callback
		* @public
		*/
		handleUpgrade(req, socket, head, cb) {
			socket.on("error", socketOnError);
			const key = req.headers["sec-websocket-key"];
			const upgrade = req.headers.upgrade;
			const version = req.headers["sec-websocket-version"];
			if (req.method !== "GET") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 405, "Invalid HTTP method", { Allow: "GET" });
				return;
			}
			if (upgrade === void 0 || upgrade.toLowerCase() !== "websocket") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid Upgrade header");
				return;
			}
			if (key === void 0 || !keyRegex.test(key)) {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Missing or invalid Sec-WebSocket-Key header");
				return;
			}
			if (version !== "13" && version !== "8") {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Missing or invalid Sec-WebSocket-Version header", { "Sec-WebSocket-Version": "13, 8" });
				return;
			}
			if (!this.shouldHandle(req)) {
				abortHandshake(socket, 400);
				return;
			}
			const secWebSocketProtocol = req.headers["sec-websocket-protocol"];
			let protocols = /* @__PURE__ */ new Set();
			if (secWebSocketProtocol !== void 0) try {
				protocols = subprotocol.parse(secWebSocketProtocol);
			} catch (err) {
				abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid Sec-WebSocket-Protocol header");
				return;
			}
			const secWebSocketExtensions = req.headers["sec-websocket-extensions"];
			const extensions = {};
			if (this.options.perMessageDeflate && secWebSocketExtensions !== void 0) {
				const perMessageDeflate = new PerMessageDeflate({
					...this.options.perMessageDeflate,
					isServer: true,
					maxPayload: this.options.maxPayload
				});
				try {
					const offers = extension.parse(secWebSocketExtensions);
					if (offers[PerMessageDeflate.extensionName]) {
						perMessageDeflate.accept(offers[PerMessageDeflate.extensionName]);
						extensions[PerMessageDeflate.extensionName] = perMessageDeflate;
					}
				} catch (err) {
					abortHandshakeOrEmitwsClientError(this, req, socket, 400, "Invalid or unacceptable Sec-WebSocket-Extensions header");
					return;
				}
			}
			if (this.options.verifyClient) {
				const info = {
					origin: req.headers[`${version === "8" ? "sec-websocket-origin" : "origin"}`],
					secure: !!(req.socket.authorized || req.socket.encrypted),
					req
				};
				if (this.options.verifyClient.length === 2) {
					this.options.verifyClient(info, (verified, code, message, headers) => {
						if (!verified) return abortHandshake(socket, code || 401, message, headers);
						this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
					});
					return;
				}
				if (!this.options.verifyClient(info)) return abortHandshake(socket, 401);
			}
			this.completeUpgrade(extensions, key, protocols, req, socket, head, cb);
		}
		/**
		* Upgrade the connection to WebSocket.
		*
		* @param {Object} extensions The accepted extensions
		* @param {String} key The value of the `Sec-WebSocket-Key` header
		* @param {Set} protocols The subprotocols
		* @param {http.IncomingMessage} req The request object
		* @param {Duplex} socket The network socket between the server and client
		* @param {Buffer} head The first packet of the upgraded stream
		* @param {Function} cb Callback
		* @throws {Error} If called more than once with the same socket
		* @private
		*/
		completeUpgrade(extensions, key, protocols, req, socket, head, cb) {
			if (!socket.readable || !socket.writable) return socket.destroy();
			if (socket[kWebSocket]) throw new Error("server.handleUpgrade() was called more than once with the same socket, possibly due to a misconfiguration");
			if (this._state > RUNNING) return abortHandshake(socket, 503);
			const headers = [
				"HTTP/1.1 101 Switching Protocols",
				"Upgrade: websocket",
				"Connection: Upgrade",
				`Sec-WebSocket-Accept: ${createHash("sha1").update(key + GUID).digest("base64")}`
			];
			const ws = new this.options.WebSocket(null, void 0, this.options);
			if (protocols.size) {
				const protocol = this.options.handleProtocols ? this.options.handleProtocols(protocols, req) : protocols.values().next().value;
				if (protocol) {
					headers.push(`Sec-WebSocket-Protocol: ${protocol}`);
					ws._protocol = protocol;
				}
			}
			if (extensions[PerMessageDeflate.extensionName]) {
				const params = extensions[PerMessageDeflate.extensionName].params;
				const value = extension.format({ [PerMessageDeflate.extensionName]: [params] });
				headers.push(`Sec-WebSocket-Extensions: ${value}`);
				ws._extensions = extensions;
			}
			this.emit("headers", headers, req);
			socket.write(headers.concat("\r\n").join("\r\n"));
			socket.removeListener("error", socketOnError);
			ws.setSocket(socket, head, {
				allowSynchronousEvents: this.options.allowSynchronousEvents,
				maxBufferedChunks: this.options.maxBufferedChunks,
				maxFragments: this.options.maxFragments,
				maxPayload: this.options.maxPayload,
				skipUTF8Validation: this.options.skipUTF8Validation
			});
			if (this.clients) {
				this.clients.add(ws);
				ws.on("close", () => {
					this.clients.delete(ws);
					if (this._shouldEmitClose && !this.clients.size) process.nextTick(emitClose, this);
				});
			}
			cb(ws, req);
		}
	};
	module.exports = WebSocketServer;
	/**
	* Add event listeners on an `EventEmitter` using a map of <event, listener>
	* pairs.
	*
	* @param {EventEmitter} server The event emitter
	* @param {Object.<String, Function>} map The listeners to add
	* @return {Function} A function that will remove the added listeners when
	*     called
	* @private
	*/
	function addListeners(server, map) {
		for (const event of Object.keys(map)) server.on(event, map[event]);
		return function removeListeners() {
			for (const event of Object.keys(map)) server.removeListener(event, map[event]);
		};
	}
	/**
	* Emit a `'close'` event on an `EventEmitter`.
	*
	* @param {EventEmitter} server The event emitter
	* @private
	*/
	function emitClose(server) {
		server._state = CLOSED;
		server.emit("close");
	}
	/**
	* Handle socket errors.
	*
	* @private
	*/
	function socketOnError() {
		this.destroy();
	}
	/**
	* Close the connection when preconditions are not fulfilled.
	*
	* @param {Duplex} socket The socket of the upgrade request
	* @param {Number} code The HTTP response status code
	* @param {String} [message] The HTTP response body
	* @param {Object} [headers] Additional HTTP response headers
	* @private
	*/
	function abortHandshake(socket, code, message, headers) {
		message = message || http.STATUS_CODES[code];
		headers = {
			Connection: "close",
			"Content-Type": "text/html",
			"Content-Length": Buffer.byteLength(message),
			...headers
		};
		socket.once("finish", socket.destroy);
		socket.end(`HTTP/1.1 ${code} ${http.STATUS_CODES[code]}\r\n` + Object.keys(headers).map((h) => `${h}: ${headers[h]}`).join("\r\n") + "\r\n\r\n" + message);
	}
	/**
	* Emit a `'wsClientError'` event on a `WebSocketServer` if there is at least
	* one listener for it, otherwise call `abortHandshake()`.
	*
	* @param {WebSocketServer} server The WebSocket server
	* @param {http.IncomingMessage} req The request object
	* @param {Duplex} socket The socket of the upgrade request
	* @param {Number} code The HTTP response status code
	* @param {String} message The HTTP response body
	* @param {Object} [headers] The HTTP response headers
	* @private
	*/
	function abortHandshakeOrEmitwsClientError(server, req, socket, code, message, headers) {
		if (server.listenerCount("wsClientError")) {
			const err = new Error(message);
			Error.captureStackTrace(err, abortHandshakeOrEmitwsClientError);
			server.emit("wsClientError", err, socket, req);
		} else abortHandshake(socket, code, message, headers);
	}
}));
require_stream();
require_extension();
require_permessage_deflate();
require_receiver();
require_sender();
require_subprotocol();
var import_websocket = /* @__PURE__ */ __toESM(require_websocket(), 1);
require_websocket_server();
var wrapper_default = import_websocket.default;
// server/admin.ts
var INGRESS_PEER = "172.30.32.2";
var isAdminUser = (u) => Boolean(u && (u.is_owner || u.is_admin || u.group_ids?.includes("system-admin")));
/** Ein Befehl an die WebSocket-API von Home Assistant */
function command(url, token, type) {
	return new Promise((resolve, reject) => {
		const ws = new wrapper_default(url, { rejectUnauthorized: false });
		const timer = setTimeout(() => done(/* @__PURE__ */ new Error("Zeitüberschreitung")), 8e3);
		let finished = false;
		const done = (error, value) => {
			if (finished) return;
			finished = true;
			clearTimeout(timer);
			ws.close();
			if (error) reject(error);
			else resolve(value);
		};
		ws.on("error", (error) => done(error));
		ws.on("close", () => done(/* @__PURE__ */ new Error("Verbindung beendet")));
		ws.on("message", (raw) => {
			const msg = JSON.parse(String(raw));
			if (msg.type === "auth_required") ws.send(JSON.stringify({
				type: "auth",
				access_token: token
			}));
			else if (msg.type === "auth_ok") ws.send(JSON.stringify({
				id: 1,
				type
			}));
			else if (msg.type === "auth_invalid") done(/* @__PURE__ */ new Error("abgelehnt"));
			else if (msg.id === 1) done(msg.success ? void 0 : new Error(msg.error?.message), msg.result);
		});
	});
}
/** Steht im Token selbst. So kostet ein Tablet, das lange aus war, keinen der wenigen Versuche bei HA. */
function expired(token) {
	try {
		const { exp } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
		return typeof exp === "number" && exp * 1e3 < Date.now() - 6e4;
	} catch {
		return false;
	}
}
/**
* Darf diese Anfrage etwas ändern? Zwei Wege:
* 1. Über die HA-Seitenleiste (Ingress): der Supervisor nennt den Benutzer im Header.
* 2. Direkter Port: der Browser schickt seine HA-Anmeldung mit, HA selbst bestätigt sie.
*/
var AdminCheck = class {
	hassWs;
	supervisorToken;
	users;
	tokens = /* @__PURE__ */ new Map();
	rejected = [];
	constructor(options) {
		if (options.hassUrl) this.hassWs = `${options.hassUrl.replace(/^http/, "ws").replace(/\/$/, "")}/api/websocket`;
		this.supervisorToken = options.supervisorToken;
	}
	async allowed(req) {
		return Boolean((await this.who(req))?.admin);
	}
	async who(req) {
		const peer = req.socket.remoteAddress?.replace(/^::ffff:/, "");
		const id = String(req.headers["x-remote-user-id"] ?? "");
		if (this.supervisorToken && peer === INGRESS_PEER && id) try {
			if (!this.users || Date.now() - this.users.at > 6e4) this.users = {
				at: Date.now(),
				list: await command("ws://supervisor/core/websocket", this.supervisorToken, "config/auth/list")
			};
			return {
				id,
				admin: isAdminUser(this.users.list.find((u) => u.id === id))
			};
		} catch (error) {
			console.error("HorizonView: Admin-Prüfung fehlgeschlagen:", error.message);
			return {
				id,
				admin: false
			};
		}
		const token = String(req.headers["x-hv-token"] ?? "");
		return token ? this.byToken(token) : void 0;
	}
	/** Darf diese Anfrage lesen? Über Ingress hat Home Assistant die Anmeldung schon geprüft, sonst reicht jeder angemeldete Benutzer. */
	async known(req) {
		if (this.supervisorToken && req.socket.remoteAddress?.replace(/^::ffff:/, "") === INGRESS_PEER) return true;
		const token = String(req.headers["x-hv-token"] ?? "");
		return token ? Boolean(await this.byToken(token)) : false;
	}
	/** Benutzer zu einer Anmeldung, `undefined`: HA hat sie nicht bestätigt */
	async byToken(token) {
		if (!this.hassWs || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) return void 0;
		const key = createHash("sha256").update(token).digest("hex");
		const cached = this.tokens.get(key);
		if (cached && Date.now() - cached.at < 3e5) return cached;
		if (expired(token)) return void 0;
		this.rejected = this.rejected.filter((t) => Date.now() - t < 6e5);
		if (this.rejected.length >= 3) return void 0;
		try {
			const user = await command(this.hassWs, token, "auth/current_user");
			const who = {
				id: user.id ?? "",
				admin: isAdminUser(user)
			};
			if (this.tokens.size > 200) this.tokens.clear();
			this.tokens.set(key, {
				at: Date.now(),
				...who
			});
			return who;
		} catch (error) {
			if (error.message === "abgelehnt") this.rejected.push(Date.now());
			console.error("HorizonView: Anmeldung nicht bestätigt:", error.message);
			return;
		}
	}
};
// server/games.ts
var login;
async function token(id, secret) {
	if (login?.id === id && Date.now() < login.until) return login.token;
	const res = await fetch("https://id.twitch.tv/oauth2/token", {
		method: "POST",
		body: new URLSearchParams({
			client_id: id,
			client_secret: secret,
			grant_type: "client_credentials"
		}),
		signal: AbortSignal.timeout(1e4)
	});
	if (!res.ok) throw new Error(`IGDB-Anmeldung antwortet mit ${res.status}`);
	const { access_token, expires_in } = await res.json();
	login = {
		id,
		token: access_token,
		until: Date.now() + (expires_in - 60) * 1e3
	};
	return access_token;
}
/** Bilder zu einem Spiel von IGDB. `undefined`: nichts gefunden */
async function gameArtwork(id, secret, title) {
	const res = await fetch("https://api.igdb.com/v4/games", {
		method: "POST",
		headers: {
			"Client-ID": id,
			Authorization: `Bearer ${await token(id, secret)}`
		},
		body: `fields name,total_rating_count,cover.image_id,screenshots.image_id,artworks.image_id,artworks.alpha_channel,artworks.width,artworks.height; search "${title.replace(/["\\;]/g, "")}"; limit 12;`,
		signal: AbortSignal.timeout(1e4)
	});
	if (!res.ok) throw new Error(`IGDB antwortet mit ${res.status}`);
	const wanted = plain$2(title);
	const score = (g) => (plain$2(g.name) === wanted ? 1e6 : plain$2(g.name).startsWith(wanted) ? 1e5 : 0) + (g.total_rating_count ?? 0);
	const game = (await res.json()).sort((a, b) => score(b) - score(a))[0];
	if (!game) return void 0;
	const image = (p) => p?.image_id ? `https://images.igdb.com/igdb/image/upload/t_1080p/${p.image_id}.webp` : void 0;
	const logo = game.artworks?.find((a) => a.alpha_channel && (a.width ?? 0) >= 2 * (a.height ?? 1));
	const picture = image(game.screenshots?.[0] ?? game.artworks?.find((a) => !a.alpha_channel) ?? game.cover);
	return picture || logo ? {
		picture,
		logo: image(logo)
	} : void 0;
}
// server/artwork.ts
var API = "https://api.themoviedb.org/3";
var IMAGES = "https://image.tmdb.org/t/p";
var KEEP$1 = 12096e5;
var plain$2 = (s = "") => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, " ").trim();
/** Bester Treffer: gleicher Name zählt am meisten, dann das Jahr, dann die Bekanntheit */
function bestHit(hits, title, year = "") {
	const wanted = plain$2(title);
	const score = (h) => {
		const names = [
			h.title,
			h.name,
			h.original_title,
			h.original_name
		].map(plain$2).filter(Boolean);
		const same = names.includes(wanted) ? 1e3 : names.some((n) => n.startsWith(wanted) || wanted.startsWith(n)) ? 400 : 0;
		const right = year && (h.release_date || h.first_air_date || "").startsWith(year) ? 300 : 0;
		return same ? same + right + Math.min(200, h.popularity ?? 0) : 0;
	};
	return hits.filter((h) => (h.media_type === "movie" || h.media_type === "tv") && score(h) > 0).sort((a, b) => score(b) - score(a))[0];
}
function bestLogo(logos) {
	const score = (i) => ({
		de: 40,
		en: 30
	})[i.iso_639_1 ?? ""] ?? (i.iso_639_1 ? 0 : 20);
	return logos.filter((i) => i.file_path && !i.file_path.endsWith(".svg")).sort((a, b) => score(b) + (b.vote_average ?? 0) - score(a) - (a.vote_average ?? 0))[0]?.file_path;
}
/** Leeres fällt weg, eine Bewertung aus zwei Stimmen sagt nichts */
function infoOf(d) {
	const info = {
		overview: String(d.overview ?? "").trim().slice(0, 1200) || void 0,
		rating: d.vote_count >= 10 && d.vote_average ? Math.round(d.vote_average * 10) / 10 : void 0,
		genres: (d.genres ?? []).map((g) => g.name).filter(Boolean).slice(0, 3),
		year: String(d.release_date || d.first_air_date || "").slice(0, 4) || void 0,
		minutes: d.runtime || void 0
	};
	return JSON.parse(JSON.stringify(info));
}
var cache;
var running = /* @__PURE__ */ new Map();
/** Nach einem neuen Schlüssel wird alles neu gesucht */
async function forgetArtwork(store) {
	cache = void 0;
	await rm(join(store.dir, "artwork.json"), { force: true });
}
/** Bei Filmen hat Fanart.tv oft die schöneren Schriftzüge */
async function fanart(key, id) {
	const res = await fetch(`https://webservice.fanart.tv/v3/movies/${id}?api_key=${key}`, { signal: AbortSignal.timeout(1e4) }).catch(() => void 0);
	if (!res?.ok) return {};
	const data = await res.json();
	const score = (i) => ({
		de: 3e6,
		en: 2e6
	})[i.lang ?? ""] ?? (!i.lang || i.lang === "00" ? 1e6 : 0);
	const best = (list = []) => list.filter((i) => i.url).sort((a, b) => score(b) + Number(b.likes ?? 0) - score(a) - Number(a.likes ?? 0))[0]?.url?.replace(/^http:/, "https:");
	return {
		logo: best(data.hdmovielogo) ?? best(data.movielogo),
		picture: data.moviebackground?.[0]?.url?.replace(/^http:/, "https:")
	};
}
/** Film- und Serienbilder von TMDB und Fanart.tv, Spiele von IGDB. Ohne Schlüssel oder Treffer leer. */
async function artwork(store, { tmdb = "", fanart: fan, igdbId, igdbSecret }, title, year, kind) {
	title = title.trim().slice(0, 120);
	year = /^\d{4}$/.test(year) ? year : "";
	const game = kind === "game";
	kind = kind === "tv" || kind === "movie" ? kind : "multi";
	const games = Boolean(game && igdbId && igdbSecret);
	if (!tmdb && !games || title.length < 2) return {};
	const file = join(store.dir, "artwork.json");
	cache ??= readFile(file, "utf8").then((raw) => JSON.parse(raw)).catch(() => ({}));
	const known = await cache;
	const key = `${plain$2(title)}|${year}|${game ? "game" : kind}|2`;
	if (known[key] && Date.now() - known[key].at < KEEP$1) return known[key].art;
	const active = running.get(key);
	if (active) return active;
	const get = async (path, query) => {
		const long = tmdb.length > 60;
		const params = new URLSearchParams(long ? query : {
			...query,
			api_key: tmdb
		});
		const res = await fetch(`${API}${path}?${params}`, {
			headers: long ? { Authorization: `Bearer ${tmdb}` } : {},
			signal: AbortSignal.timeout(1e4)
		});
		if (!res.ok) throw new Error(`TMDB antwortet mit ${res.status}`);
		return await res.json();
	};
	const film = async () => {
		const { results = [] } = await get(`/search/${kind}`, {
			query: title,
			language: "de-DE",
			...year && kind !== "multi" ? { [kind === "tv" ? "first_air_date_year" : "year"]: year } : {}
		});
		const hit = bestHit(results.map((h) => ({
			...h,
			media_type: h.media_type ?? kind
		})), title, year);
		const art = {};
		if (hit) {
			const more = await get(`/${hit.media_type}/${hit.id}`, {
				language: "de-DE",
				append_to_response: "images",
				include_image_language: "de,en,null"
			});
			const { backdrops = [], logos = [] } = more.images ?? {};
			art.info = infoOf(more);
			const clean = backdrops.filter((i) => !i.iso_639_1);
			const picture = (clean.length ? clean : backdrops).sort((a, b) => (b.vote_average ?? 0) - (a.vote_average ?? 0))[0]?.file_path;
			const logo = bestLogo(logos);
			if (picture) art.picture = `${IMAGES}/w1280${picture}`;
			if (logo) art.logo = `${IMAGES}/w500${logo}`;
			if (fan && hit.media_type === "movie") {
				const better = await fanart(fan, hit.id);
				art.logo = better.logo ?? art.logo;
				art.picture = better.picture ?? art.picture;
			}
		}
		return art;
	};
	const job = (async () => {
		const art = (games ? await gameArtwork(igdbId, igdbSecret, title) : void 0) ?? (tmdb ? await film() : {});
		known[key] = {
			at: Date.now(),
			art
		};
		const recent = Object.entries(known).sort((a, b) => b[1].at - a[1].at).slice(0, 400);
		await mkdir(store.dir, { recursive: true });
		await writeFile(file, JSON.stringify(Object.fromEntries(recent)), "utf8").catch(() => {});
		return art;
	})().catch((e) => {
		console.error("HorizonView: Filmbild nicht gefunden:", e.message);
		return {};
	}).finally(() => running.delete(key));
	running.set(key, job);
	return job;
}
// node_modules/js-yaml/dist/js-yaml.mjs
function getDefaultExportFromCjs(x) {
	return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, "default") ? x["default"] : x;
}
var jsYaml = {};
var loader = {};
var common = {};
var hasRequiredCommon;
function requireCommon() {
	if (hasRequiredCommon) return common;
	hasRequiredCommon = 1;
	function isNothing(subject) {
		return typeof subject === "undefined" || subject === null;
	}
	function isObject(subject) {
		return typeof subject === "object" && subject !== null;
	}
	function toArray(sequence) {
		if (Array.isArray(sequence)) return sequence;
		else if (isNothing(sequence)) return [];
		return [sequence];
	}
	function extend(target, source) {
		if (source) {
			const sourceKeys = Object.keys(source);
			for (let index = 0, length = sourceKeys.length; index < length; index += 1) {
				const key = sourceKeys[index];
				target[key] = source[key];
			}
		}
		return target;
	}
	function repeat(string, count) {
		let result = "";
		for (let cycle = 0; cycle < count; cycle += 1) result += string;
		return result;
	}
	function isNegativeZero(number) {
		return number === 0 && Number.NEGATIVE_INFINITY === 1 / number;
	}
	common.isNothing = isNothing;
	common.isObject = isObject;
	common.toArray = toArray;
	common.repeat = repeat;
	common.isNegativeZero = isNegativeZero;
	common.extend = extend;
	return common;
}
var exception;
var hasRequiredException;
function requireException() {
	if (hasRequiredException) return exception;
	hasRequiredException = 1;
	function formatError(exception2, compact) {
		let where = "";
		const message = exception2.reason || "(unknown reason)";
		if (!exception2.mark) return message;
		if (exception2.mark.name) where += "in \"" + exception2.mark.name + "\" ";
		where += "(" + (exception2.mark.line + 1) + ":" + (exception2.mark.column + 1) + ")";
		if (!compact && exception2.mark.snippet) where += "\n\n" + exception2.mark.snippet;
		return message + " " + where;
	}
	function YAMLException2(reason, mark) {
		Error.call(this);
		this.name = "YAMLException";
		this.reason = reason;
		this.mark = mark;
		this.message = formatError(this, false);
		if (Error.captureStackTrace) Error.captureStackTrace(this, this.constructor);
		else this.stack = (/* @__PURE__ */ new Error()).stack || "";
	}
	YAMLException2.prototype = Object.create(Error.prototype);
	YAMLException2.prototype.constructor = YAMLException2;
	YAMLException2.prototype.toString = function toString(compact) {
		return this.name + ": " + formatError(this, compact);
	};
	exception = YAMLException2;
	return exception;
}
var snippet;
var hasRequiredSnippet;
function requireSnippet() {
	if (hasRequiredSnippet) return snippet;
	hasRequiredSnippet = 1;
	const common2 = requireCommon();
	function getLine(buffer, lineStart, lineEnd, position, maxLineLength) {
		let head = "";
		let tail = "";
		const maxHalfLength = Math.floor(maxLineLength / 2) - 1;
		if (position - lineStart > maxHalfLength) {
			head = " ... ";
			lineStart = position - maxHalfLength + head.length;
		}
		if (lineEnd - position > maxHalfLength) {
			tail = " ...";
			lineEnd = position + maxHalfLength - tail.length;
		}
		return {
			str: head + buffer.slice(lineStart, lineEnd).replace(/\t/g, "→") + tail,
			pos: position - lineStart + head.length
		};
	}
	function padStart(string, max) {
		return common2.repeat(" ", max - string.length) + string;
	}
	function makeSnippet(mark, options) {
		options = Object.create(options || null);
		if (!mark.buffer) return null;
		if (!options.maxLength) options.maxLength = 79;
		if (typeof options.indent !== "number") options.indent = 1;
		if (typeof options.linesBefore !== "number") options.linesBefore = 3;
		if (typeof options.linesAfter !== "number") options.linesAfter = 2;
		const re = /\r?\n|\r|\0/g;
		const lineStarts = [0];
		const lineEnds = [];
		let match;
		let foundLineNo = -1;
		while (match = re.exec(mark.buffer)) {
			lineEnds.push(match.index);
			lineStarts.push(match.index + match[0].length);
			if (mark.position <= match.index && foundLineNo < 0) foundLineNo = lineStarts.length - 2;
		}
		if (foundLineNo < 0) foundLineNo = lineStarts.length - 1;
		let result = "";
		const lineNoLength = Math.min(mark.line + options.linesAfter, lineEnds.length).toString().length;
		const maxLineLength = options.maxLength - (options.indent + lineNoLength + 3);
		for (let i = 1; i <= options.linesBefore; i++) {
			if (foundLineNo - i < 0) break;
			const line2 = getLine(mark.buffer, lineStarts[foundLineNo - i], lineEnds[foundLineNo - i], mark.position - (lineStarts[foundLineNo] - lineStarts[foundLineNo - i]), maxLineLength);
			result = common2.repeat(" ", options.indent) + padStart((mark.line - i + 1).toString(), lineNoLength) + " | " + line2.str + "\n" + result;
		}
		const line = getLine(mark.buffer, lineStarts[foundLineNo], lineEnds[foundLineNo], mark.position, maxLineLength);
		result += common2.repeat(" ", options.indent) + padStart((mark.line + 1).toString(), lineNoLength) + " | " + line.str + "\n";
		result += common2.repeat("-", options.indent + lineNoLength + 3 + line.pos) + "^\n";
		for (let i = 1; i <= options.linesAfter; i++) {
			if (foundLineNo + i >= lineEnds.length) break;
			const line2 = getLine(mark.buffer, lineStarts[foundLineNo + i], lineEnds[foundLineNo + i], mark.position - (lineStarts[foundLineNo] - lineStarts[foundLineNo + i]), maxLineLength);
			result += common2.repeat(" ", options.indent) + padStart((mark.line + i + 1).toString(), lineNoLength) + " | " + line2.str + "\n";
		}
		return result.replace(/\n$/, "");
	}
	snippet = makeSnippet;
	return snippet;
}
var type;
var hasRequiredType;
function requireType() {
	if (hasRequiredType) return type;
	hasRequiredType = 1;
	const YAMLException2 = requireException();
	const TYPE_CONSTRUCTOR_OPTIONS = [
		"kind",
		"multi",
		"resolve",
		"construct",
		"instanceOf",
		"predicate",
		"represent",
		"representName",
		"defaultStyle",
		"styleAliases"
	];
	const YAML_NODE_KINDS = [
		"scalar",
		"sequence",
		"mapping"
	];
	function compileStyleAliases(map2) {
		const result = {};
		if (map2 !== null) Object.keys(map2).forEach(function(style) {
			map2[style].forEach(function(alias) {
				result[String(alias)] = style;
			});
		});
		return result;
	}
	function Type2(tag, options) {
		options = options || {};
		Object.keys(options).forEach(function(name) {
			if (TYPE_CONSTRUCTOR_OPTIONS.indexOf(name) === -1) throw new YAMLException2("Unknown option \"" + name + "\" is met in definition of \"" + tag + "\" YAML type.");
		});
		this.options = options;
		this.tag = tag;
		this.kind = options["kind"] || null;
		this.resolve = options["resolve"] || function() {
			return true;
		};
		this.construct = options["construct"] || function(data) {
			return data;
		};
		this.instanceOf = options["instanceOf"] || null;
		this.predicate = options["predicate"] || null;
		this.represent = options["represent"] || null;
		this.representName = options["representName"] || null;
		this.defaultStyle = options["defaultStyle"] || null;
		this.multi = options["multi"] || false;
		this.styleAliases = compileStyleAliases(options["styleAliases"] || null);
		if (YAML_NODE_KINDS.indexOf(this.kind) === -1) throw new YAMLException2("Unknown kind \"" + this.kind + "\" is specified for \"" + tag + "\" YAML type.");
	}
	type = Type2;
	return type;
}
var schema;
var hasRequiredSchema;
function requireSchema() {
	if (hasRequiredSchema) return schema;
	hasRequiredSchema = 1;
	const YAMLException2 = requireException();
	const Type2 = requireType();
	function compileList(schema2, name) {
		const result = [];
		schema2[name].forEach(function(currentType) {
			let newIndex = result.length;
			result.forEach(function(previousType, previousIndex) {
				if (previousType.tag === currentType.tag && previousType.kind === currentType.kind && previousType.multi === currentType.multi) newIndex = previousIndex;
			});
			result[newIndex] = currentType;
		});
		return result;
	}
	function compileMap() {
		const result = {
			scalar: {},
			sequence: {},
			mapping: {},
			fallback: {},
			multi: {
				scalar: [],
				sequence: [],
				mapping: [],
				fallback: []
			}
		};
		function collectType(type2) {
			if (type2.multi) {
				result.multi[type2.kind].push(type2);
				result.multi["fallback"].push(type2);
			} else result[type2.kind][type2.tag] = result["fallback"][type2.tag] = type2;
		}
		for (let index = 0, length = arguments.length; index < length; index += 1) arguments[index].forEach(collectType);
		return result;
	}
	function Schema2(definition) {
		return this.extend(definition);
	}
	Schema2.prototype.extend = function extend(definition) {
		let implicit = [];
		let explicit = [];
		if (definition instanceof Type2) explicit.push(definition);
		else if (Array.isArray(definition)) explicit = explicit.concat(definition);
		else if (definition && (Array.isArray(definition.implicit) || Array.isArray(definition.explicit))) {
			if (definition.implicit) implicit = implicit.concat(definition.implicit);
			if (definition.explicit) explicit = explicit.concat(definition.explicit);
		} else throw new YAMLException2("Schema.extend argument should be a Type, [ Type ], or a schema definition ({ implicit: [...], explicit: [...] })");
		implicit.forEach(function(type2) {
			if (!(type2 instanceof Type2)) throw new YAMLException2("Specified list of YAML types (or a single Type object) contains a non-Type object.");
			if (type2.loadKind && type2.loadKind !== "scalar") throw new YAMLException2("There is a non-scalar type in the implicit list of a schema. Implicit resolving of such types is not supported.");
			if (type2.multi) throw new YAMLException2("There is a multi type in the implicit list of a schema. Multi tags can only be listed as explicit.");
		});
		explicit.forEach(function(type2) {
			if (!(type2 instanceof Type2)) throw new YAMLException2("Specified list of YAML types (or a single Type object) contains a non-Type object.");
		});
		const result = Object.create(Schema2.prototype);
		result.implicit = (this.implicit || []).concat(implicit);
		result.explicit = (this.explicit || []).concat(explicit);
		result.compiledImplicit = compileList(result, "implicit");
		result.compiledExplicit = compileList(result, "explicit");
		result.compiledTypeMap = compileMap(result.compiledImplicit, result.compiledExplicit);
		return result;
	};
	schema = Schema2;
	return schema;
}
var str;
var hasRequiredStr;
function requireStr() {
	if (hasRequiredStr) return str;
	hasRequiredStr = 1;
	str = new (requireType())("tag:yaml.org,2002:str", {
		kind: "scalar",
		construct: function(data) {
			return data !== null ? data : "";
		}
	});
	return str;
}
var seq;
var hasRequiredSeq;
function requireSeq() {
	if (hasRequiredSeq) return seq;
	hasRequiredSeq = 1;
	seq = new (requireType())("tag:yaml.org,2002:seq", {
		kind: "sequence",
		construct: function(data) {
			return data !== null ? data : [];
		}
	});
	return seq;
}
var map;
var hasRequiredMap;
function requireMap() {
	if (hasRequiredMap) return map;
	hasRequiredMap = 1;
	map = new (requireType())("tag:yaml.org,2002:map", {
		kind: "mapping",
		construct: function(data) {
			return data !== null ? data : {};
		}
	});
	return map;
}
var failsafe;
var hasRequiredFailsafe;
function requireFailsafe() {
	if (hasRequiredFailsafe) return failsafe;
	hasRequiredFailsafe = 1;
	failsafe = new (requireSchema())({ explicit: [
		requireStr(),
		requireSeq(),
		requireMap()
	] });
	return failsafe;
}
var _null;
var hasRequired_null;
function require_null() {
	if (hasRequired_null) return _null;
	hasRequired_null = 1;
	function resolveYamlNull(data) {
		if (data === null) return true;
		const max = data.length;
		return max === 1 && data === "~" || max === 4 && (data === "null" || data === "Null" || data === "NULL");
	}
	function constructYamlNull() {
		return null;
	}
	function isNull(object) {
		return object === null;
	}
	_null = new (requireType())("tag:yaml.org,2002:null", {
		kind: "scalar",
		resolve: resolveYamlNull,
		construct: constructYamlNull,
		predicate: isNull,
		represent: {
			canonical: function() {
				return "~";
			},
			lowercase: function() {
				return "null";
			},
			uppercase: function() {
				return "NULL";
			},
			camelcase: function() {
				return "Null";
			},
			empty: function() {
				return "";
			}
		},
		defaultStyle: "lowercase"
	});
	return _null;
}
var bool;
var hasRequiredBool;
function requireBool() {
	if (hasRequiredBool) return bool;
	hasRequiredBool = 1;
	function resolveYamlBoolean(data) {
		if (data === null) return false;
		const max = data.length;
		return max === 4 && (data === "true" || data === "True" || data === "TRUE") || max === 5 && (data === "false" || data === "False" || data === "FALSE");
	}
	function constructYamlBoolean(data) {
		return data === "true" || data === "True" || data === "TRUE";
	}
	function isBoolean(object) {
		return Object.prototype.toString.call(object) === "[object Boolean]";
	}
	bool = new (requireType())("tag:yaml.org,2002:bool", {
		kind: "scalar",
		resolve: resolveYamlBoolean,
		construct: constructYamlBoolean,
		predicate: isBoolean,
		represent: {
			lowercase: function(object) {
				return object ? "true" : "false";
			},
			uppercase: function(object) {
				return object ? "TRUE" : "FALSE";
			},
			camelcase: function(object) {
				return object ? "True" : "False";
			}
		},
		defaultStyle: "lowercase"
	});
	return bool;
}
var int;
var hasRequiredInt;
function requireInt() {
	if (hasRequiredInt) return int;
	hasRequiredInt = 1;
	const common2 = requireCommon();
	function isHexCode(c) {
		return c >= 48 && c <= 57 || c >= 65 && c <= 70 || c >= 97 && c <= 102;
	}
	function isOctCode(c) {
		return c >= 48 && c <= 55;
	}
	function isDecCode(c) {
		return c >= 48 && c <= 57;
	}
	function resolveYamlInteger(data) {
		if (data === null) return false;
		const max = data.length;
		let index = 0;
		let hasDigits = false;
		if (!max) return false;
		let ch = data[index];
		if (ch === "-" || ch === "+") ch = data[++index];
		if (ch === "0") {
			if (index + 1 === max) return true;
			ch = data[++index];
			if (ch === "b") {
				index++;
				for (; index < max; index++) {
					ch = data[index];
					if (ch !== "0" && ch !== "1") return false;
					hasDigits = true;
				}
				return hasDigits && isFinite(parseYamlInteger(data));
			}
			if (ch === "x") {
				index++;
				for (; index < max; index++) {
					if (!isHexCode(data.charCodeAt(index))) return false;
					hasDigits = true;
				}
				return hasDigits && isFinite(parseYamlInteger(data));
			}
			if (ch === "o") {
				index++;
				for (; index < max; index++) {
					if (!isOctCode(data.charCodeAt(index))) return false;
					hasDigits = true;
				}
				return hasDigits && isFinite(parseYamlInteger(data));
			}
		}
		for (; index < max; index++) {
			if (!isDecCode(data.charCodeAt(index))) return false;
			hasDigits = true;
		}
		if (!hasDigits) return false;
		return isFinite(parseYamlInteger(data));
	}
	function parseYamlInteger(data) {
		let value = data;
		let sign = 1;
		let ch = value[0];
		if (ch === "-" || ch === "+") {
			if (ch === "-") sign = -1;
			value = value.slice(1);
			ch = value[0];
		}
		if (value === "0") return 0;
		if (ch === "0") {
			if (value[1] === "b") return sign * parseInt(value.slice(2), 2);
			if (value[1] === "x") return sign * parseInt(value.slice(2), 16);
			if (value[1] === "o") return sign * parseInt(value.slice(2), 8);
		}
		return sign * parseInt(value, 10);
	}
	function constructYamlInteger(data) {
		return parseYamlInteger(data);
	}
	function isInteger(object) {
		return Object.prototype.toString.call(object) === "[object Number]" && object % 1 === 0 && !common2.isNegativeZero(object);
	}
	int = new (requireType())("tag:yaml.org,2002:int", {
		kind: "scalar",
		resolve: resolveYamlInteger,
		construct: constructYamlInteger,
		predicate: isInteger,
		represent: {
			binary: function(obj) {
				return obj >= 0 ? "0b" + obj.toString(2) : "-0b" + obj.toString(2).slice(1);
			},
			octal: function(obj) {
				return obj >= 0 ? "0o" + obj.toString(8) : "-0o" + obj.toString(8).slice(1);
			},
			decimal: function(obj) {
				return obj.toString(10);
			},
			hexadecimal: function(obj) {
				return obj >= 0 ? "0x" + obj.toString(16).toUpperCase() : "-0x" + obj.toString(16).toUpperCase().slice(1);
			}
		},
		defaultStyle: "decimal",
		styleAliases: {
			binary: [2, "bin"],
			octal: [8, "oct"],
			decimal: [10, "dec"],
			hexadecimal: [16, "hex"]
		}
	});
	return int;
}
var float;
var hasRequiredFloat;
function requireFloat() {
	if (hasRequiredFloat) return float;
	hasRequiredFloat = 1;
	const common2 = requireCommon();
	const Type2 = requireType();
	const YAML_FLOAT_PATTERN = /* @__PURE__ */ new RegExp("^(?:[-+]?(?:[0-9]+)(?:\\.[0-9]*)?(?:[eE][-+]?[0-9]+)?|\\.[0-9]+(?:[eE][-+]?[0-9]+)?|[-+]?\\.(?:inf|Inf|INF)|\\.(?:nan|NaN|NAN))$");
	const YAML_FLOAT_SPECIAL_PATTERN = /* @__PURE__ */ new RegExp("^(?:[-+]?\\.(?:inf|Inf|INF)|\\.(?:nan|NaN|NAN))$");
	function resolveYamlFloat(data) {
		if (data === null) return false;
		if (!YAML_FLOAT_PATTERN.test(data)) return false;
		if (isFinite(parseFloat(data, 10))) return true;
		return YAML_FLOAT_SPECIAL_PATTERN.test(data);
	}
	function constructYamlFloat(data) {
		let value = data.toLowerCase();
		const sign = value[0] === "-" ? -1 : 1;
		if ("+-".indexOf(value[0]) >= 0) value = value.slice(1);
		if (value === ".inf") return sign === 1 ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
		else if (value === ".nan") return NaN;
		return sign * parseFloat(value, 10);
	}
	const SCIENTIFIC_WITHOUT_DOT = /^[-+]?[0-9]+e/;
	function representYamlFloat(object, style) {
		if (isNaN(object)) switch (style) {
			case "lowercase": return ".nan";
			case "uppercase": return ".NAN";
			case "camelcase": return ".NaN";
		}
		else if (Number.POSITIVE_INFINITY === object) switch (style) {
			case "lowercase": return ".inf";
			case "uppercase": return ".INF";
			case "camelcase": return ".Inf";
		}
		else if (Number.NEGATIVE_INFINITY === object) switch (style) {
			case "lowercase": return "-.inf";
			case "uppercase": return "-.INF";
			case "camelcase": return "-.Inf";
		}
		else if (common2.isNegativeZero(object)) return "-0.0";
		const res = object.toString(10);
		return SCIENTIFIC_WITHOUT_DOT.test(res) ? res.replace("e", ".e") : res;
	}
	function isFloat(object) {
		return Object.prototype.toString.call(object) === "[object Number]" && (object % 1 !== 0 || common2.isNegativeZero(object));
	}
	float = new Type2("tag:yaml.org,2002:float", {
		kind: "scalar",
		resolve: resolveYamlFloat,
		construct: constructYamlFloat,
		predicate: isFloat,
		represent: representYamlFloat,
		defaultStyle: "lowercase"
	});
	return float;
}
var json;
var hasRequiredJson;
function requireJson() {
	if (hasRequiredJson) return json;
	hasRequiredJson = 1;
	json = requireFailsafe().extend({ implicit: [
		require_null(),
		requireBool(),
		requireInt(),
		requireFloat()
	] });
	return json;
}
var core$1;
var hasRequiredCore;
function requireCore() {
	if (hasRequiredCore) return core$1;
	hasRequiredCore = 1;
	core$1 = requireJson();
	return core$1;
}
var timestamp;
var hasRequiredTimestamp;
function requireTimestamp() {
	if (hasRequiredTimestamp) return timestamp;
	hasRequiredTimestamp = 1;
	const Type2 = requireType();
	const YAML_DATE_REGEXP = /* @__PURE__ */ new RegExp("^([0-9][0-9][0-9][0-9])-([0-9][0-9])-([0-9][0-9])$");
	const YAML_TIMESTAMP_REGEXP = /* @__PURE__ */ new RegExp("^([0-9][0-9][0-9][0-9])-([0-9][0-9]?)-([0-9][0-9]?)(?:[Tt]|[ \\t]+)([0-9][0-9]?):([0-9][0-9]):([0-9][0-9])(?:\\.([0-9]*))?(?:[ \\t]*(Z|([-+])([0-9][0-9]?)(?::([0-9][0-9]))?))?$");
	function resolveYamlTimestamp(data) {
		if (data === null) return false;
		if (YAML_DATE_REGEXP.exec(data) !== null) return true;
		if (YAML_TIMESTAMP_REGEXP.exec(data) !== null) return true;
		return false;
	}
	function constructYamlTimestamp(data) {
		let fraction = 0;
		let delta = null;
		let match = YAML_DATE_REGEXP.exec(data);
		if (match === null) match = YAML_TIMESTAMP_REGEXP.exec(data);
		if (match === null) throw new Error("Date resolve error");
		const year = +match[1];
		const month = +match[2] - 1;
		const day = +match[3];
		if (!match[4]) return new Date(Date.UTC(year, month, day));
		const hour = +match[4];
		const minute = +match[5];
		const second = +match[6];
		if (match[7]) {
			fraction = match[7].slice(0, 3);
			while (fraction.length < 3) fraction += "0";
			fraction = +fraction;
		}
		if (match[9]) {
			const tzHour = +match[10];
			const tzMinute = +(match[11] || 0);
			delta = (tzHour * 60 + tzMinute) * 6e4;
			if (match[9] === "-") delta = -delta;
		}
		const date = new Date(Date.UTC(year, month, day, hour, minute, second, fraction));
		if (delta) date.setTime(date.getTime() - delta);
		return date;
	}
	function representYamlTimestamp(object) {
		return object.toISOString();
	}
	timestamp = new Type2("tag:yaml.org,2002:timestamp", {
		kind: "scalar",
		resolve: resolveYamlTimestamp,
		construct: constructYamlTimestamp,
		instanceOf: Date,
		represent: representYamlTimestamp
	});
	return timestamp;
}
var merge;
var hasRequiredMerge;
function requireMerge() {
	if (hasRequiredMerge) return merge;
	hasRequiredMerge = 1;
	function resolveYamlMerge(data) {
		return data === "<<" || data === null;
	}
	merge = new (requireType())("tag:yaml.org,2002:merge", {
		kind: "scalar",
		resolve: resolveYamlMerge
	});
	return merge;
}
var binary;
var hasRequiredBinary;
function requireBinary() {
	if (hasRequiredBinary) return binary;
	hasRequiredBinary = 1;
	const Type2 = requireType();
	const BASE64_MAP = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=\n\r";
	function resolveYamlBinary(data) {
		if (data === null) return false;
		let bitlen = 0;
		const max = data.length;
		const map2 = BASE64_MAP;
		for (let idx = 0; idx < max; idx++) {
			const code = map2.indexOf(data.charAt(idx));
			if (code > 64) continue;
			if (code < 0) return false;
			bitlen += 6;
		}
		return bitlen % 8 === 0;
	}
	function constructYamlBinary(data) {
		const input = data.replace(/[\r\n=]/g, "");
		const max = input.length;
		const map2 = BASE64_MAP;
		let bits = 0;
		const result = [];
		for (let idx = 0; idx < max; idx++) {
			if (idx % 4 === 0 && idx) {
				result.push(bits >> 16 & 255);
				result.push(bits >> 8 & 255);
				result.push(bits & 255);
			}
			bits = bits << 6 | map2.indexOf(input.charAt(idx));
		}
		const tailbits = max % 4 * 6;
		if (tailbits === 0) {
			result.push(bits >> 16 & 255);
			result.push(bits >> 8 & 255);
			result.push(bits & 255);
		} else if (tailbits === 18) {
			result.push(bits >> 10 & 255);
			result.push(bits >> 2 & 255);
		} else if (tailbits === 12) result.push(bits >> 4 & 255);
		return new Uint8Array(result);
	}
	function representYamlBinary(object) {
		let result = "";
		let bits = 0;
		const max = object.length;
		const map2 = BASE64_MAP;
		for (let idx = 0; idx < max; idx++) {
			if (idx % 3 === 0 && idx) {
				result += map2[bits >> 18 & 63];
				result += map2[bits >> 12 & 63];
				result += map2[bits >> 6 & 63];
				result += map2[bits & 63];
			}
			bits = (bits << 8) + object[idx];
		}
		const tail = max % 3;
		if (tail === 0) {
			result += map2[bits >> 18 & 63];
			result += map2[bits >> 12 & 63];
			result += map2[bits >> 6 & 63];
			result += map2[bits & 63];
		} else if (tail === 2) {
			result += map2[bits >> 10 & 63];
			result += map2[bits >> 4 & 63];
			result += map2[bits << 2 & 63];
			result += map2[64];
		} else if (tail === 1) {
			result += map2[bits >> 2 & 63];
			result += map2[bits << 4 & 63];
			result += map2[64];
			result += map2[64];
		}
		return result;
	}
	function isBinary(obj) {
		return Object.prototype.toString.call(obj) === "[object Uint8Array]";
	}
	binary = new Type2("tag:yaml.org,2002:binary", {
		kind: "scalar",
		resolve: resolveYamlBinary,
		construct: constructYamlBinary,
		predicate: isBinary,
		represent: representYamlBinary
	});
	return binary;
}
var omap;
var hasRequiredOmap;
function requireOmap() {
	if (hasRequiredOmap) return omap;
	hasRequiredOmap = 1;
	const Type2 = requireType();
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	const _toString = Object.prototype.toString;
	function resolveYamlOmap(data) {
		if (data === null) return true;
		const objectKeys = {};
		const object = data;
		for (let index = 0, length = object.length; index < length; index += 1) {
			const pair = object[index];
			let pairHasKey = false;
			if (_toString.call(pair) !== "[object Object]") return false;
			let pairKey;
			for (pairKey in pair) if (_hasOwnProperty.call(pair, pairKey)) {
				if (!pairHasKey) pairHasKey = true;
				else return false;
			}
			if (!pairHasKey) return false;
			if (_hasOwnProperty.call(objectKeys, pairKey)) return false;
			Object.defineProperty(objectKeys, pairKey, { value: true });
		}
		return true;
	}
	function constructYamlOmap(data) {
		return data !== null ? data : [];
	}
	omap = new Type2("tag:yaml.org,2002:omap", {
		kind: "sequence",
		resolve: resolveYamlOmap,
		construct: constructYamlOmap
	});
	return omap;
}
var pairs;
var hasRequiredPairs;
function requirePairs() {
	if (hasRequiredPairs) return pairs;
	hasRequiredPairs = 1;
	const Type2 = requireType();
	const _toString = Object.prototype.toString;
	function resolveYamlPairs(data) {
		if (data === null) return true;
		const object = data;
		const result = new Array(object.length);
		for (let index = 0, length = object.length; index < length; index += 1) {
			const pair = object[index];
			if (_toString.call(pair) !== "[object Object]") return false;
			const keys = Object.keys(pair);
			if (keys.length !== 1) return false;
			result[index] = [keys[0], pair[keys[0]]];
		}
		return true;
	}
	function constructYamlPairs(data) {
		if (data === null) return [];
		const object = data;
		const result = new Array(object.length);
		for (let index = 0, length = object.length; index < length; index += 1) {
			const pair = object[index];
			const keys = Object.keys(pair);
			result[index] = [keys[0], pair[keys[0]]];
		}
		return result;
	}
	pairs = new Type2("tag:yaml.org,2002:pairs", {
		kind: "sequence",
		resolve: resolveYamlPairs,
		construct: constructYamlPairs
	});
	return pairs;
}
var set;
var hasRequiredSet;
function requireSet() {
	if (hasRequiredSet) return set;
	hasRequiredSet = 1;
	const Type2 = requireType();
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	function resolveYamlSet(data) {
		if (data === null) return true;
		const object = data;
		for (const key in object) if (_hasOwnProperty.call(object, key)) {
			if (object[key] !== null) return false;
		}
		return true;
	}
	function constructYamlSet(data) {
		return data !== null ? data : {};
	}
	set = new Type2("tag:yaml.org,2002:set", {
		kind: "mapping",
		resolve: resolveYamlSet,
		construct: constructYamlSet
	});
	return set;
}
var _default;
var hasRequired_default;
function require_default() {
	if (hasRequired_default) return _default;
	hasRequired_default = 1;
	_default = requireCore().extend({
		implicit: [requireTimestamp(), requireMerge()],
		explicit: [
			requireBinary(),
			requireOmap(),
			requirePairs(),
			requireSet()
		]
	});
	return _default;
}
var hasRequiredLoader;
function requireLoader() {
	if (hasRequiredLoader) return loader;
	hasRequiredLoader = 1;
	const common2 = requireCommon();
	const YAMLException2 = requireException();
	const makeSnippet = requireSnippet();
	const DEFAULT_SCHEMA2 = require_default();
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	const CONTEXT_FLOW_IN = 1;
	const CONTEXT_FLOW_OUT = 2;
	const CONTEXT_BLOCK_IN = 3;
	const CONTEXT_BLOCK_OUT = 4;
	const CHOMPING_CLIP = 1;
	const CHOMPING_STRIP = 2;
	const CHOMPING_KEEP = 3;
	const MAX_SEQ_KEY_ITEMS = 20;
	const MAX_SEQ_KEY_LENGTH = 256;
	const PATTERN_NON_PRINTABLE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x84\x86-\x9F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/;
	const PATTERN_NON_ASCII_LINE_BREAKS = /[\x85\u2028\u2029]/;
	const PATTERN_FLOW_INDICATORS = /[,\[\]{}]/;
	const PATTERN_TAG_HANDLE = /^(?:!|!!|![0-9A-Za-z-]+!)$/;
	const PATTERN_TAG_URI = /^(?:!|[^,\[\]{}])(?:%[0-9a-f]{2}|[0-9a-z\-#;/?:@&=+$,_.!~*'()\[\]])*$/i;
	function _class(obj) {
		return Object.prototype.toString.call(obj);
	}
	function isEol(c) {
		return c === 10 || c === 13;
	}
	function isWhiteSpace(c) {
		return c === 9 || c === 32;
	}
	function isWsOrEol(c) {
		return c === 9 || c === 32 || c === 10 || c === 13;
	}
	function isFlowIndicator(c) {
		return c === 44 || c === 91 || c === 93 || c === 123 || c === 125;
	}
	function fromHexCode(c) {
		if (c >= 48 && c <= 57) return c - 48;
		const lc = c | 32;
		if (lc >= 97 && lc <= 102) return lc - 97 + 10;
		return -1;
	}
	function escapedHexLen(c) {
		if (c === 120) return 2;
		if (c === 117) return 4;
		if (c === 85) return 8;
		return 0;
	}
	function fromDecimalCode(c) {
		if (c >= 48 && c <= 57) return c - 48;
		return -1;
	}
	function simpleEscapeSequence(c) {
		switch (c) {
			case 48: return "\0";
			case 97: return "\x07";
			case 98: return "\b";
			case 116: return "	";
			case 9: return "	";
			case 110: return "\n";
			case 118: return "\v";
			case 102: return "\f";
			case 114: return "\r";
			case 101: return "\x1B";
			case 32: return " ";
			case 34: return "\"";
			case 47: return "/";
			case 92: return "\\";
			case 78: return "";
			case 95: return "\xA0";
			case 76: return "\u2028";
			case 80: return "\u2029";
			default: return "";
		}
	}
	function charFromCodepoint(c) {
		if (c <= 65535) return String.fromCharCode(c);
		return String.fromCharCode((c - 65536 >> 10) + 55296, (c - 65536 & 1023) + 56320);
	}
	function setProperty(object, key, value) {
		if (key === "__proto__") Object.defineProperty(object, key, {
			configurable: true,
			enumerable: true,
			writable: true,
			value
		});
		else object[key] = value;
	}
	const simpleEscapeCheck = new Array(256);
	const simpleEscapeMap = new Array(256);
	for (let i = 0; i < 256; i++) {
		simpleEscapeCheck[i] = simpleEscapeSequence(i) ? 1 : 0;
		simpleEscapeMap[i] = simpleEscapeSequence(i);
	}
	function State(input, options) {
		this.input = input;
		this.filename = options["filename"] || null;
		this.schema = options["schema"] || DEFAULT_SCHEMA2;
		this.onWarning = options["onWarning"] || null;
		this.legacy = options["legacy"] || false;
		this.json = options["json"] || false;
		this.listener = options["listener"] || null;
		this.maxDepth = typeof options["maxDepth"] === "number" ? options["maxDepth"] : 100;
		this.maxTotalMergeKeys = typeof options["maxTotalMergeKeys"] === "number" ? options["maxTotalMergeKeys"] : 1e4;
		this.implicitTypes = this.schema.compiledImplicit;
		this.typeMap = this.schema.compiledTypeMap;
		this.length = input.length;
		this.position = 0;
		this.line = 0;
		this.lineStart = 0;
		this.lineIndent = 0;
		this.depth = 0;
		this.totalMergeKeys = 0;
		this.firstTabInLine = -1;
		this.documents = [];
		this.anchorMapTransactions = [];
	}
	function generateError(state, message) {
		const mark = {
			name: state.filename,
			buffer: state.input.slice(0, -1),
			position: state.position,
			line: state.line,
			column: state.position - state.lineStart
		};
		mark.snippet = makeSnippet(mark);
		return new YAMLException2(message, mark);
	}
	function throwError(state, message) {
		throw generateError(state, message);
	}
	function throwWarning(state, message) {
		if (state.onWarning) state.onWarning.call(null, generateError(state, message));
	}
	function storeAnchor(state, name, value) {
		const transactions = state.anchorMapTransactions;
		if (transactions.length !== 0) {
			const transaction = transactions[transactions.length - 1];
			if (!_hasOwnProperty.call(transaction, name)) transaction[name] = {
				existed: _hasOwnProperty.call(state.anchorMap, name),
				value: state.anchorMap[name]
			};
		}
		state.anchorMap[name] = value;
	}
	function beginAnchorTransaction(state) {
		state.anchorMapTransactions.push(/* @__PURE__ */ Object.create(null));
	}
	function commitAnchorTransaction(state) {
		const transaction = state.anchorMapTransactions.pop();
		const transactions = state.anchorMapTransactions;
		if (transactions.length === 0) return;
		const parent = transactions[transactions.length - 1];
		const names = Object.keys(transaction);
		for (let index = 0, length = names.length; index < length; index += 1) {
			const name = names[index];
			if (!_hasOwnProperty.call(parent, name)) parent[name] = transaction[name];
		}
	}
	function rollbackAnchorTransaction(state) {
		const transaction = state.anchorMapTransactions.pop();
		const names = Object.keys(transaction);
		for (let index = names.length - 1; index >= 0; index -= 1) {
			const entry = transaction[names[index]];
			if (entry.existed) state.anchorMap[names[index]] = entry.value;
			else delete state.anchorMap[names[index]];
		}
	}
	function snapshotState(state) {
		return {
			position: state.position,
			line: state.line,
			lineStart: state.lineStart,
			lineIndent: state.lineIndent,
			firstTabInLine: state.firstTabInLine,
			tag: state.tag,
			anchor: state.anchor,
			kind: state.kind,
			result: state.result
		};
	}
	function restoreState(state, snapshot) {
		state.position = snapshot.position;
		state.line = snapshot.line;
		state.lineStart = snapshot.lineStart;
		state.lineIndent = snapshot.lineIndent;
		state.firstTabInLine = snapshot.firstTabInLine;
		state.tag = snapshot.tag;
		state.anchor = snapshot.anchor;
		state.kind = snapshot.kind;
		state.result = snapshot.result;
	}
	const directiveHandlers = {
		YAML: function handleYamlDirective(state, name, args) {
			if (state.version !== null) throwError(state, "duplication of %YAML directive");
			if (args.length !== 1) throwError(state, "YAML directive accepts exactly one argument");
			const match = /^([0-9]+)\.([0-9]+)$/.exec(args[0]);
			if (match === null) throwError(state, "ill-formed argument of the YAML directive");
			const major = parseInt(match[1], 10);
			const minor = parseInt(match[2], 10);
			if (major !== 1) throwError(state, "unacceptable YAML version of the document");
			state.version = args[0];
			state.checkLineBreaks = minor < 2;
			if (minor !== 1 && minor !== 2) throwWarning(state, "unsupported YAML version of the document");
		},
		TAG: function handleTagDirective(state, name, args) {
			let prefix;
			if (args.length !== 2) throwError(state, "TAG directive accepts exactly two arguments");
			const handle = args[0];
			prefix = args[1];
			if (!PATTERN_TAG_HANDLE.test(handle)) throwError(state, "ill-formed tag handle (first argument) of the TAG directive");
			if (_hasOwnProperty.call(state.tagMap, handle)) throwError(state, "there is a previously declared suffix for \"" + handle + "\" tag handle");
			if (!PATTERN_TAG_URI.test(prefix)) throwError(state, "ill-formed tag prefix (second argument) of the TAG directive");
			try {
				prefix = decodeURIComponent(prefix);
			} catch (err) {
				throwError(state, "tag prefix is malformed: " + prefix);
			}
			state.tagMap[handle] = prefix;
		}
	};
	function captureSegment(state, start, end, checkJson) {
		if (start < end) {
			const _result = state.input.slice(start, end);
			if (checkJson) for (let _position = 0, _length = _result.length; _position < _length; _position += 1) {
				const _character = _result.charCodeAt(_position);
				if (!(_character === 9 || _character >= 32 && _character <= 1114111)) throwError(state, "expected valid JSON character");
			}
			else if (PATTERN_NON_PRINTABLE.test(_result)) throwError(state, "the stream contains non-printable characters");
			state.result += _result;
		}
	}
	function chargeMergeWork(state) {
		state.totalMergeKeys++;
		if (state.maxTotalMergeKeys !== -1 && state.totalMergeKeys > state.maxTotalMergeKeys) throwError(state, "merge keys exceeded maxTotalMergeKeys (" + state.maxTotalMergeKeys + ")");
	}
	function mergeMappings(state, destination, source, overridableKeys) {
		if (!common2.isObject(source)) throwError(state, "cannot merge mappings; the provided source object is unacceptable");
		chargeMergeWork(state);
		const sourceKeys = Object.keys(source);
		for (let index = 0, quantity = sourceKeys.length; index < quantity; index += 1) {
			const key = sourceKeys[index];
			chargeMergeWork(state);
			if (!_hasOwnProperty.call(destination, key)) {
				setProperty(destination, key, source[key]);
				overridableKeys[key] = true;
			}
		}
	}
	function normalizeKey(key) {
		if (Array.isArray(key)) {
			let result = "";
			for (let index = 0; index < key.length; index++) {
				if (index === MAX_SEQ_KEY_ITEMS || result.length === MAX_SEQ_KEY_LENGTH) return result + "...";
				let item = key[index];
				if (Array.isArray(item)) return null;
				if (index > 0) result += ",";
				const remaining = MAX_SEQ_KEY_LENGTH - result.length;
				if (item === null || item === void 0) item = "";
				else if (typeof item === "object") {
					const cls = _class(item);
					if (cls === "[object Object]") item = "[object Object]";
					else if (cls === "[object Uint8Array]") item = "[Binary]";
				}
				const part = String(item);
				if (part.length > remaining) return result + part.slice(0, remaining) + "...";
				result += part;
			}
			return result;
		}
		if (typeof key === "object" && key !== null) {
			const cls = _class(key);
			if (cls === "[object Object]") return "[object Object]";
			if (cls === "[object Uint8Array]") return null;
		}
		return String(key);
	}
	function storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, valueNode, startLine, startLineStart, startPos) {
		const normalizedKey = normalizeKey(keyNode);
		if (normalizedKey === null) throwError(state, Array.isArray(keyNode) ? "nested arrays are not supported inside keys" : "binary keys are not supported");
		keyNode = normalizedKey;
		if (_result === null) _result = {};
		if (keyTag === "tag:yaml.org,2002:merge") {
			if (Array.isArray(valueNode)) {
				if (valueNode.length > 100) throwError(state, "abnormal merge sequence size");
				for (let index = 0, quantity = valueNode.length; index < quantity; index += 1) mergeMappings(state, _result, valueNode[index], overridableKeys);
			} else mergeMappings(state, _result, valueNode, overridableKeys);
		} else {
			if (!state.json && !_hasOwnProperty.call(overridableKeys, keyNode) && _hasOwnProperty.call(_result, keyNode)) {
				state.line = startLine || state.line;
				state.lineStart = startLineStart || state.lineStart;
				state.position = startPos || state.position;
				throwError(state, "duplicated mapping key");
			}
			setProperty(_result, keyNode, valueNode);
			delete overridableKeys[keyNode];
		}
		return _result;
	}
	function readLineBreak(state) {
		const ch = state.input.charCodeAt(state.position);
		if (ch === 10) state.position++;
		else if (ch === 13) {
			state.position++;
			if (state.input.charCodeAt(state.position) === 10) state.position++;
		} else throwError(state, "a line break is expected");
		state.line += 1;
		state.lineStart = state.position;
		state.firstTabInLine = -1;
	}
	function skipSeparationSpace(state, allowComments, checkIndent) {
		let lineBreaks = 0;
		let ch = state.input.charCodeAt(state.position);
		while (ch !== 0) {
			while (isWhiteSpace(ch)) {
				if (ch === 9 && state.firstTabInLine === -1) state.firstTabInLine = state.position;
				ch = state.input.charCodeAt(++state.position);
			}
			if (allowComments && ch === 35) do
				ch = state.input.charCodeAt(++state.position);
			while (ch !== 10 && ch !== 13 && ch !== 0);
			if (isEol(ch)) {
				readLineBreak(state);
				ch = state.input.charCodeAt(state.position);
				lineBreaks++;
				state.lineIndent = 0;
				while (ch === 32) {
					state.lineIndent++;
					ch = state.input.charCodeAt(++state.position);
				}
			} else break;
		}
		if (checkIndent !== -1 && lineBreaks !== 0 && state.lineIndent < checkIndent) throwWarning(state, "deficient indentation");
		return lineBreaks;
	}
	function testDocumentSeparator(state) {
		let _position = state.position;
		let ch = state.input.charCodeAt(_position);
		if ((ch === 45 || ch === 46) && ch === state.input.charCodeAt(_position + 1) && ch === state.input.charCodeAt(_position + 2)) {
			_position += 3;
			ch = state.input.charCodeAt(_position);
			if (ch === 0 || isWsOrEol(ch)) return true;
		}
		return false;
	}
	function writeFoldedLines(state, count) {
		if (count === 1) state.result += " ";
		else if (count > 1) state.result += common2.repeat("\n", count - 1);
	}
	function readPlainScalar(state, nodeIndent, withinFlowCollection) {
		let captureStart;
		let captureEnd;
		let hasPendingContent;
		let _line;
		let _lineStart;
		let _lineIndent;
		const _kind = state.kind;
		const _result = state.result;
		let ch = state.input.charCodeAt(state.position);
		if (isWsOrEol(ch) || isFlowIndicator(ch) || ch === 35 || ch === 38 || ch === 42 || ch === 33 || ch === 124 || ch === 62 || ch === 39 || ch === 34 || ch === 37 || ch === 64 || ch === 96) return false;
		if (ch === 63 || ch === 45) {
			const following = state.input.charCodeAt(state.position + 1);
			if (isWsOrEol(following) || withinFlowCollection && isFlowIndicator(following)) return false;
		}
		state.kind = "scalar";
		state.result = "";
		captureStart = captureEnd = state.position;
		hasPendingContent = false;
		while (ch !== 0) {
			if (ch === 58) {
				const following = state.input.charCodeAt(state.position + 1);
				if (isWsOrEol(following) || withinFlowCollection && isFlowIndicator(following)) break;
			} else if (ch === 35) {
				if (isWsOrEol(state.input.charCodeAt(state.position - 1))) break;
			} else if (state.position === state.lineStart && testDocumentSeparator(state) || withinFlowCollection && isFlowIndicator(ch)) break;
			else if (isEol(ch)) {
				_line = state.line;
				_lineStart = state.lineStart;
				_lineIndent = state.lineIndent;
				skipSeparationSpace(state, false, -1);
				if (state.lineIndent >= nodeIndent) {
					hasPendingContent = true;
					ch = state.input.charCodeAt(state.position);
					continue;
				} else {
					state.position = captureEnd;
					state.line = _line;
					state.lineStart = _lineStart;
					state.lineIndent = _lineIndent;
					break;
				}
			}
			if (hasPendingContent) {
				captureSegment(state, captureStart, captureEnd, false);
				writeFoldedLines(state, state.line - _line);
				captureStart = captureEnd = state.position;
				hasPendingContent = false;
			}
			if (!isWhiteSpace(ch)) captureEnd = state.position + 1;
			ch = state.input.charCodeAt(++state.position);
		}
		captureSegment(state, captureStart, captureEnd, false);
		if (state.result) return true;
		state.kind = _kind;
		state.result = _result;
		return false;
	}
	function readSingleQuotedScalar(state, nodeIndent) {
		let captureStart;
		let captureEnd;
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 39) return false;
		state.kind = "scalar";
		state.result = "";
		state.position++;
		captureStart = captureEnd = state.position;
		while ((ch = state.input.charCodeAt(state.position)) !== 0) if (ch === 39) {
			captureSegment(state, captureStart, state.position, true);
			ch = state.input.charCodeAt(++state.position);
			if (ch === 39) {
				captureStart = state.position;
				state.position++;
				captureEnd = state.position;
			} else return true;
		} else if (isEol(ch)) {
			captureSegment(state, captureStart, captureEnd, true);
			writeFoldedLines(state, skipSeparationSpace(state, false, nodeIndent));
			captureStart = captureEnd = state.position;
		} else if (state.position === state.lineStart && testDocumentSeparator(state)) throwError(state, "unexpected end of the document within a single quoted scalar");
		else {
			state.position++;
			if (!isWhiteSpace(ch)) captureEnd = state.position;
		}
		throwError(state, "unexpected end of the stream within a single quoted scalar");
	}
	function readDoubleQuotedScalar(state, nodeIndent) {
		let captureStart;
		let captureEnd;
		let tmp;
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 34) return false;
		state.kind = "scalar";
		state.result = "";
		state.position++;
		captureStart = captureEnd = state.position;
		while ((ch = state.input.charCodeAt(state.position)) !== 0) if (ch === 34) {
			captureSegment(state, captureStart, state.position, true);
			state.position++;
			return true;
		} else if (ch === 92) {
			captureSegment(state, captureStart, state.position, true);
			ch = state.input.charCodeAt(++state.position);
			if (isEol(ch)) skipSeparationSpace(state, false, nodeIndent);
			else if (ch < 256 && simpleEscapeCheck[ch]) {
				state.result += simpleEscapeMap[ch];
				state.position++;
			} else if ((tmp = escapedHexLen(ch)) > 0) {
				let hexLength = tmp;
				let hexResult = 0;
				for (; hexLength > 0; hexLength--) {
					ch = state.input.charCodeAt(++state.position);
					if ((tmp = fromHexCode(ch)) >= 0) hexResult = (hexResult << 4) + tmp;
					else throwError(state, "expected hexadecimal character");
				}
				state.result += charFromCodepoint(hexResult);
				state.position++;
			} else throwError(state, "unknown escape sequence");
			captureStart = captureEnd = state.position;
		} else if (isEol(ch)) {
			captureSegment(state, captureStart, captureEnd, true);
			writeFoldedLines(state, skipSeparationSpace(state, false, nodeIndent));
			captureStart = captureEnd = state.position;
		} else if (state.position === state.lineStart && testDocumentSeparator(state)) throwError(state, "unexpected end of the document within a double quoted scalar");
		else {
			state.position++;
			if (!isWhiteSpace(ch)) captureEnd = state.position;
		}
		throwError(state, "unexpected end of the stream within a double quoted scalar");
	}
	function readFlowCollection(state, nodeIndent) {
		let readNext = true;
		let _line;
		let _lineStart;
		let _pos;
		const _tag = state.tag;
		let _result;
		const _anchor = state.anchor;
		let terminator;
		let isPair;
		let isExplicitPair;
		let isMapping;
		const overridableKeys = /* @__PURE__ */ Object.create(null);
		let keyNode;
		let keyTag;
		let valueNode;
		let ch = state.input.charCodeAt(state.position);
		if (ch === 91) {
			terminator = 93;
			isMapping = false;
			_result = [];
		} else if (ch === 123) {
			terminator = 125;
			isMapping = true;
			_result = {};
		} else return false;
		if (state.anchor !== null) storeAnchor(state, state.anchor, _result);
		ch = state.input.charCodeAt(++state.position);
		while (ch !== 0) {
			skipSeparationSpace(state, true, nodeIndent);
			ch = state.input.charCodeAt(state.position);
			if (ch === terminator) {
				state.position++;
				state.tag = _tag;
				state.anchor = _anchor;
				state.kind = isMapping ? "mapping" : "sequence";
				state.result = _result;
				return true;
			} else if (!readNext) throwError(state, "missed comma between flow collection entries");
			else if (ch === 44) throwError(state, "expected the node content, but found ','");
			keyTag = keyNode = valueNode = null;
			isPair = isExplicitPair = false;
			if (ch === 63) {
				if (isWsOrEol(state.input.charCodeAt(state.position + 1))) {
					isPair = isExplicitPair = true;
					state.position++;
					skipSeparationSpace(state, true, nodeIndent);
				}
			}
			_line = state.line;
			_lineStart = state.lineStart;
			_pos = state.position;
			composeNode(state, nodeIndent, CONTEXT_FLOW_IN, false, true);
			keyTag = state.tag;
			keyNode = state.result;
			skipSeparationSpace(state, true, nodeIndent);
			ch = state.input.charCodeAt(state.position);
			if ((isExplicitPair || state.line === _line) && ch === 58) {
				isPair = true;
				ch = state.input.charCodeAt(++state.position);
				skipSeparationSpace(state, true, nodeIndent);
				composeNode(state, nodeIndent, CONTEXT_FLOW_IN, false, true);
				valueNode = state.result;
			}
			if (isMapping) storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, valueNode, _line, _lineStart, _pos);
			else if (isPair) _result.push(storeMappingPair(state, null, overridableKeys, keyTag, keyNode, valueNode, _line, _lineStart, _pos));
			else _result.push(keyNode);
			skipSeparationSpace(state, true, nodeIndent);
			ch = state.input.charCodeAt(state.position);
			if (ch === 44) {
				readNext = true;
				ch = state.input.charCodeAt(++state.position);
			} else readNext = false;
		}
		throwError(state, "unexpected end of the stream within a flow collection");
	}
	function readBlockScalar(state, nodeIndent) {
		let folding;
		let chomping = CHOMPING_CLIP;
		let didReadContent = false;
		let detectedIndent = false;
		let textIndent = nodeIndent;
		let emptyLines = 0;
		let atMoreIndented = false;
		let tmp;
		let ch = state.input.charCodeAt(state.position);
		if (ch === 124) folding = false;
		else if (ch === 62) folding = true;
		else return false;
		state.kind = "scalar";
		state.result = "";
		while (ch !== 0) {
			ch = state.input.charCodeAt(++state.position);
			if (ch === 43 || ch === 45) {
				if (CHOMPING_CLIP === chomping) chomping = ch === 43 ? CHOMPING_KEEP : CHOMPING_STRIP;
				else throwError(state, "repeat of a chomping mode identifier");
			} else if ((tmp = fromDecimalCode(ch)) >= 0) {
				if (tmp === 0) throwError(state, "bad explicit indentation width of a block scalar; it cannot be less than one");
				else if (!detectedIndent) {
					textIndent = nodeIndent + tmp - 1;
					detectedIndent = true;
				} else throwError(state, "repeat of an indentation width identifier");
			} else break;
		}
		if (isWhiteSpace(ch)) {
			do
				ch = state.input.charCodeAt(++state.position);
			while (isWhiteSpace(ch));
			if (ch === 35) do
				ch = state.input.charCodeAt(++state.position);
			while (!isEol(ch) && ch !== 0);
		}
		while (ch !== 0) {
			readLineBreak(state);
			state.lineIndent = 0;
			ch = state.input.charCodeAt(state.position);
			while ((!detectedIndent || state.lineIndent < textIndent) && ch === 32) {
				state.lineIndent++;
				ch = state.input.charCodeAt(++state.position);
			}
			if (!detectedIndent && state.lineIndent > textIndent) textIndent = state.lineIndent;
			if (isEol(ch)) {
				emptyLines++;
				continue;
			}
			if (!detectedIndent && textIndent === 0) throwError(state, "missing indentation for block scalar");
			if (state.lineIndent < textIndent) {
				if (chomping === CHOMPING_KEEP) state.result += common2.repeat("\n", didReadContent ? 1 + emptyLines : emptyLines);
				else if (chomping === CHOMPING_CLIP) {
					if (didReadContent) state.result += "\n";
				}
				break;
			}
			if (folding) {
				if (isWhiteSpace(ch)) {
					atMoreIndented = true;
					state.result += common2.repeat("\n", didReadContent ? 1 + emptyLines : emptyLines);
				} else if (atMoreIndented) {
					atMoreIndented = false;
					state.result += common2.repeat("\n", emptyLines + 1);
				} else if (emptyLines === 0) {
					if (didReadContent) state.result += " ";
				} else state.result += common2.repeat("\n", emptyLines);
			} else state.result += common2.repeat("\n", didReadContent ? 1 + emptyLines : emptyLines);
			didReadContent = true;
			detectedIndent = true;
			emptyLines = 0;
			const captureStart = state.position;
			while (!isEol(ch) && ch !== 0) ch = state.input.charCodeAt(++state.position);
			captureSegment(state, captureStart, state.position, false);
		}
		return true;
	}
	function readBlockSequence(state, nodeIndent) {
		const _tag = state.tag;
		const _anchor = state.anchor;
		const _result = [];
		let detected = false;
		if (state.firstTabInLine !== -1) return false;
		if (state.anchor !== null) storeAnchor(state, state.anchor, _result);
		let ch = state.input.charCodeAt(state.position);
		while (ch !== 0) {
			if (state.firstTabInLine !== -1) {
				state.position = state.firstTabInLine;
				throwError(state, "tab characters must not be used in indentation");
			}
			if (ch !== 45) break;
			if (!isWsOrEol(state.input.charCodeAt(state.position + 1))) break;
			detected = true;
			state.position++;
			if (skipSeparationSpace(state, true, -1)) {
				if (state.lineIndent <= nodeIndent) {
					_result.push(null);
					ch = state.input.charCodeAt(state.position);
					continue;
				}
			}
			const _line = state.line;
			composeNode(state, nodeIndent, CONTEXT_BLOCK_IN, false, true);
			_result.push(state.result);
			skipSeparationSpace(state, true, -1);
			ch = state.input.charCodeAt(state.position);
			if ((state.line === _line || state.lineIndent > nodeIndent) && ch !== 0) throwError(state, "bad indentation of a sequence entry");
			else if (state.lineIndent < nodeIndent) break;
		}
		if (detected) {
			state.tag = _tag;
			state.anchor = _anchor;
			state.kind = "sequence";
			state.result = _result;
			return true;
		}
		return false;
	}
	function readBlockMapping(state, nodeIndent, flowIndent) {
		let allowCompact;
		let _keyLine;
		let _keyLineStart;
		let _keyPos;
		const _tag = state.tag;
		const _anchor = state.anchor;
		const _result = {};
		const overridableKeys = /* @__PURE__ */ Object.create(null);
		let keyTag = null;
		let keyNode = null;
		let valueNode = null;
		let atExplicitKey = false;
		let detected = false;
		if (state.firstTabInLine !== -1) return false;
		if (state.anchor !== null) storeAnchor(state, state.anchor, _result);
		let ch = state.input.charCodeAt(state.position);
		while (ch !== 0) {
			if (!atExplicitKey && state.firstTabInLine !== -1) {
				state.position = state.firstTabInLine;
				throwError(state, "tab characters must not be used in indentation");
			}
			const following = state.input.charCodeAt(state.position + 1);
			const _line = state.line;
			if ((ch === 63 || ch === 58) && isWsOrEol(following)) {
				if (ch === 63) {
					if (atExplicitKey) {
						storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, null, _keyLine, _keyLineStart, _keyPos);
						keyTag = keyNode = valueNode = null;
					}
					detected = true;
					atExplicitKey = true;
					allowCompact = true;
				} else if (atExplicitKey) {
					atExplicitKey = false;
					allowCompact = true;
				} else throwError(state, "incomplete explicit mapping pair; a key node is missed; or followed by a non-tabulated empty line");
				state.position += 1;
				ch = following;
			} else {
				_keyLine = state.line;
				_keyLineStart = state.lineStart;
				_keyPos = state.position;
				if (!composeNode(state, flowIndent, CONTEXT_FLOW_OUT, false, true)) break;
				if (state.line === _line) {
					ch = state.input.charCodeAt(state.position);
					while (isWhiteSpace(ch)) ch = state.input.charCodeAt(++state.position);
					if (ch === 58) {
						ch = state.input.charCodeAt(++state.position);
						if (!isWsOrEol(ch)) throwError(state, "a whitespace character is expected after the key-value separator within a block mapping");
						if (atExplicitKey) {
							storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, null, _keyLine, _keyLineStart, _keyPos);
							keyTag = keyNode = valueNode = null;
						}
						detected = true;
						atExplicitKey = false;
						allowCompact = false;
						keyTag = state.tag;
						keyNode = state.result;
					} else if (detected) throwError(state, "can not read an implicit mapping pair; a colon is missed");
					else {
						state.tag = _tag;
						state.anchor = _anchor;
						return true;
					}
				} else if (detected) throwError(state, "can not read a block mapping entry; a multiline key may not be an implicit key");
				else {
					state.tag = _tag;
					state.anchor = _anchor;
					return true;
				}
			}
			if (state.line === _line || state.lineIndent > nodeIndent) {
				if (atExplicitKey) {
					_keyLine = state.line;
					_keyLineStart = state.lineStart;
					_keyPos = state.position;
				}
				if (composeNode(state, nodeIndent, CONTEXT_BLOCK_OUT, true, allowCompact)) {
					if (atExplicitKey) keyNode = state.result;
					else valueNode = state.result;
				}
				if (!atExplicitKey) {
					storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, valueNode, _keyLine, _keyLineStart, _keyPos);
					keyTag = keyNode = valueNode = null;
				}
				skipSeparationSpace(state, true, -1);
				ch = state.input.charCodeAt(state.position);
			}
			if ((state.line === _line || state.lineIndent > nodeIndent) && ch !== 0) throwError(state, "bad indentation of a mapping entry");
			else if (state.lineIndent < nodeIndent) break;
		}
		if (atExplicitKey) storeMappingPair(state, _result, overridableKeys, keyTag, keyNode, null, _keyLine, _keyLineStart, _keyPos);
		if (detected) {
			state.tag = _tag;
			state.anchor = _anchor;
			state.kind = "mapping";
			state.result = _result;
		}
		return detected;
	}
	function readTagProperty(state) {
		let isVerbatim = false;
		let isNamed = false;
		let tagHandle;
		let tagName;
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 33) return false;
		if (state.tag !== null) throwError(state, "duplication of a tag property");
		ch = state.input.charCodeAt(++state.position);
		if (ch === 60) {
			isVerbatim = true;
			ch = state.input.charCodeAt(++state.position);
		} else if (ch === 33) {
			isNamed = true;
			tagHandle = "!!";
			ch = state.input.charCodeAt(++state.position);
		} else tagHandle = "!";
		let _position = state.position;
		if (isVerbatim) {
			do
				ch = state.input.charCodeAt(++state.position);
			while (ch !== 0 && ch !== 62);
			if (state.position < state.length) {
				tagName = state.input.slice(_position, state.position);
				ch = state.input.charCodeAt(++state.position);
			} else throwError(state, "unexpected end of the stream within a verbatim tag");
		} else {
			while (ch !== 0 && !isWsOrEol(ch)) {
				if (ch === 33) {
					if (!isNamed) {
						tagHandle = state.input.slice(_position - 1, state.position + 1);
						if (!PATTERN_TAG_HANDLE.test(tagHandle)) throwError(state, "named tag handle cannot contain such characters");
						isNamed = true;
						_position = state.position + 1;
					} else throwError(state, "tag suffix cannot contain exclamation marks");
				}
				ch = state.input.charCodeAt(++state.position);
			}
			tagName = state.input.slice(_position, state.position);
			if (PATTERN_FLOW_INDICATORS.test(tagName)) throwError(state, "tag suffix cannot contain flow indicator characters");
		}
		if (tagName && !PATTERN_TAG_URI.test(tagName)) throwError(state, "tag name cannot contain such characters: " + tagName);
		try {
			tagName = decodeURIComponent(tagName);
		} catch (err) {
			throwError(state, "tag name is malformed: " + tagName);
		}
		if (isVerbatim) state.tag = tagName;
		else if (_hasOwnProperty.call(state.tagMap, tagHandle)) state.tag = state.tagMap[tagHandle] + tagName;
		else if (tagHandle === "!") state.tag = "!" + tagName;
		else if (tagHandle === "!!") state.tag = "tag:yaml.org,2002:" + tagName;
		else throwError(state, "undeclared tag handle \"" + tagHandle + "\"");
		return true;
	}
	function readAnchorProperty(state) {
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 38) return false;
		if (state.anchor !== null) throwError(state, "duplication of an anchor property");
		ch = state.input.charCodeAt(++state.position);
		const _position = state.position;
		while (ch !== 0 && !isWsOrEol(ch) && !isFlowIndicator(ch)) ch = state.input.charCodeAt(++state.position);
		if (state.position === _position) throwError(state, "name of an anchor node must contain at least one character");
		state.anchor = state.input.slice(_position, state.position);
		return true;
	}
	function readAlias(state) {
		let ch = state.input.charCodeAt(state.position);
		if (ch !== 42) return false;
		ch = state.input.charCodeAt(++state.position);
		const _position = state.position;
		while (ch !== 0 && !isWsOrEol(ch) && !isFlowIndicator(ch)) ch = state.input.charCodeAt(++state.position);
		if (state.position === _position) throwError(state, "name of an alias node must contain at least one character");
		const alias = state.input.slice(_position, state.position);
		if (!_hasOwnProperty.call(state.anchorMap, alias)) throwError(state, "unidentified alias \"" + alias + "\"");
		state.result = state.anchorMap[alias];
		skipSeparationSpace(state, true, -1);
		return true;
	}
	function tryReadBlockMappingFromProperty(state, propertyStart, nodeIndent, flowIndent) {
		const fallbackState = snapshotState(state);
		beginAnchorTransaction(state);
		restoreState(state, propertyStart);
		state.tag = null;
		state.anchor = null;
		state.kind = null;
		state.result = null;
		if (readBlockMapping(state, nodeIndent, flowIndent) && state.kind === "mapping") {
			commitAnchorTransaction(state);
			return true;
		}
		rollbackAnchorTransaction(state);
		restoreState(state, fallbackState);
		return false;
	}
	function composeNode(state, parentIndent, nodeContext, allowToSeek, allowCompact) {
		let allowBlockScalars;
		let allowBlockCollections;
		let indentStatus = 1;
		let atNewLine = false;
		let hasContent = false;
		let propertyStart = null;
		let type2;
		let flowIndent;
		let blockIndent;
		if (state.depth >= state.maxDepth) throwError(state, "nesting exceeded maxDepth (" + state.maxDepth + ")");
		state.depth += 1;
		if (state.listener !== null) state.listener("open", state);
		state.tag = null;
		state.anchor = null;
		state.kind = null;
		state.result = null;
		const allowBlockStyles = allowBlockScalars = allowBlockCollections = CONTEXT_BLOCK_OUT === nodeContext || CONTEXT_BLOCK_IN === nodeContext;
		if (allowToSeek) {
			if (skipSeparationSpace(state, true, -1)) {
				atNewLine = true;
				if (state.lineIndent > parentIndent) indentStatus = 1;
				else if (state.lineIndent === parentIndent) indentStatus = 0;
				else if (state.lineIndent < parentIndent) indentStatus = -1;
			}
		}
		if (indentStatus === 1) while (true) {
			const ch = state.input.charCodeAt(state.position);
			const propertyState = snapshotState(state);
			if (atNewLine && (ch === 33 && state.tag !== null || ch === 38 && state.anchor !== null)) break;
			if (!readTagProperty(state) && !readAnchorProperty(state)) break;
			if (propertyStart === null) propertyStart = propertyState;
			if (skipSeparationSpace(state, true, -1)) {
				atNewLine = true;
				allowBlockCollections = allowBlockStyles;
				if (state.lineIndent > parentIndent) indentStatus = 1;
				else if (state.lineIndent === parentIndent) indentStatus = 0;
				else if (state.lineIndent < parentIndent) indentStatus = -1;
			} else allowBlockCollections = false;
		}
		if (allowBlockCollections) allowBlockCollections = atNewLine || allowCompact;
		if (indentStatus === 1 || CONTEXT_BLOCK_OUT === nodeContext) {
			if (CONTEXT_FLOW_IN === nodeContext || CONTEXT_FLOW_OUT === nodeContext) flowIndent = parentIndent;
			else flowIndent = parentIndent + 1;
			blockIndent = state.position - state.lineStart;
			if (indentStatus === 1) {
				if (allowBlockCollections && (readBlockSequence(state, blockIndent) || readBlockMapping(state, blockIndent, flowIndent)) || readFlowCollection(state, flowIndent)) hasContent = true;
				else {
					const ch = state.input.charCodeAt(state.position);
					if (propertyStart !== null && allowBlockStyles && !allowBlockCollections && ch !== 124 && ch !== 62 && tryReadBlockMappingFromProperty(state, propertyStart, propertyStart.position - propertyStart.lineStart, flowIndent)) hasContent = true;
					else if (allowBlockScalars && readBlockScalar(state, flowIndent) || readSingleQuotedScalar(state, flowIndent) || readDoubleQuotedScalar(state, flowIndent)) hasContent = true;
					else if (readAlias(state)) {
						hasContent = true;
						if (state.tag !== null || state.anchor !== null) throwError(state, "alias node should not have any properties");
					} else if (readPlainScalar(state, flowIndent, CONTEXT_FLOW_IN === nodeContext)) {
						hasContent = true;
						if (state.tag === null) state.tag = "?";
					}
					if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
				}
			} else if (indentStatus === 0) hasContent = allowBlockCollections && readBlockSequence(state, blockIndent);
		}
		if (state.tag === null) {
			if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
		} else if (state.tag === "?") {
			if (state.result !== null && state.kind !== "scalar") throwError(state, "unacceptable node kind for !<?> tag; it should be \"scalar\", not \"" + state.kind + "\"");
			for (let typeIndex = 0, typeQuantity = state.implicitTypes.length; typeIndex < typeQuantity; typeIndex += 1) {
				type2 = state.implicitTypes[typeIndex];
				if (type2.resolve(state.result)) {
					state.result = type2.construct(state.result);
					state.tag = type2.tag;
					if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
					break;
				}
			}
		} else if (state.tag !== "!") {
			if (_hasOwnProperty.call(state.typeMap[state.kind || "fallback"], state.tag)) type2 = state.typeMap[state.kind || "fallback"][state.tag];
			else {
				type2 = null;
				const typeList = state.typeMap.multi[state.kind || "fallback"];
				for (let typeIndex = 0, typeQuantity = typeList.length; typeIndex < typeQuantity; typeIndex += 1) if (state.tag.slice(0, typeList[typeIndex].tag.length) === typeList[typeIndex].tag) {
					type2 = typeList[typeIndex];
					break;
				}
			}
			if (!type2) throwError(state, "unknown tag !<" + state.tag + ">");
			if (state.result !== null && type2.kind !== state.kind) throwError(state, "unacceptable node kind for !<" + state.tag + "> tag; it should be \"" + type2.kind + "\", not \"" + state.kind + "\"");
			if (!type2.resolve(state.result, state.tag)) throwError(state, "cannot resolve a node with !<" + state.tag + "> explicit tag");
			else {
				state.result = type2.construct(state.result, state.tag);
				if (state.anchor !== null) storeAnchor(state, state.anchor, state.result);
			}
		}
		if (state.listener !== null) state.listener("close", state);
		state.depth -= 1;
		return state.tag !== null || state.anchor !== null || hasContent;
	}
	function readDocument(state) {
		const documentStart = state.position;
		let hasDirectives = false;
		let ch;
		state.version = null;
		state.checkLineBreaks = state.legacy;
		state.tagMap = /* @__PURE__ */ Object.create(null);
		state.anchorMap = /* @__PURE__ */ Object.create(null);
		while ((ch = state.input.charCodeAt(state.position)) !== 0) {
			skipSeparationSpace(state, true, -1);
			ch = state.input.charCodeAt(state.position);
			if (state.lineIndent > 0 || ch !== 37) break;
			hasDirectives = true;
			ch = state.input.charCodeAt(++state.position);
			let _position = state.position;
			while (ch !== 0 && !isWsOrEol(ch)) ch = state.input.charCodeAt(++state.position);
			const directiveName = state.input.slice(_position, state.position);
			const directiveArgs = [];
			if (directiveName.length < 1) throwError(state, "directive name must not be less than one character in length");
			while (ch !== 0) {
				while (isWhiteSpace(ch)) ch = state.input.charCodeAt(++state.position);
				if (ch === 35) {
					do
						ch = state.input.charCodeAt(++state.position);
					while (ch !== 0 && !isEol(ch));
					break;
				}
				if (isEol(ch)) break;
				_position = state.position;
				while (ch !== 0 && !isWsOrEol(ch)) ch = state.input.charCodeAt(++state.position);
				directiveArgs.push(state.input.slice(_position, state.position));
			}
			if (ch !== 0) readLineBreak(state);
			if (_hasOwnProperty.call(directiveHandlers, directiveName)) directiveHandlers[directiveName](state, directiveName, directiveArgs);
			else throwWarning(state, "unknown document directive \"" + directiveName + "\"");
		}
		skipSeparationSpace(state, true, -1);
		if (state.lineIndent === 0 && state.input.charCodeAt(state.position) === 45 && state.input.charCodeAt(state.position + 1) === 45 && state.input.charCodeAt(state.position + 2) === 45) {
			state.position += 3;
			skipSeparationSpace(state, true, -1);
		} else if (hasDirectives) throwError(state, "directives end mark is expected");
		composeNode(state, state.lineIndent - 1, CONTEXT_BLOCK_OUT, false, true);
		skipSeparationSpace(state, true, -1);
		if (state.checkLineBreaks && PATTERN_NON_ASCII_LINE_BREAKS.test(state.input.slice(documentStart, state.position))) throwWarning(state, "non-ASCII line breaks are interpreted as content");
		state.documents.push(state.result);
		if (state.position === state.lineStart && testDocumentSeparator(state)) {
			if (state.input.charCodeAt(state.position) === 46) {
				state.position += 3;
				skipSeparationSpace(state, true, -1);
			}
			return;
		}
		if (state.position < state.length - 1) throwError(state, "end of the stream or a document separator is expected");
	}
	function loadDocuments(input, options) {
		input = String(input);
		options = options || {};
		if (input.length !== 0) {
			if (input.charCodeAt(input.length - 1) !== 10 && input.charCodeAt(input.length - 1) !== 13) input += "\n";
			if (input.charCodeAt(0) === 65279) input = input.slice(1);
		}
		const state = new State(input, options);
		const nullpos = input.indexOf("\0");
		if (nullpos !== -1) {
			state.position = nullpos;
			throwError(state, "null byte is not allowed in input");
		}
		state.input += "\0";
		while (state.input.charCodeAt(state.position) === 32) {
			state.lineIndent += 1;
			state.position += 1;
		}
		while (state.position < state.length - 1) readDocument(state);
		return state.documents;
	}
	function loadAll2(input, iterator, options) {
		if (iterator !== null && typeof iterator === "object" && typeof options === "undefined") {
			options = iterator;
			iterator = null;
		}
		const documents = loadDocuments(input, options);
		if (typeof iterator !== "function") return documents;
		for (let index = 0, length = documents.length; index < length; index += 1) iterator(documents[index]);
	}
	function load2(input, options) {
		const documents = loadDocuments(input, options);
		if (documents.length === 0) return;
		else if (documents.length === 1) return documents[0];
		throw new YAMLException2("expected a single document in the stream, but found more");
	}
	loader.loadAll = loadAll2;
	loader.load = load2;
	return loader;
}
var dumper = {};
var hasRequiredDumper;
function requireDumper() {
	if (hasRequiredDumper) return dumper;
	hasRequiredDumper = 1;
	const common2 = requireCommon();
	const YAMLException2 = requireException();
	const DEFAULT_SCHEMA2 = require_default();
	const _toString = Object.prototype.toString;
	const _hasOwnProperty = Object.prototype.hasOwnProperty;
	const CHAR_BOM = 65279;
	const CHAR_TAB = 9;
	const CHAR_LINE_FEED = 10;
	const CHAR_CARRIAGE_RETURN = 13;
	const CHAR_SPACE = 32;
	const CHAR_EXCLAMATION = 33;
	const CHAR_DOUBLE_QUOTE = 34;
	const CHAR_SHARP = 35;
	const CHAR_PERCENT = 37;
	const CHAR_AMPERSAND = 38;
	const CHAR_SINGLE_QUOTE = 39;
	const CHAR_ASTERISK = 42;
	const CHAR_COMMA = 44;
	const CHAR_MINUS = 45;
	const CHAR_COLON = 58;
	const CHAR_EQUALS = 61;
	const CHAR_GREATER_THAN = 62;
	const CHAR_QUESTION = 63;
	const CHAR_COMMERCIAL_AT = 64;
	const CHAR_LEFT_SQUARE_BRACKET = 91;
	const CHAR_RIGHT_SQUARE_BRACKET = 93;
	const CHAR_GRAVE_ACCENT = 96;
	const CHAR_LEFT_CURLY_BRACKET = 123;
	const CHAR_VERTICAL_LINE = 124;
	const CHAR_RIGHT_CURLY_BRACKET = 125;
	const ESCAPE_SEQUENCES = {};
	ESCAPE_SEQUENCES[0] = "\\0";
	ESCAPE_SEQUENCES[7] = "\\a";
	ESCAPE_SEQUENCES[8] = "\\b";
	ESCAPE_SEQUENCES[9] = "\\t";
	ESCAPE_SEQUENCES[10] = "\\n";
	ESCAPE_SEQUENCES[11] = "\\v";
	ESCAPE_SEQUENCES[12] = "\\f";
	ESCAPE_SEQUENCES[13] = "\\r";
	ESCAPE_SEQUENCES[27] = "\\e";
	ESCAPE_SEQUENCES[34] = "\\\"";
	ESCAPE_SEQUENCES[92] = "\\\\";
	ESCAPE_SEQUENCES[133] = "\\N";
	ESCAPE_SEQUENCES[160] = "\\_";
	ESCAPE_SEQUENCES[8232] = "\\L";
	ESCAPE_SEQUENCES[8233] = "\\P";
	const DEPRECATED_BOOLEANS_SYNTAX = [
		"y",
		"Y",
		"yes",
		"Yes",
		"YES",
		"on",
		"On",
		"ON",
		"n",
		"N",
		"no",
		"No",
		"NO",
		"off",
		"Off",
		"OFF"
	];
	const DEPRECATED_BASE60_SYNTAX = /^[-+]?[0-9_]+(?::[0-9_]+)+(?:\.[0-9_]*)?$/;
	function compileStyleMap(schema2, map2) {
		if (map2 === null) return {};
		const result = {};
		const keys = Object.keys(map2);
		for (let index = 0, length = keys.length; index < length; index += 1) {
			let tag = keys[index];
			let style = String(map2[tag]);
			if (tag.slice(0, 2) === "!!") tag = "tag:yaml.org,2002:" + tag.slice(2);
			const type2 = schema2.compiledTypeMap["fallback"][tag];
			if (type2 && _hasOwnProperty.call(type2.styleAliases, style)) style = type2.styleAliases[style];
			result[tag] = style;
		}
		return result;
	}
	function encodeHex(character) {
		let handle;
		let length;
		const string = character.toString(16).toUpperCase();
		if (character <= 255) {
			handle = "x";
			length = 2;
		} else if (character <= 65535) {
			handle = "u";
			length = 4;
		} else if (character <= 0xffffffff) {
			handle = "U";
			length = 8;
		} else throw new YAMLException2("code point within a string may not be greater than 0xFFFFFFFF");
		return "\\" + handle + common2.repeat("0", length - string.length) + string;
	}
	const QUOTING_TYPE_SINGLE = 1;
	const QUOTING_TYPE_DOUBLE = 2;
	function State(options) {
		this.schema = options["schema"] || DEFAULT_SCHEMA2;
		this.indent = Math.max(1, options["indent"] || 2);
		this.noArrayIndent = options["noArrayIndent"] || false;
		this.skipInvalid = options["skipInvalid"] || false;
		this.flowLevel = common2.isNothing(options["flowLevel"]) ? -1 : options["flowLevel"];
		this.styleMap = compileStyleMap(this.schema, options["styles"] || null);
		this.sortKeys = options["sortKeys"] || false;
		this.lineWidth = options["lineWidth"] || 80;
		this.noRefs = options["noRefs"] || false;
		this.noCompatMode = options["noCompatMode"] || false;
		this.condenseFlow = options["condenseFlow"] || false;
		this.quotingType = options["quotingType"] === "\"" ? QUOTING_TYPE_DOUBLE : QUOTING_TYPE_SINGLE;
		this.forceQuotes = options["forceQuotes"] || false;
		this.replacer = typeof options["replacer"] === "function" ? options["replacer"] : null;
		this.implicitTypes = this.schema.compiledImplicit;
		this.explicitTypes = this.schema.compiledExplicit;
		this.tag = null;
		this.result = "";
		this.duplicates = [];
		this.usedDuplicates = null;
	}
	function indentString(string, spaces) {
		const ind = common2.repeat(" ", spaces);
		let position = 0;
		let result = "";
		const length = string.length;
		while (position < length) {
			let line;
			const next = string.indexOf("\n", position);
			if (next === -1) {
				line = string.slice(position);
				position = length;
			} else {
				line = string.slice(position, next + 1);
				position = next + 1;
			}
			if (line.length && line !== "\n") result += ind;
			result += line;
		}
		return result;
	}
	function generateNextLine(state, level) {
		return "\n" + common2.repeat(" ", state.indent * level);
	}
	function testImplicitResolving(state, str2) {
		for (let index = 0, length = state.implicitTypes.length; index < length; index += 1) if (state.implicitTypes[index].resolve(str2)) return true;
		return false;
	}
	function isWhitespace(c) {
		return c === CHAR_SPACE || c === CHAR_TAB;
	}
	function isPrintable(c) {
		return c >= 32 && c <= 126 || c >= 161 && c <= 55295 && c !== 8232 && c !== 8233 || c >= 57344 && c <= 65533 && c !== CHAR_BOM || c >= 65536 && c <= 1114111;
	}
	function isNsCharOrWhitespace(c) {
		return isPrintable(c) && c !== CHAR_BOM && c !== CHAR_CARRIAGE_RETURN && c !== CHAR_LINE_FEED;
	}
	function isPlainSafe(c, prev, inblock) {
		const cIsNsCharOrWhitespace = isNsCharOrWhitespace(c);
		const cIsNsChar = cIsNsCharOrWhitespace && !isWhitespace(c);
		return (inblock ? cIsNsCharOrWhitespace : cIsNsCharOrWhitespace && c !== CHAR_COMMA && c !== CHAR_LEFT_SQUARE_BRACKET && c !== CHAR_RIGHT_SQUARE_BRACKET && c !== CHAR_LEFT_CURLY_BRACKET && c !== CHAR_RIGHT_CURLY_BRACKET) && c !== CHAR_SHARP && !(prev === CHAR_COLON && !cIsNsChar) || isNsCharOrWhitespace(prev) && !isWhitespace(prev) && c === CHAR_SHARP || prev === CHAR_COLON && cIsNsChar;
	}
	function isPlainSafeFirst(c) {
		return isPrintable(c) && c !== CHAR_BOM && !isWhitespace(c) && c !== CHAR_MINUS && c !== CHAR_QUESTION && c !== CHAR_COLON && c !== CHAR_COMMA && c !== CHAR_LEFT_SQUARE_BRACKET && c !== CHAR_RIGHT_SQUARE_BRACKET && c !== CHAR_LEFT_CURLY_BRACKET && c !== CHAR_RIGHT_CURLY_BRACKET && c !== CHAR_SHARP && c !== CHAR_AMPERSAND && c !== CHAR_ASTERISK && c !== CHAR_EXCLAMATION && c !== CHAR_VERTICAL_LINE && c !== CHAR_EQUALS && c !== CHAR_GREATER_THAN && c !== CHAR_SINGLE_QUOTE && c !== CHAR_DOUBLE_QUOTE && c !== CHAR_PERCENT && c !== CHAR_COMMERCIAL_AT && c !== CHAR_GRAVE_ACCENT;
	}
	function isPlainSafeLast(c) {
		return !isWhitespace(c) && c !== CHAR_COLON;
	}
	function codePointAt(string, pos) {
		const first = string.charCodeAt(pos);
		let second;
		if (first >= 55296 && first <= 56319 && pos + 1 < string.length) {
			second = string.charCodeAt(pos + 1);
			if (second >= 56320 && second <= 57343) return (first - 55296) * 1024 + second - 56320 + 65536;
		}
		return first;
	}
	function needIndentIndicator(string) {
		return /^\n* /.test(string);
	}
	const STYLE_PLAIN = 1;
	const STYLE_SINGLE = 2;
	const STYLE_LITERAL = 3;
	const STYLE_FOLDED = 4;
	const STYLE_DOUBLE = 5;
	function chooseScalarStyle(string, singleLineOnly, indentPerLevel, lineWidth, testAmbiguousType, quotingType, forceQuotes, inblock) {
		let i;
		let char = 0;
		let prevChar = null;
		let hasLineBreak = false;
		let hasFoldableLine = false;
		const shouldTrackWidth = lineWidth !== -1;
		let previousLineBreak = -1;
		let plain = isPlainSafeFirst(codePointAt(string, 0)) && isPlainSafeLast(codePointAt(string, string.length - 1));
		if (singleLineOnly || forceQuotes) for (i = 0; i < string.length; char >= 65536 ? i += 2 : i++) {
			char = codePointAt(string, i);
			if (!isPrintable(char)) return STYLE_DOUBLE;
			plain = plain && isPlainSafe(char, prevChar, inblock);
			prevChar = char;
		}
		else {
			for (i = 0; i < string.length; char >= 65536 ? i += 2 : i++) {
				char = codePointAt(string, i);
				if (char === CHAR_LINE_FEED) {
					hasLineBreak = true;
					if (shouldTrackWidth) {
						hasFoldableLine = hasFoldableLine || i - previousLineBreak - 1 > lineWidth && string[previousLineBreak + 1] !== " ";
						previousLineBreak = i;
					}
				} else if (!isPrintable(char)) return STYLE_DOUBLE;
				plain = plain && isPlainSafe(char, prevChar, inblock);
				prevChar = char;
			}
			hasFoldableLine = hasFoldableLine || shouldTrackWidth && i - previousLineBreak - 1 > lineWidth && string[previousLineBreak + 1] !== " ";
		}
		if (!hasLineBreak && !hasFoldableLine) {
			if (plain && !forceQuotes && !testAmbiguousType(string)) return STYLE_PLAIN;
			return quotingType === QUOTING_TYPE_DOUBLE ? STYLE_DOUBLE : STYLE_SINGLE;
		}
		if (indentPerLevel > 9 && needIndentIndicator(string)) return STYLE_DOUBLE;
		if (!forceQuotes) return hasFoldableLine ? STYLE_FOLDED : STYLE_LITERAL;
		return quotingType === QUOTING_TYPE_DOUBLE ? STYLE_DOUBLE : STYLE_SINGLE;
	}
	function writeScalar(state, string, level, iskey, inblock) {
		state.dump = (function() {
			if (string.length === 0) return state.quotingType === QUOTING_TYPE_DOUBLE ? "\"\"" : "''";
			if (!state.noCompatMode) {
				if (DEPRECATED_BOOLEANS_SYNTAX.indexOf(string) !== -1 || DEPRECATED_BASE60_SYNTAX.test(string)) return state.quotingType === QUOTING_TYPE_DOUBLE ? "\"" + string + "\"" : "'" + string + "'";
			}
			const indent = state.indent * Math.max(1, level);
			const lineWidth = state.lineWidth === -1 ? -1 : Math.max(Math.min(state.lineWidth, 40), state.lineWidth - indent);
			function testAmbiguity(string2) {
				return testImplicitResolving(state, string2);
			}
			switch (chooseScalarStyle(string, iskey || state.flowLevel > -1 && level >= state.flowLevel, state.indent, lineWidth, testAmbiguity, state.quotingType, state.forceQuotes && !iskey, inblock)) {
				case STYLE_PLAIN: return string;
				case STYLE_SINGLE: return "'" + string.replace(/'/g, "''") + "'";
				case STYLE_LITERAL: return "|" + blockHeader(string, state.indent) + dropEndingNewline(indentString(string, indent));
				case STYLE_FOLDED: return ">" + blockHeader(string, state.indent) + dropEndingNewline(indentString(foldString(string, lineWidth), indent));
				case STYLE_DOUBLE: return "\"" + escapeString(string) + "\"";
				default: throw new YAMLException2("impossible error: invalid scalar style");
			}
		})();
	}
	function blockHeader(string, indentPerLevel) {
		const indentIndicator = needIndentIndicator(string) ? String(indentPerLevel) : "";
		const clip = string[string.length - 1] === "\n";
		return indentIndicator + (clip && (string[string.length - 2] === "\n" || string === "\n") ? "+" : clip ? "" : "-") + "\n";
	}
	function dropEndingNewline(string) {
		return string[string.length - 1] === "\n" ? string.slice(0, -1) : string;
	}
	function foldString(string, width) {
		const lineRe = /(\n+)([^\n]*)/g;
		let result = (function() {
			let nextLF = string.indexOf("\n");
			nextLF = nextLF !== -1 ? nextLF : string.length;
			lineRe.lastIndex = nextLF;
			return foldLine(string.slice(0, nextLF), width);
		})();
		let prevMoreIndented = string[0] === "\n" || string[0] === " ";
		let moreIndented;
		let match;
		while (match = lineRe.exec(string)) {
			const prefix = match[1];
			const line = match[2];
			moreIndented = line[0] === " ";
			result += prefix + (!prevMoreIndented && !moreIndented && line !== "" ? "\n" : "") + foldLine(line, width);
			prevMoreIndented = moreIndented;
		}
		return result;
	}
	function foldLine(line, width) {
		if (line === "" || line[0] === " ") return line;
		const breakRe = / [^ ]/g;
		let match;
		let start = 0;
		let end;
		let curr = 0;
		let next = 0;
		let result = "";
		while (match = breakRe.exec(line)) {
			next = match.index;
			if (next - start > width) {
				end = curr > start ? curr : next;
				result += "\n" + line.slice(start, end);
				start = end + 1;
			}
			curr = next;
		}
		result += "\n";
		if (line.length - start > width && curr > start) result += line.slice(start, curr) + "\n" + line.slice(curr + 1);
		else result += line.slice(start);
		return result.slice(1);
	}
	function escapeString(string) {
		let result = "";
		let char = 0;
		for (let i = 0; i < string.length; char >= 65536 ? i += 2 : i++) {
			char = codePointAt(string, i);
			const escapeSeq = ESCAPE_SEQUENCES[char];
			if (!escapeSeq && isPrintable(char)) {
				result += string[i];
				if (char >= 65536) result += string[i + 1];
			} else result += escapeSeq || encodeHex(char);
		}
		return result;
	}
	function writeFlowSequence(state, level, object) {
		let _result = "";
		const _tag = state.tag;
		for (let index = 0, length = object.length; index < length; index += 1) {
			let value = object[index];
			if (state.replacer) value = state.replacer.call(object, String(index), value);
			if (writeNode(state, level, value, false, false) || typeof value === "undefined" && writeNode(state, level, null, false, false)) {
				if (_result !== "") _result += "," + (!state.condenseFlow ? " " : "");
				_result += state.dump;
			}
		}
		state.tag = _tag;
		state.dump = "[" + _result + "]";
	}
	function writeBlockSequence(state, level, object, compact) {
		let _result = "";
		const _tag = state.tag;
		for (let index = 0, length = object.length; index < length; index += 1) {
			let value = object[index];
			if (state.replacer) value = state.replacer.call(object, String(index), value);
			if (writeNode(state, level + 1, value, true, true, false, true) || typeof value === "undefined" && writeNode(state, level + 1, null, true, true, false, true)) {
				if (!compact || _result !== "") _result += generateNextLine(state, level);
				if (state.dump && CHAR_LINE_FEED === state.dump.charCodeAt(0)) _result += "-";
				else _result += "- ";
				_result += state.dump;
			}
		}
		state.tag = _tag;
		state.dump = _result || "[]";
	}
	function writeFlowMapping(state, level, object) {
		let _result = "";
		const _tag = state.tag;
		const objectKeyList = Object.keys(object);
		for (let index = 0, length = objectKeyList.length; index < length; index += 1) {
			let pairBuffer = "";
			if (_result !== "") pairBuffer += ", ";
			if (state.condenseFlow) pairBuffer += "\"";
			const objectKey = objectKeyList[index];
			let objectValue = object[objectKey];
			if (state.replacer) objectValue = state.replacer.call(object, objectKey, objectValue);
			if (!writeNode(state, level, objectKey, false, false)) continue;
			if (state.dump.length > 1024) pairBuffer += "? ";
			pairBuffer += state.dump + (state.condenseFlow ? "\"" : "") + ":" + (state.condenseFlow ? "" : " ");
			if (!writeNode(state, level, objectValue, false, false)) continue;
			pairBuffer += state.dump;
			_result += pairBuffer;
		}
		state.tag = _tag;
		state.dump = "{" + _result + "}";
	}
	function writeBlockMapping(state, level, object, compact) {
		let _result = "";
		const _tag = state.tag;
		const objectKeyList = Object.keys(object);
		if (state.sortKeys === true) objectKeyList.sort();
		else if (typeof state.sortKeys === "function") objectKeyList.sort(state.sortKeys);
		else if (state.sortKeys) throw new YAMLException2("sortKeys must be a boolean or a function");
		for (let index = 0, length = objectKeyList.length; index < length; index += 1) {
			let pairBuffer = "";
			if (!compact || _result !== "") pairBuffer += generateNextLine(state, level);
			const objectKey = objectKeyList[index];
			let objectValue = object[objectKey];
			if (state.replacer) objectValue = state.replacer.call(object, objectKey, objectValue);
			if (!writeNode(state, level + 1, objectKey, true, true, true)) continue;
			const explicitPair = state.tag !== null && state.tag !== "?" || state.dump && state.dump.length > 1024;
			if (explicitPair) {
				if (state.dump && CHAR_LINE_FEED === state.dump.charCodeAt(0)) pairBuffer += "?";
				else pairBuffer += "? ";
			}
			pairBuffer += state.dump;
			if (explicitPair) pairBuffer += generateNextLine(state, level);
			if (!writeNode(state, level + 1, objectValue, true, explicitPair)) continue;
			if (state.dump && CHAR_LINE_FEED === state.dump.charCodeAt(0)) pairBuffer += ":";
			else pairBuffer += ": ";
			pairBuffer += state.dump;
			_result += pairBuffer;
		}
		state.tag = _tag;
		state.dump = _result || "{}";
	}
	function detectType(state, object, explicit) {
		const typeList = explicit ? state.explicitTypes : state.implicitTypes;
		for (let index = 0, length = typeList.length; index < length; index += 1) {
			const type2 = typeList[index];
			if ((type2.instanceOf || type2.predicate) && (!type2.instanceOf || typeof object === "object" && object instanceof type2.instanceOf) && (!type2.predicate || type2.predicate(object))) {
				if (explicit) {
					if (type2.multi && type2.representName) state.tag = type2.representName(object);
					else state.tag = type2.tag;
				} else state.tag = "?";
				if (type2.represent) {
					const style = state.styleMap[type2.tag] || type2.defaultStyle;
					let _result;
					if (_toString.call(type2.represent) === "[object Function]") _result = type2.represent(object, style);
					else if (_hasOwnProperty.call(type2.represent, style)) _result = type2.represent[style](object, style);
					else throw new YAMLException2("!<" + type2.tag + "> tag resolver accepts not \"" + style + "\" style");
					state.dump = _result;
				}
				return true;
			}
		}
		return false;
	}
	function writeNode(state, level, object, block, compact, iskey, isblockseq) {
		state.tag = null;
		state.dump = object;
		if (!detectType(state, object, false)) detectType(state, object, true);
		const type2 = _toString.call(state.dump);
		const inblock = block;
		if (block) block = state.flowLevel < 0 || state.flowLevel > level;
		const objectOrArray = type2 === "[object Object]" || type2 === "[object Array]";
		let duplicateIndex;
		let duplicate;
		if (objectOrArray) {
			duplicateIndex = state.duplicates.indexOf(object);
			duplicate = duplicateIndex !== -1;
		}
		if (state.tag !== null && state.tag !== "?" || duplicate || state.indent !== 2 && level > 0) compact = false;
		if (duplicate && state.usedDuplicates[duplicateIndex]) state.dump = "*ref_" + duplicateIndex;
		else {
			if (objectOrArray && duplicate && !state.usedDuplicates[duplicateIndex]) state.usedDuplicates[duplicateIndex] = true;
			if (type2 === "[object Object]") {
				if (block && Object.keys(state.dump).length !== 0) {
					writeBlockMapping(state, level, state.dump, compact);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + state.dump;
				} else {
					writeFlowMapping(state, level, state.dump);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + " " + state.dump;
				}
			} else if (type2 === "[object Array]") {
				if (block && state.dump.length !== 0) {
					if (state.noArrayIndent && !isblockseq && level > 0) writeBlockSequence(state, level - 1, state.dump, compact);
					else writeBlockSequence(state, level, state.dump, compact);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + state.dump;
				} else {
					writeFlowSequence(state, level, state.dump);
					if (duplicate) state.dump = "&ref_" + duplicateIndex + " " + state.dump;
				}
			} else if (type2 === "[object String]") {
				if (state.tag !== "?") writeScalar(state, state.dump, level, iskey, inblock);
			} else if (type2 === "[object Undefined]") return false;
			else {
				if (state.skipInvalid) return false;
				throw new YAMLException2("unacceptable kind of an object to dump " + type2);
			}
			if (state.tag !== null && state.tag !== "?") {
				let tagStr = encodeURI(state.tag[0] === "!" ? state.tag.slice(1) : state.tag).replace(/!/g, "%21");
				if (state.tag[0] === "!") tagStr = "!" + tagStr;
				else if (tagStr.slice(0, 18) === "tag:yaml.org,2002:") tagStr = "!!" + tagStr.slice(18);
				else tagStr = "!<" + tagStr + ">";
				state.dump = tagStr + " " + state.dump;
			}
		}
		return true;
	}
	function getDuplicateReferences(object, state) {
		const objects = [];
		const duplicatesIndexes = [];
		inspectNode(object, objects, duplicatesIndexes);
		const length = duplicatesIndexes.length;
		for (let index = 0; index < length; index += 1) state.duplicates.push(objects[duplicatesIndexes[index]]);
		state.usedDuplicates = new Array(length);
	}
	function inspectNode(object, objects, duplicatesIndexes) {
		if (object !== null && typeof object === "object") {
			const index = objects.indexOf(object);
			if (index !== -1) {
				if (duplicatesIndexes.indexOf(index) === -1) duplicatesIndexes.push(index);
			} else {
				objects.push(object);
				if (Array.isArray(object)) for (let i = 0, length = object.length; i < length; i += 1) inspectNode(object[i], objects, duplicatesIndexes);
				else {
					const objectKeyList = Object.keys(object);
					for (let i = 0, length = objectKeyList.length; i < length; i += 1) inspectNode(object[objectKeyList[i]], objects, duplicatesIndexes);
				}
			}
		}
	}
	function dump2(input, options) {
		options = options || {};
		const state = new State(options);
		if (!state.noRefs) getDuplicateReferences(input, state);
		let value = input;
		if (state.replacer) value = state.replacer.call({ "": value }, "", value);
		if (writeNode(state, 0, value, true, true)) return state.dump + "\n";
		return "";
	}
	dumper.dump = dump2;
	return dumper;
}
var hasRequiredJsYaml;
function requireJsYaml() {
	if (hasRequiredJsYaml) return jsYaml;
	hasRequiredJsYaml = 1;
	const loader2 = requireLoader();
	const dumper2 = requireDumper();
	function renamed(from, to) {
		return function() {
			throw new Error("Function yaml." + from + " is removed in js-yaml 4. Use yaml." + to + " instead, which is now safe by default.");
		};
	}
	jsYaml.Type = requireType();
	jsYaml.Schema = requireSchema();
	jsYaml.FAILSAFE_SCHEMA = requireFailsafe();
	jsYaml.JSON_SCHEMA = requireJson();
	jsYaml.CORE_SCHEMA = requireCore();
	jsYaml.DEFAULT_SCHEMA = require_default();
	jsYaml.load = loader2.load;
	jsYaml.loadAll = loader2.loadAll;
	jsYaml.dump = dumper2.dump;
	jsYaml.YAMLException = requireException();
	jsYaml.types = {
		binary: requireBinary(),
		float: requireFloat(),
		map: requireMap(),
		null: require_null(),
		pairs: requirePairs(),
		set: requireSet(),
		timestamp: requireTimestamp(),
		bool: requireBool(),
		int: requireInt(),
		merge: requireMerge(),
		omap: requireOmap(),
		seq: requireSeq(),
		str: requireStr()
	};
	jsYaml.safeLoad = renamed("safeLoad", "load");
	jsYaml.safeLoadAll = renamed("safeLoadAll", "loadAll");
	jsYaml.safeDump = renamed("safeDump", "dump");
	return jsYaml;
}
var yaml = /* @__PURE__ */ getDefaultExportFromCjs(requireJsYaml());
var { Type, Schema, FAILSAFE_SCHEMA, JSON_SCHEMA, CORE_SCHEMA, DEFAULT_SCHEMA, load: load$2, loadAll, dump, YAMLException, types, safeLoad, safeLoadAll, safeDump } = yaml;
// src/lib/types.ts
/** Schlüssel für Bilder und Karten aus dem Internet */
var KEY_NAMES = [
	"tmdb",
	"fanart",
	"igdbId",
	"igdbSecret",
	"maptiler"
];
// server/keys.ts
/**
* Mitgelieferte Schlüssel stehen nie im Code, sondern in `keys.json` neben dem Server, und die gibt es nur im privaten Paket.
* Sie bleiben im Server und kommen nie in den Browser.
*/
async function builtIn(dir) {
	const found = dir ? await readFile(join(dir, "keys.json"), "utf8").then(JSON.parse).catch(() => ({})) : {};
	return Object.fromEntries(KEY_NAMES.flatMap((k) => typeof found?.[k] === "string" && found[k] ? [[k, found[k]]] : []));
}
/** Schlüssel aus der alten `configuration.yaml`, falls sie neben den Dashboards in der Freigabe liegt. Alles andere darin bleibt ungelesen. */
async function fromOld(shareDir) {
	try {
		const { addons } = yaml.load(await readFile(join(shareDir, "configuration.yaml"), "utf8")) ?? {};
		const old = {
			tmdb: addons?.tmdb?.apikey,
			fanart: addons?.tmdb?.fanart_apikey,
			igdbId: addons?.tmdb?.igdb_client_id,
			igdbSecret: addons?.tmdb?.igdb_client_secret,
			maptiler: addons?.maptiler?.apikey
		};
		return Object.fromEntries(Object.entries(old).map(([k, v]) => [k, String(v ?? "").trim()]).filter(([, v]) => v));
	} catch {
		return {};
	}
}
/** Eigener Schlüssel vor altem Horizon vor eingebautem */
async function keys(store, shareDir, privateDir) {
	return {
		...await builtIn(privateDir),
		...await fromOld(shareDir),
		...await store.secrets()
	};
}
/** Woher ein Schlüssel kommt. Mehr erfährt der Browser nicht. */
async function keySources(store, shareDir, privateDir) {
	const [own, old, given] = await Promise.all([
		store.secrets(),
		fromOld(shareDir),
		builtIn(privateDir)
	]);
	return Object.fromEntries(KEY_NAMES.map((k) => [k, own[k] ? "own" : old[k] ? "old" : given[k] ? "built-in" : void 0]));
}
// src/lib/family/family.ts
/** Essensplan, Haken und Punkte der Familie, auf allen Geräten gleich. Prüft und ändert den Stand, läuft auf dem Server und in der Vorschau. */
var SLOTS = [
	"breakfast",
	"lunch",
	"dinner",
	"snack"
];
var MAX_POINTS = 1e3;
var MAX_MEALS = 1600;
var MAX_TICKS = 6e3;
var MAX_ENTRIES = 100;
var MAX_KIDS = 40;
/** So lange bleiben Haken und Mahlzeiten stehen, Mahlzeiten als Vorschläge */
var TICK_DAYS = 45;
var MEAL_DAYS = 400;
var DAY$1 = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
var line$2 = (v, max) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
var dayOf = (v) => typeof v === "string" && DAY$1.test(v) ? v : void 0;
var slotOf = (v) => SLOTS.find((s) => s === v);
var whole$1 = (v, max) => typeof v === "number" && Number.isInteger(v) && Math.abs(v) <= max ? v : void 0;
/** Diese Namen würden im Punktestand etwas anderes treffen als ein Kind */
var nameOk = (who) => who && ![
	"__proto__",
	"constructor",
	"prototype"
].includes(who);
var ago = (now, days) => (/* @__PURE__ */ new Date(now - days * 864e5)).toISOString().slice(0, 10);
var tidyFamily = (f, now) => {
	const [ticks, meals] = [ago(now, TICK_DAYS), ago(now, MEAL_DAYS)];
	return {
		...f,
		ticks: f.ticks.filter((x) => x.day >= ticks),
		meals: f.meals.filter((m) => m.day >= meals)
	};
};
/** Neuer Stand nach einer Änderung, oder warum sie nicht geht */
function applyFamily(state, sent, now, id) {
	const c = sent ?? {};
	const f = {
		...tidyFamily(state, now),
		rev: Math.max(now, state.rev + 1)
	};
	const add = (who, n) => ({
		...f.scores,
		[who]: (f.scores[who] ?? 0) + n
	});
	const full = (who) => !(who in f.scores) && Object.keys(f.scores).length >= MAX_KIDS;
	switch (c.do) {
		case "meal": {
			const [day, slot, text] = [
				dayOf(c.day),
				slotOf(c.slot),
				line$2(c.text, 120)
			];
			if (!day || !slot) return { error: "Ungültige Angabe" };
			const rest = f.meals.filter((m) => m.day !== day || m.slot !== slot);
			if (!text) return {
				...f,
				meals: rest
			};
			if (rest.length >= MAX_MEALS) return { error: "Der Essensplan ist voll" };
			const items = Array.isArray(c.items) ? c.items.map((x) => line$2(x, 80)).filter(Boolean).slice(0, 40) : [];
			return {
				...f,
				meals: [...rest, {
					day,
					slot,
					text,
					...items.length ? { items } : {}
				}]
			};
		}
		case "swap": {
			const [day, slot, to] = [
				dayOf(c.day),
				slotOf(c.slot),
				dayOf(c.to)
			];
			if (!day || !slot || !to) return { error: "Ungültige Angabe" };
			return {
				...f,
				meals: f.meals.map((m) => m.slot !== slot ? m : m.day === day ? {
					...m,
					day: to
				} : m.day === to ? {
					...m,
					day
				} : m)
			};
		}
		case "tick": {
			const [list, task, who, day] = [
				line$2(c.list, 60),
				line$2(c.task, 80),
				line$2(c.who, 80),
				dayOf(c.day)
			];
			const points = c.points === void 0 ? 0 : whole$1(c.points, MAX_POINTS);
			if (!task || !nameOk(who) || !day || points === void 0 || points < 0) return { error: "Ungültige Angabe" };
			const same = f.ticks.filter((x) => x.list === list && x.task === task && x.day === day);
			const mine = same.find((x) => x.who === who);
			if (c.on !== true) return mine ? {
				...f,
				ticks: f.ticks.filter((x) => x !== mine),
				scores: mine.points ? add(who, -mine.points) : f.scores
			} : f;
			if (mine) return f;
			if (c.once === true && same.length) return { error: "Das hat schon jemand erledigt" };
			if (f.ticks.length >= MAX_TICKS || full(who)) return { error: "Das ist zu viel auf einmal" };
			return {
				...f,
				ticks: [...f.ticks, {
					list,
					task,
					who,
					day,
					points,
					at: now
				}],
				scores: points ? add(who, points) : f.scores
			};
		}
		case "points": {
			const [who, name, points] = [
				line$2(c.who, 80),
				line$2(c.name, 80),
				whole$1(c.points, MAX_POINTS)
			];
			if (!nameOk(who) || !points) return { error: "Ungültige Angabe" };
			if (full(who)) return { error: "Das ist zu viel auf einmal" };
			if ((f.scores[who] ?? 0) + points < 0) return { error: "Dafür reichen die Punkte nicht" };
			return {
				...f,
				scores: add(who, points),
				entries: [{
					id,
					who,
					name,
					points,
					at: now
				}, ...f.entries].slice(0, MAX_ENTRIES)
			};
		}
		case "undo": {
			const x = f.entries.find((e) => e.id === c.id);
			return x ? {
				...f,
				scores: add(x.who, -x.points),
				entries: f.entries.filter((e) => e !== x)
			} : f;
		}
	}
	return { error: "Ungültige Angabe" };
}
/** Aus einer Datei gelesen: Was nicht passt, zählt als leer */
function readFamily(raw) {
	const f = raw ?? {};
	const list = (v) => Array.isArray(v) ? v : [];
	const scores = f.scores && typeof f.scores === "object" ? Object.fromEntries(Object.entries(f.scores).filter(([, n]) => Number.isFinite(n))) : {};
	return {
		rev: Number(f.rev) || 0,
		meals: list(f.meals),
		ticks: list(f.ticks),
		scores,
		entries: list(f.entries)
	};
}
// src/cards/price/logic.ts
var HOUR$1 = 36e5;
var TIME_KEYS = [
	"start_time",
	"start",
	"startsAt",
	"starts_at",
	"time"
];
var PRICE_KEYS = [
	"price",
	"total",
	"value",
	"price_per_kwh",
	"price_ct_per_kwh"
];
var pick = (entry, keys) => keys.map((key) => entry[key]).find((value) => value !== void 0 && value !== null);
/** Liste von Preisen in Abschnitte wandeln: sortiert, ohne doppelte und ohne ungültige */
function toSlots(list, factor = 100) {
	if (!Array.isArray(list)) return [];
	const prices = /* @__PURE__ */ new Map();
	for (const entry of list) {
		if (!entry || typeof entry !== "object") continue;
		const start = new Date(pick(entry, TIME_KEYS)).getTime();
		const raw = pick(entry, PRICE_KEYS);
		const price = Number(raw);
		if (raw === void 0 || Number.isNaN(start) || !Number.isFinite(price)) continue;
		prices.set(start, price * ("price_ct_per_kwh" in entry ? 1 : factor));
	}
	const sorted = [...prices].sort((a, b) => a[0] - b[0]);
	let length = HOUR$1;
	return sorted.map(([start, price], i) => {
		const next = sorted[i + 1]?.[0];
		if (next !== void 0) length = Math.min(next - start, HOUR$1);
		return {
			start,
			end: start + length,
			price
		};
	});
}
/** Antwort von `tibber.get_prices`. Ohne Angabe das erste Zuhause mit Preisen. */
function tibberSlots(response, home) {
	const prices = response?.prices ?? {};
	if (home) return toSlots(prices[home]);
	return Object.values(prices).map((list) => toSlots(list)).find((slots) => slots.length) ?? [];
}
/** Macht aus der Einheit eines Preises Cent je kWh */
function centFactor(unit) {
	const u = String(unit ?? "").toLowerCase();
	return /ct|cent|¢|öre/.test(u) ? 1 : /mwh/.test(u) ? .1 : 100;
}
/** Preislisten in den Attributen eines Sensors, z. B. Nordpool, EPEX Spot oder Template-Sensoren */
function sensorSlots(entity) {
	const a = entity?.attributes ?? {};
	const factor = centFactor(a.unit_of_measurement ?? a.unit);
	return toSlots([
		a.raw_today,
		a.raw_tomorrow,
		a.today,
		a.tomorrow,
		a.prices,
		a.data
	].flatMap((part) => Array.isArray(part) ? part : []), factor);
}
var slotAt = (slots, time) => slots.find((slot) => slot.start <= time && time < slot.end);
/**
* Günstigstes zusammenhängendes Fenster ab `from`. Der laufende Abschnitt zählt nur mit seinem
* Rest. Bei gleichem Preis gewinnt das frühere Fenster.
*/
function cheapestWindow(slots, hours, from, until = 1e400) {
	const length = hours * HOUR$1;
	const ahead = slots.filter((slot) => slot.end > from && slot.start < until).map((slot) => ({
		...slot,
		start: Math.max(slot.start, from),
		end: Math.min(slot.end, until)
	}));
	const starts = new Set(ahead.flatMap((slot) => [slot.start, slot.end - length]));
	let best;
	for (const start of [...starts].sort((a, b) => a - b)) {
		const end = start + length;
		let covered = 0;
		let sum = 0;
		for (const slot of ahead) {
			const part = Math.min(slot.end, end) - Math.max(slot.start, start);
			if (part <= 0) continue;
			covered += part;
			sum += part * slot.price;
		}
		if (covered < length) continue;
		const average = sum / length;
		if (!best || average < best.average - 1e-9) best = {
			start,
			end,
			average
		};
	}
	return best;
}
/** Die günstigsten Abschnitte, auch mit Pausen dazwischen, zusammen `need` ms lang */
function cheapestParts(slots, need, from, until) {
	const ahead = slots.filter((s) => s.end > from && s.start < until).map((s) => ({
		price: s.price,
		start: Math.max(s.start, from),
		end: Math.min(s.end, until)
	}));
	const taken = [];
	for (const s of ahead.sort((a, b) => a.price - b.price || a.start - b.start)) {
		if (need <= 0) break;
		const part = Math.min(need, s.end - s.start);
		taken.push([s.start, s.start + part]);
		need -= part;
	}
	return joined(taken);
}
/** Was direkt aneinander liegt, zusammenfassen */
function joined(parts) {
	const out = [];
	for (const [a, b] of [...parts].sort((x, y) => x[0] - y[0])) {
		const last = out.at(-1);
		if (last && a <= last[1]) last[1] = Math.max(last[1], b);
		else out.push([a, b]);
	}
	return out;
}
/** Beginn des Tages in Ortszeit, `days` Tage weiter (stimmt auch bei der Zeitumstellung) */
function dayStart(time, days = 0) {
	const d = new Date(time);
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days).getTime();
}
/** Nächster Zeitpunkt für eine Uhrzeit wie „07:00“ */
function nextTime(time, now) {
	const [, h, m] = /^(\d{1,2}):(\d{2})/.exec(String(time ?? "")) ?? [];
	if (h === void 0) return void 0;
	const at = (days) => {
		return new Date(dayStart(now, days)).setHours(Number(h), Number(m));
	};
	return at(0) > now ? at(0) : at(1);
}
// src/cards/wallbox/phase.ts
var isGone = (e) => !e || e.state === "unavailable" || e.state === "unknown";
/** Jede Marke nennt es anders. Die Reihenfolge zählt: „charging finished“ ist fertig, nicht am Laden. */
var STATES = [
	["error", /(^|_)(error|fault|err(?=_|$)|fehler|storung|stoerung|erratic|mid_failed)/],
	["free", /disconnected|not_connected|unplugged|no_ev|no_power|^idle$|^available$|getrennt|kein_auto|nicht_verbunden/],
	["done", /finished|complete|fertig|voll|ev_is_full/],
	["pause", /paus|suspend|stopped|stop_charging|forced_off|deauthoriz/],
	["charge", /^(charging|charging_reduced|connected_charging|boosting|start_charging|discharging|ladt|laedt|laden|on|true|2)$|^(charging|ladt|laedt|laden)_/],
	["wait", /wait|prepar|finishing|warte|connected|verbunden|ready_to_charge|plugged_in|schedul|negotiat|pending|vehicle_detected|car_connected|standby|authoriz|authenticat/],
	["ready", /ready|bereit|booting|updating/]
];
var plain$1 = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").replace(/^(no|kein)_(error|fault|fehler)$/, "");
/** Was die Wallbox gerade tut. Ist ein Wort unbekannt, helfen Kabel, Ladesensor und Leistung weiter. */
function phaseOf(c, get, watts) {
	const status = get(c.status);
	const charging = get(c.charging);
	const plug = get(c.plug);
	if (![
		status,
		charging,
		plug,
		get(c.power),
		get(c.switch)
	].some((e) => !isGone(e))) return "gone";
	if (get(c.fault)?.state === "on") return "error";
	const word = isGone(status) ? "" : plain$1(status.state);
	const known = word ? STATES.find(([, test]) => test.test(word))?.[0] : void 0;
	if (known === "error") return known;
	if (charging?.state === "on") return "charge";
	if (plug?.state === "off" && known !== "charge") return "free";
	if (known && known !== "ready") return known;
	if ((watts ?? 0) > 100) return "charge";
	if (plug?.state === "on") return "wait";
	return "ready";
}
// src/lib/charge/charge.ts
/**
* Günstig laden: wann die Wallbox laden darf. Der Server rechnet damit alle halbe Minute, der Browser
* nur für die Anzeige und in der Vorschau. Zeiten in ms, Preise in Cent je kWh.
*/
var HOUR = 36e5;
var DAY = 24 * HOUR;
var isChargeId = (id) => typeof id === "string" && /^[a-z_]+_[a-z0-9_]{1,200}$/.test(id);
var TIME$3 = /^([01]\d|2[0-3]):[0-5]\d$/;
var entity = (v, domains) => typeof v === "string" && new RegExp(`^(${domains})\\.[a-z0-9_]{1,200}$`).test(v) ? v : void 0;
var option = (v) => typeof v === "string" && v.length > 0 && v.length <= 100 ? v : void 0;
function checkControl(raw) {
	switch (raw?.kind) {
		case "press": {
			const [start, stop] = [entity(raw.start, "button|input_button|script"), entity(raw.stop, "button|input_button|script")];
			return start && stop && start !== stop ? {
				kind: "press",
				start,
				stop
			} : void 0;
		}
		case "switch": {
			const id = entity(raw.entity, "switch|input_boolean");
			return id ? {
				kind: "switch",
				entity: id,
				...raw.flip === true ? { flip: true } : {}
			} : void 0;
		}
		case "select": {
			const [id, on, off] = [
				entity(raw.entity, "select|input_select"),
				option(raw.on),
				option(raw.off)
			];
			return id && on && off && on !== off ? {
				kind: "select",
				entity: id,
				on,
				off
			} : void 0;
		}
		case "easee": return typeof raw.device === "string" && /^[a-z0-9]{8,64}$/i.test(raw.device) ? {
			kind: "easee",
			device: raw.device
		} : void 0;
		case "keba": return { kind: "keba" };
	}
}
/** Prüft fremde Eingaben. Das Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
function checkCharge(raw) {
	const r = raw && typeof raw === "object" ? raw : {};
	if (!isChargeId(r.id)) return { error: "Keine Wallbox gewählt" };
	const control = checkControl(r.control);
	if (!control) return { error: "Diese Wallbox lässt sich nicht starten und stoppen" };
	const kind = r.kind === "time" || r.kind === "cheap" ? r.kind : "price";
	const plan = {
		id: r.id,
		control,
		kind
	};
	for (const [key, domains] of [
		["status", "sensor|binary_sensor"],
		["charging", "binary_sensor"],
		["plug", "binary_sensor"],
		["power", "sensor"]
	]) {
		const id = entity(r[key], domains);
		if (id) plan[key] = id;
	}
	if (kind === "time") {
		if (!TIME$3.test(String(r.from)) || !TIME$3.test(String(r.to))) return { error: "Ungültige Uhrzeit" };
		if (r.from === r.to) return { error: "Anfang und Ende sind gleich" };
		plan.from = r.from;
		plan.to = r.to;
		const days = [
			0,
			1,
			2,
			3,
			4,
			5,
			6
		].filter((d) => Array.isArray(r.days) && r.days.includes(d));
		if (days.length && days.length < 7) plan.days = days;
		return { plan };
	}
	plan.source = r.source === "tibber" ? "tibber" : "sensor";
	if (plan.source === "sensor") {
		plan.entity = entity(r.entity, "sensor|input_number|number");
		if (!plan.entity) return { error: "Wähle, woher der Strompreis kommt" };
	} else if (option(r.home)) plan.home = r.home;
	if (kind === "price") {
		const below = Number(r.below);
		if (r.below === void 0 || r.below === null || r.below === "" || !Number.isFinite(below) || below < -100 || below > 500) return { error: "Trage eine Preisgrenze ein" };
		plan.below = Math.round(below * 100) / 100;
		return { plan };
	}
	const hours = Number(r.hours);
	if (!(hours >= .5 && hours <= 12)) return { error: "Zwischen einer halben und 12 Stunden" };
	if (!TIME$3.test(String(r.until))) return { error: "Ungültige Uhrzeit" };
	plan.hours = Math.round(hours * 2) / 2;
	plan.until = r.until;
	if (r.split === true) plan.split = true;
	return { plan };
}
function commandOf(c, what) {
	const on = what === "start";
	switch (c.kind) {
		case "press": {
			const id = c[what];
			const domain = id.split(".")[0];
			return [`${domain}.${domain === "script" ? "turn_on" : "press"}`, { entity_id: id }];
		}
		case "switch": return [`${c.entity.split(".")[0]}.turn_${on !== Boolean(c.flip) ? "on" : "off"}`, { entity_id: c.entity }];
		case "select": return [`${c.entity.split(".")[0]}.select_option`, {
			entity_id: c.entity,
			option: on ? c.on : c.off
		}];
		case "easee": return ["easee.action_command", {
			device_id: c.device,
			action_command: on ? "resume" : "pause"
		}];
		case "keba": return [`keba.${on ? "enable" : "disable"}`, {}];
	}
}
/** Diese Entitäten braucht ein Plan */
var needs = (p) => [...new Set([
	p.status,
	p.charging,
	p.plug,
	p.power,
	p.kind !== "time" ? p.entity : void 0,
	p.control.kind === "switch" ? p.control.entity : void 0
].filter((id) => Boolean(id)))];
/** `tibber`: Preisliste von Tibber, falls der Plan sie nutzt */
function lookOf(p, get, now, tibber = []) {
	const power = get(p.power);
	const watts = Number.parseFloat(power?.state ?? "") * (power?.attributes?.unit_of_measurement === "kW" ? 1e3 : 1);
	const box = p.control.kind === "switch" ? get(p.control.entity) : void 0;
	let phase = phaseOf({
		status: p.status,
		charging: p.charging,
		plug: p.plug,
		power: p.power,
		switch: p.control.kind === "switch" ? p.control.entity : void 0
	}, get, Number.isFinite(watts) ? watts : void 0);
	if (!p.status && !p.charging && !p.power && box && phase !== "free" && phase !== "gone") phase = box.state === "on" !== Boolean(p.control.kind === "switch" && p.control.flip) ? "charge" : "wait";
	if (![
		p.status,
		p.charging,
		p.plug,
		p.power,
		box && "x"
	].some(Boolean)) phase = "ready";
	if (p.kind === "time") return {
		phase,
		slots: []
	};
	const from = p.source === "sensor" ? get(p.entity) : void 0;
	const slots = p.source === "tibber" ? tibber : sensorSlots(from);
	const direct = Number.parseFloat(from?.state ?? "") * centFactor(from?.attributes?.unit_of_measurement);
	return {
		phase,
		slots,
		price: slotAt(slots, now)?.price ?? (Number.isFinite(direct) ? direct : void 0)
	};
}
/** Nächste Zeiten eines festen Plans, die laufende zuerst */
function windows(p, now) {
	const at = (day, time) => new Date(dayStart(now, day)).setHours(Number(time.slice(0, 2)), Number(time.slice(3)));
	const out = [];
	for (let day = -1; day <= 7; day++) {
		if (p.days && !p.days.includes((new Date(dayStart(now, day)).getDay() + 6) % 7)) continue;
		const span = [at(day, p.from), at(p.to <= p.from ? day + 1 : day, p.to)];
		if (span[1] > now) out.push(span);
	}
	return out;
}
/** Bis wann es ab `now` ohne Lücke Preise gibt */
function known(slots, now) {
	return joined(slots.map((s) => [s.start, s.end])).find(([a, b]) => a <= now && b > now)?.[1] ?? now;
}
/** Was der Plan gerade will. `undefined`: nicht zu entscheiden, dann bleibt alles, wie es ist. */
function wish(s, look, now) {
	const p = s.plan;
	const inside = (parts) => parts.some(([a, b]) => a <= now && now < b);
	if (p.kind === "time") {
		const parts = windows(p, now);
		const want = inside(parts);
		return {
			want,
			why: want ? "in" : "out",
			parts: parts.slice(0, 3)
		};
	}
	if (p.kind === "price") {
		const parts = joined(look.slots.filter((x) => x.end > now && x.price <= p.below).map((x) => [x.start, x.end]));
		if (look.price === void 0) return {
			why: "none",
			parts
		};
		const want = look.price <= p.below;
		return {
			want,
			why: want ? "in" : "out",
			parts
		};
	}
	const left = p.hours * HOUR - s.got;
	if (left < 6e4) return {
		want: false,
		why: "done",
		parts: []
	};
	const due = s.due;
	if (due - now <= left) return {
		want: true,
		why: "in",
		parts: [[now, due]]
	};
	if (!p.split && s.running) return {
		want: true,
		why: "in",
		parts: [[now, now + left]]
	};
	if (known(look.slots, now) < due) return {
		want: false,
		why: look.slots.some((x) => x.end > now) ? "later" : "none",
		parts: []
	};
	const best = p.split ? void 0 : cheapestWindow(look.slots, left / HOUR, now, due);
	const parts = p.split ? cheapestParts(look.slots, left, now, due) : best ? [[best.start, best.end]] : [];
	const want = inside(parts);
	return {
		want,
		why: want ? "in" : "out",
		parts
	};
}
/** So oft wird ein Start versucht. Danach will das Auto wohl nicht, zum Beispiel weil es voll ist. */
var TRIES = 3;
var GAP = 18e4;
/** Ein Schritt: neuer Stand und was die Wallbox jetzt tun soll */
function step(old, look, now) {
	const s = {
		...old,
		last: now
	};
	const passed = old.last === void 0 ? 0 : Math.min(3e5, Math.max(0, now - old.last));
	const { phase } = look;
	const charging = phase === "charge";
	if (s.plan.kind === "cheap") {
		const due = nextTime(s.plan.until, now);
		if (s.due !== due) Object.assign(s, {
			due,
			got: 0,
			running: false
		});
		else if (charging) s.got = Math.min(s.plan.hours * HOUR, s.got + passed);
	}
	if (s.hold && now - s.hold.at > DAY) s.hold = void 0;
	if (phase === "free") Object.assign(s, {
		hold: void 0,
		got: 0,
		running: false,
		want: void 0,
		tries: 0,
		sent: void 0,
		seen: false
	});
	const plan = wish(s, look, now);
	if (phase === "free" || phase === "gone") return {
		saved: s,
		why: phase,
		parts: plan.parts
	};
	const want = s.hold ? s.hold.what === "charge" : plan.want;
	const why = s.hold?.what ?? plan.why;
	s.running = !s.hold && plan.want === true;
	const out = {
		saved: s,
		why,
		parts: plan.parts
	};
	if (want === void 0) return out;
	if (want !== old.want) Object.assign(s, {
		want,
		tries: 0,
		sent: void 0,
		seen: false
	});
	const ready = s.sent === void 0 || now - s.sent >= (s.tries < TRIES ? GAP : 5 * GAP);
	if (want) {
		if (charging) s.seen = true;
		else if (!s.seen && s.tries < TRIES && ready) out.send = "start";
	} else if (!charging) s.tries = 0;
	else if (ready) out.send = "stop";
	if (out.send) Object.assign(s, {
		sent: now,
		tries: s.tries + 1,
		did: out.send
	});
	return out;
}
/** Vor dem ersten Schritt, nach dem Ändern und nach einem Eingriff von Hand */
var fresh = (plan, on, old) => ({
	plan,
	on,
	got: old?.plan.kind === "cheap" && plan.kind === "cheap" ? old.got : 0,
	due: old?.due,
	hold: old?.hold,
	did: old?.did,
	tries: 0
});
var held = (s, what, now) => ({
	...s,
	hold: what && {
		what,
		at: now
	},
	want: void 0,
	running: false,
	tries: 0,
	sent: void 0,
	seen: false
});
function statusOf(o, look, error) {
	const { plan, on, hold, got, tries } = o.saved;
	const inside = look.slots.flatMap((x) => o.parts.map(([a, b]) => ({
		ms: Math.min(x.end, b) - Math.max(x.start, a),
		price: x.price
	}))).filter((x) => x.ms > 0);
	const ms = inside.reduce((sum, x) => sum + x.ms, 0);
	return {
		plan,
		on,
		hold: hold?.what,
		phase: look.phase,
		why: o.why,
		parts: o.parts,
		average: ms ? inside.reduce((sum, x) => sum + x.ms * x.price, 0) / ms : void 0,
		price: look.price,
		got,
		stuck: tries >= TRIES && !o.saved.seen,
		error
	};
}
// src/lib/languages.ts
/** Deutsch und Englisch gehören fest zum Programm */
var FIXED = ["de", "en"];
var isCode = (code) => typeof code === "string" && /^[a-z]{2,3}(-[A-Z]{2})?$/.test(code) && !FIXED.includes(code);
var LONGEST = 3e3;
/** „Français“ zu `fr`. Kennt der Browser die Sprache nicht, bleibt das Kürzel. */
function nameOfLanguage(code, inside = code) {
	try {
		const name = new Intl.DisplayNames([inside], { type: "language" }).of(code) ?? code;
		return name.charAt(0).toLocaleUpperCase(inside) + name.slice(1);
	} catch {
		return code;
	}
}
/** Nur Text zu Text, leere und viel zu lange fallen weg */
function readTexts(value, empty = false) {
	if (!value || typeof value !== "object" || Array.isArray(value)) return {};
	const fine = Object.entries(value).filter((e) => typeof e[1] === "string" && Boolean(empty || e[1].trim()) && e[0].length <= LONGEST && e[1].length <= LONGEST);
	return Object.fromEntries(fine.slice(0, 1e4));
}
function readLanguage(value) {
	const { code, name, texts } = value ?? {};
	if (!isCode(code) || !texts || typeof texts !== "object") return;
	return {
		code,
		name: typeof name === "string" && name.trim().slice(0, 40) || nameOfLanguage(code),
		texts: readTexts(texts)
	};
}
// server/store.ts
var MAX_VERSIONS = 15;
var validId = (id) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(id);
var HttpError = class extends Error {
	status;
	constructor(status, message) {
		super(message);
		this.status = status;
	}
};
var Store = class {
	dir;
	queue = Promise.resolve();
	constructor(dir) {
		this.dir = dir;
	}
	/** Schreibvorgänge nacheinander, sonst überholen sich zwei Geräte beim Speichern */
	locked(job) {
		const run = this.queue.then(job, job);
		this.queue = run.catch(() => {});
		return run;
	}
	file(id) {
		if (!validId(id)) throw new HttpError(400, "Ungültiger Name");
		return join(this.dir, "dashboards", `${id}.json`);
	}
	async write(path, value) {
		await mkdir(join(path, ".."), { recursive: true });
		const tmp = `${path}.tmp`;
		await writeFile(tmp, JSON.stringify(value, null, "	"), "utf8");
		await rename(tmp, path);
	}
	async read(path) {
		try {
			return JSON.parse(await readFile(path, "utf8"));
		} catch (error) {
			if (error.code === "ENOENT") return void 0;
			throw error;
		}
	}
	async settings() {
		return await this.read(join(this.dir, "settings.json")) ?? {};
	}
	saveSettings(patch) {
		return this.locked(async () => {
			const next = {
				...await this.settings(),
				...patch
			};
			await this.write(join(this.dir, "settings.json"), next);
			return next;
		});
	}
	/** Bildschirme der Geräte, die zuletzt gesehenen zuerst. Nach zwei Monaten ohne Meldung fällt einer weg. */
	async screens() {
		return (await this.read(join(this.dir, "screens.json")).catch(() => void 0) ?? []).filter((s) => Date.now() - s.at < 5184e6);
	}
	saveScreen(id, sent) {
		const [w, h] = [Math.round(Number(sent.w)), Math.round(Number(sent.h))];
		const fine = (n) => n >= 200 && n <= 1e4;
		if (!/^[a-z0-9]{12}$/.test(id) || !fine(w) || !fine(h)) throw new HttpError(400, "Ungültige Größe");
		const text = (value) => typeof value === "string" ? value.slice(0, 60) : "";
		const next = {
			id,
			user: text(sent.user),
			dashboard: text(sent.dashboard),
			w,
			h,
			at: Date.now()
		};
		return this.locked(async () => {
			const list = await this.screens();
			const old = list.find((s) => s.id === id);
			if (old && old.w === w && old.h === h && old.user === next.user && old.dashboard === next.dashboard && next.at - old.at < 864e5) return;
			await this.write(join(this.dir, "screens.json"), [next, ...list.filter((s) => s.id !== id)].slice(0, 30));
		});
	}
	/** Erledigte Hinweise. Nach 30 Tagen vergessen, dann ist der Anlass längst vorbei. */
	async done() {
		return (await this.read(join(this.dir, "done.json")).catch(() => void 0) ?? []).filter((d) => Date.now() - d.at < 2592e6);
	}
	saveDone(sent) {
		const { id, stamp } = sent ?? {};
		if (typeof id !== "string" || typeof stamp !== "string" || !/^[a-z]+:[\w.:-]{1,200}$/.test(id) || stamp.length > 80) throw new HttpError(400, "Ungültige Angabe");
		return this.locked(async () => {
			const rest = (await this.done()).filter((d) => d.id !== id);
			const next = (stamp ? [{
				id,
				stamp,
				at: Date.now()
			}, ...rest] : rest).slice(0, 200);
			await this.write(join(this.dir, "done.json"), next);
			return next;
		});
	}
	/** Gemeinsame Timer und Zettel. Eine kaputte Datei zählt als leer. */
	async shared() {
		const s = await this.read(join(this.dir, "shared.json")).catch(() => void 0);
		return {
			timers: Array.isArray(s?.timers) ? s.timers : [],
			notes: Array.isArray(s?.notes) ? s.notes : []
		};
	}
	saveShared(next) {
		return this.locked(() => this.write(join(this.dir, "shared.json"), next));
	}
	/** Ladepläne samt Fortschritt. Was nicht mehr gültig ist, fällt weg. */
	async charges() {
		const list = await this.read(join(this.dir, "charge.json")).catch(() => void 0);
		return (Array.isArray(list) ? list : []).flatMap((s) => {
			const checked = checkCharge(s?.plan);
			return "plan" in checked ? [{
				...s,
				plan: checked.plan,
				on: s.on === true,
				got: Number(s.got) || 0,
				tries: Number(s.tries) || 0
			}] : [];
		});
	}
	saveCharges(list) {
		return this.locked(() => this.write(join(this.dir, "charge.json"), list));
	}
	/** Essensplan, Haken und Punkte der Familie */
	async family() {
		return readFamily(await this.read(join(this.dir, "family.json")).catch(() => void 0));
	}
	saveFamily(next) {
		return this.locked(() => this.write(join(this.dir, "family.json"), next));
	}
	/** Im Haus übersetzte Texte, eine Datei je Sprache. Eine kaputte Datei zählt als keine. */
	async language(code) {
		return readLanguage(await this.read(join(this.dir, "languages", `${code}.json`)).catch(() => void 0));
	}
	async languages() {
		const codes = (await readdir(join(this.dir, "languages")).catch(() => [])).filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5));
		return (await Promise.all(codes.filter(isCode).map((code) => this.language(code)))).filter((f) => Boolean(f));
	}
	saveLanguage(code, name, texts) {
		return this.locked(async () => {
			const old = await this.language(code);
			const next = Object.fromEntries(Object.entries({
				...old?.texts,
				...texts
			}).filter(([, text]) => text.trim()));
			await this.write(join(this.dir, "languages", `${code}.json`), {
				code,
				name: name || old?.name,
				texts: next
			});
		});
	}
	removeLanguage(code) {
		return this.locked(() => rm(join(this.dir, "languages", `${code}.json`), { force: true }));
	}
	codeFile(name) {
		if (name !== "custom.js" && name !== "custom.css") throw new HttpError(404, "Nicht gefunden");
		return join(this.dir, name);
	}
	/** Eigener Code des Nutzers, leer wenn es keinen gibt */
	code(name) {
		return readFile(this.codeFile(name), "utf8").catch(() => "");
	}
	saveCode(name, text) {
		return this.locked(async () => {
			const path = this.codeFile(name);
			await mkdir(this.dir, { recursive: true });
			await copyFile(path, `${path}.bak`).catch(() => {});
			if (text.trim()) await writeFile(path, text, "utf8");
			else await rm(path, { force: true });
		});
	}
	/** Zugangsschlüssel. Sie verlassen den Server nie, der Browser erfährt nur, ob es einen gibt. */
	async secrets() {
		return await this.read(join(this.dir, "secrets.json")) ?? {};
	}
	/** Leerer Text entfernt einen Schlüssel, nicht genannte bleiben */
	saveSecrets(change) {
		return this.locked(async () => {
			const next = Object.fromEntries(Object.entries({
				...await this.secrets(),
				...change
			}).filter(([, v]) => v));
			await this.write(join(this.dir, "secrets.json"), next);
		});
	}
	/** Verbundene Wandgeräte. Die Schlüssel verlassen den Server nie. */
	async kiosks() {
		const list = await this.read(join(this.dir, "kiosks.json")).catch(() => void 0);
		return Array.isArray(list) ? list.filter((k) => k?.id && k.key) : [];
	}
	changeKiosks(fn) {
		return this.locked(async () => this.write(join(this.dir, "kiosks.json"), fn(await this.kiosks())));
	}
	addKiosk(kiosk) {
		return this.changeKiosks((list) => {
			const old = list.find((k) => k.id === kiosk.id);
			if (!old && list.length >= 30) throw new HttpError(400, "Zu viele Geräte");
			return old ? list.map((k) => k === old ? {
				...kiosk,
				name: old.name
			} : k) : [...list, kiosk];
		});
	}
	changeKiosk(id, patch) {
		return this.changeKiosks((list) => list.map((k) => k.id === id ? {
			...k,
			...patch
		} : k));
	}
	removeKiosk(id) {
		return this.changeKiosks((list) => list.filter((k) => k.id !== id));
	}
	/** Prüfsumme der PIN, nie die PIN selbst */
	async pin() {
		const p = await this.read(join(this.dir, "pin.json")).catch(() => void 0);
		return p?.salt && p.hash ? p : void 0;
	}
	savePin(pin) {
		return this.locked(() => pin ? this.write(join(this.dir, "pin.json"), pin) : rm(join(this.dir, "pin.json"), { force: true }));
	}
	async dashboards() {
		const names = await readdir(join(this.dir, "dashboards")).catch(() => []);
		const out = [];
		for (const name of names.filter((n) => n.endsWith(".json")).sort()) try {
			const d = await this.read(join(this.dir, "dashboards", name));
			if (d?.id) out.push(d);
		} catch {
			console.error(`HorizonView: ${name} ist nicht lesbar und wird übersprungen`);
		}
		return out;
	}
	saveDashboard(id, next) {
		return this.locked(async () => {
			const path = this.file(id);
			if (!next || next.id !== id || !Array.isArray(next.views)) throw new HttpError(400, "Unvollständiges Dashboard");
			const old = await this.read(path);
			if (old && old.rev !== next.rev) throw new HttpError(409, "Das Dashboard wurde inzwischen auf einem anderen Gerät geändert");
			if (old) await this.keepVersion(id, path);
			const saved = {
				...next,
				rev: (old?.rev ?? 0) + 1
			};
			await this.write(path, saved);
			return saved;
		});
	}
	/** Läuft einmal je Umbau. Was der Nutzer danach ändert, bleibt. Der alte Stand liegt unter den Versionen. */
	async migrateOnce(name, change = migrate) {
		const path = join(this.dir, "migrations.json");
		const done = await this.read(path).catch(() => void 0) ?? [];
		if (done.includes(name)) return;
		for (const d of await this.dashboards()) await this.locked(async () => {
			if (!Array.isArray(d.views) || !change(d)) return;
			await this.keepVersion(d.id, this.file(d.id));
			await this.write(this.file(d.id), {
				...d,
				rev: (d.rev ?? 0) + 1
			});
		});
		await this.locked(() => this.write(path, [...done, name]));
	}
	deleteDashboard(id) {
		return this.locked(async () => {
			await this.keepVersion(id, this.file(id));
			await rm(this.file(id), { force: true });
		});
	}
	versionsDir(id) {
		if (!validId(id)) throw new HttpError(400, "Ungültiger Name");
		return join(this.dir, "versions", id);
	}
	async keepVersion(id, path) {
		const dir = this.versionsDir(id);
		await mkdir(dir, { recursive: true });
		await copyFile(path, join(dir, `${Date.now()}.json`)).catch(() => {});
		for (const old of (await this.versions(id)).slice(MAX_VERSIONS)) await rm(join(dir, `${old}.json`), { force: true });
	}
	/** Zeitstempel, neueste zuerst */
	async versions(id) {
		return (await readdir(this.versionsDir(id)).catch(() => [])).map((n) => Number(n.replace(".json", ""))).filter(Boolean).sort((a, b) => b - a);
	}
	async version(id, time) {
		if (!/^\d{10,16}$/.test(time)) throw new HttpError(400, "Ungültige Version");
		const found = await this.read(join(this.versionsDir(id), `${time}.json`));
		if (!found) throw new HttpError(404, "Version nicht gefunden");
		return found;
	}
};
// server/maptiler.ts
var HOST = "https://api.maptiler.com/";
/** Kartenstil und Kacheln von MapTiler. Der Schlüssel wird hier angehängt und aus Antworten entfernt. */
async function mapTiler(key, url, res) {
	if (!key) throw new HttpError(404, "Kein MapTiler-Schlüssel");
	const path = url.pathname.replace(/^\/hv\/maptiler\//, "");
	if (!/^(maps|tiles|fonts|data)\/[\w@%,. /-]+$/.test(path) || /\.\.|%2e|%2f|%5c/i.test(path)) throw new HttpError(400, "Ungültiger Kartenpfad");
	const target = new URL(HOST + path);
	for (const [name, value] of url.searchParams) if (name !== "key") target.searchParams.append(name, value);
	target.searchParams.set("key", key);
	const answer = await fetch(target, { signal: AbortSignal.timeout(15e3) }).catch(() => {
		throw new HttpError(502, "MapTiler ist nicht erreichbar");
	});
	const type = answer.headers.get("content-type") ?? "application/octet-stream";
	let data = Buffer.from(await answer.arrayBuffer());
	if (/json|text/.test(type)) data = Buffer.from(data.toString("utf8").replaceAll(`?key=${key}&`, "?").replaceAll(`?key=${key}`, "").replaceAll(`&key=${key}`, "").replaceAll(key, ""));
	res.writeHead(answer.status, {
		"Content-Type": type,
		"Content-Length": data.length,
		"Cache-Control": answer.ok ? "private, max-age=86400" : "no-store",
		"X-Content-Type-Options": "nosniff"
	});
	res.end(data);
}
// server/proxy.ts
/** Bausteine von HAs Oberfläche, die eingebettete HA-Karten am eigenen Port brauchen */
var PATHS = [
	"/frontend_latest/",
	"/static/",
	"/hacsfiles/",
	"/local/"
];
/** Ressourcen eigener Integrationen, z. B. `/hv-ha/meine_integration/karte.js` */
var ANY = "/hv-ha";
/** HA-Adresse zu einer Anfrage oder `undefined`, wenn sie uns nichts angeht. Nie `/api` oder `/auth`: dort zählt HA falsche Anmeldungen. */
function proxyPath(url) {
	const { pathname, search } = new URL(url, "http://x");
	const path = pathname.startsWith(`${ANY}/`) ? pathname.slice(6) : pathname;
	const clean = new URL(path.replace(/^\/+/, "/"), "http://x").pathname;
	if (/%2f|%5c|%2e/i.test(clean) || /^\/(api|auth)(\/|$)/i.test(clean)) return void 0;
	return pathname.startsWith(`${ANY}/`) || PATHS.some((p) => clean.startsWith(p)) ? clean + search : void 0;
}
/** Nur lesen und ohne Anmeldung: weitergereicht wird, was HA ohnehin jedem im Netz gibt */
function proxy(hassUrl, req, res) {
	const path = req.method === "GET" || req.method === "HEAD" ? proxyPath(req.url ?? "/") : void 0;
	if (!path || !hassUrl) return false;
	const target = new URL(path, hassUrl);
	const send = target.protocol === "https:" ? request$1 : request;
	const headers = { accept: "*/*" };
	const { range } = req.headers;
	if (range) headers.range = range;
	const out = send(target, {
		method: req.method,
		headers,
		rejectUnauthorized: false,
		timeout: 2e4
	}, (answer) => {
		const keep = { "x-content-type-options": "nosniff" };
		for (const name of [
			"content-type",
			"content-length",
			"content-range",
			"accept-ranges",
			"cache-control",
			"etag",
			"last-modified"
		]) {
			const value = answer.headers[name];
			if (value !== void 0) keep[name] = value;
		}
		res.writeHead(answer.statusCode ?? 502, keep);
		answer.pipe(res);
		answer.on("error", () => res.destroy());
	});
	out.on("timeout", () => out.destroy(/* @__PURE__ */ new Error("Zeitüberschreitung")));
	out.on("error", () => res.headersSent ? res.destroy() : res.writeHead(502).end());
	res.on("close", () => out.destroy());
	out.end();
	return true;
}
/** Adresse von HAs App-Modul, steht nur in der Startseite */
function haApp(hassUrl) {
	return new Promise((resolve) => {
		if (!hassUrl) return resolve(void 0);
		(hassUrl.startsWith("https:") ? request$1 : request)(new URL("/", hassUrl), {
			rejectUnauthorized: false,
			timeout: 8e3
		}, (answer) => {
			let text = "";
			answer.setEncoding("utf8").on("data", (part) => text += part).on("end", () => resolve(/\/frontend_latest\/app\.[\w-]+\.js/.exec(text)?.[0]));
		}).on("error", () => resolve(void 0)).on("timeout", () => resolve(void 0)).end();
	});
}
// server/family.ts
/** Essensplan, Haken und Punkte. Der Stand liegt im Speicher, geschrieben wird nur bei Änderungen. */
var FamilyBook = class {
	store;
	state;
	loading;
	constructor(store) {
		this.store = store;
	}
	load() {
		this.loading ??= this.store.family().then((f) => void (this.state = f));
		return this.loading;
	}
	/** `rev`: diesen Stand kennt das Gerät schon */
	async get(rev) {
		await this.load();
		return rev === this.state.rev ? {
			rev,
			same: true
		} : tidyFamily(this.state, Date.now());
	}
	async change(sent) {
		await this.load();
		const now = Date.now();
		const next = applyFamily(this.state, sent, now, `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`);
		if ("error" in next) throw new HttpError(400, next.error);
		this.state = next;
		await this.store.saveFamily(next);
		return next;
	}
};
var all$2 = /* @__PURE__ */ new WeakMap();
function familyBook(store) {
	const one = all$2.get(store) ?? new FamilyBook(store);
	all$2.set(store, one);
	return one;
}
// server/languages.ts
/** Mitgelieferte Sprachen, `dir` ändert sich im Betrieb nicht */
var built = /* @__PURE__ */ new Map();
var load$1 = async (dir) => {
	const names = (await readdir(dir).catch(() => [])).filter((name) => name.endsWith(".json"));
	return (await Promise.all(names.map((name) => readFile(join(dir, name), "utf8").then((text) => readLanguage(JSON.parse(text)), () => void 0).catch(() => void 0)))).filter((f) => Boolean(f)).sort((a, b) => a.name.localeCompare(b.name));
};
/** Sprachen aus dem Programm und eigene Übersetzungen aus dem Haus */
function languageBook(store, dir = "") {
	const shipped = () => {
		const files = built.get(dir) ?? load$1(dir);
		if (dir) built.set(dir, files);
		return files;
	};
	return {
		async list() {
			const [files, own] = [await shipped(), await store.languages()];
			return [...new Set([...files, ...own].map((f) => f.code))].map((code) => {
				const [a, b] = [files.find((f) => f.code === code), own.find((f) => f.code === code)];
				return {
					code,
					name: b?.name ?? a.name,
					own: Object.keys(b?.texts ?? {}).length,
					built: Boolean(a)
				};
			});
		},
		async get(code) {
			const [file, own] = [(await shipped()).find((f) => f.code === code), isCode(code) ? await store.language(code) : void 0];
			if (!file && !own) throw new HttpError(404, "Diese Sprache gibt es hier nicht");
			return {
				code,
				name: own?.name ?? file.name,
				texts: file?.texts ?? {},
				own: own?.texts ?? {}
			};
		},
		/** Nur die geänderten Texte. Ein leerer nimmt die eigene Fassung zurück. */
		async change(code, sent) {
			if (!isCode(code)) throw new HttpError(400, "Ungültiges Kürzel");
			await store.saveLanguage(code, typeof sent?.name === "string" ? sent.name.trim().slice(0, 40) : "", readTexts(sent?.texts, true));
		},
		async remove(code) {
			if (!isCode(code)) throw new HttpError(400, "Ungültiges Kürzel");
			await store.removeLanguage(code);
		}
	};
}
/** Ältere bekommt niemand mehr, auch nicht nach einer Unterbrechung */
var ANNOUNCE_FRESH = 6e4;
var line$1 = (v, max) => typeof v === "string" ? v.replace(/[\s\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "";
/** Prüft, was ein Browser schickt */
function announcement(sent, id, now) {
	const c = sent ?? {};
	const text = line$1(c.text, 300);
	if (!text) return { error: "Die Durchsage ist leer" };
	const to = Array.isArray(c.to) ? c.to.filter((x) => typeof x === "string" && x.length <= 80).slice(0, 50) : [];
	return {
		id,
		text,
		by: line$1(c.by, 40) || void 0,
		to: to.length ? to : void 0,
		from: line$1(c.from, 40) || void 0,
		at: now
	};
}
// server/announce.ts
/** Durchsagen zustellen. Sie liegen nur kurz im Speicher, nichts davon wird aufgeschrieben. */
var Announcer = class {
	list = [];
	waiting = /* @__PURE__ */ new Set();
	/** Beginnt bei der Uhrzeit, damit sie nach einem Neustart nicht hinter dem liegt, was die Geräte kennen */
	last = Date.now();
	sent = [];
	hold;
	constructor(hold) {
		this.hold = hold;
	}
	fresh(now = Date.now()) {
		return this.list = this.list.filter((a) => now - a.at < ANNOUNCE_FRESH);
	}
	say(sent) {
		const now = Date.now();
		this.sent = this.sent.filter((at) => now - at < 3e4);
		if (this.sent.length >= 10) throw new HttpError(429, "Gerade kamen sehr viele Durchsagen. Bitte kurz warten.");
		const next = announcement(sent, Math.max(this.last + 1, now), now);
		if ("error" in next) throw new HttpError(400, next.error);
		this.sent.push(now);
		this.last = next.id;
		this.fresh(now).push(next);
		for (const ring of this.waiting) ring();
	}
	/** Ohne `after` nur der Anfangsstand: Wer gerade erst öffnet, hört nichts Altes */
	async after(after, gone) {
		if (after === void 0 || !Number.isFinite(after) || after > this.last) return {
			list: [],
			last: this.last
		};
		const news = () => this.fresh().filter((a) => a.id > after);
		if (!news().length && this.last <= after) {
			let ring;
			const rung = new Promise((r) => ring = r);
			const timer = setTimeout(ring, this.hold);
			this.waiting.add(ring);
			await Promise.race([rung, gone]);
			clearTimeout(timer);
			this.waiting.delete(ring);
		}
		return {
			list: news(),
			last: this.last
		};
	}
};
var all$1 = /* @__PURE__ */ new WeakMap();
function announcer(store, hold = 25e3) {
	const one = all$1.get(store) ?? new Announcer(hold);
	all$1.set(store, one);
	return one;
}
// ../horizonview-kiosk/src/protocol.js
/**
* Verbindung zwischen Wandgerät und HorizonView. Dieselbe Datei steckt in der App und im Server.
*
* Beide tauschen öffentliche Schlüssel aus und errechnen daraus denselben geheimen. Der Code am Bildschirm entsteht aus
* genau diesem Austausch: Hängt jemand dazwischen, passt er nicht. Das Gerät legt sich vorher mit `commitOf` fest,
* sonst ließe sich ein passender Code suchen. Der geheime Schlüssel geht nie über das Netz.
*/
var sha = (text) => createHash("sha256").update(text).digest();
var isKioskId = (id) => typeof id === "string" && /^[a-z0-9]{12}$/.test(id);
var commitOf = (pub) => sha(pub).toString("base64url");
function newPair() {
	const { publicKey, privateKey } = generateKeyPairSync("x25519");
	return {
		privateKey,
		pub: publicKey.export({
			type: "spki",
			format: "der"
		}).toString("base64url")
	};
}
/** Gemeinsamer Schlüssel und der sechsstellige Code dazu */
function agree(privateKey, theirs, id, devicePub, serverPub) {
	const publicKey = createPublicKey({
		key: Buffer.from(theirs, "base64url"),
		type: "spki",
		format: "der"
	});
	if (publicKey.asymmetricKeyType !== "x25519") throw new Error("Falscher Schlüssel");
	const shared = diffieHellman({
		privateKey,
		publicKey
	});
	const salt = sha(`${id}.${devicePub}.${serverPub}`);
	const derive = (what, size) => Buffer.from(hkdfSync("sha256", shared, salt, `horizonview-kiosk ${what}`, size));
	return {
		key: derive("key", 32).toString("base64url"),
		code: String(derive("code", 6).readUIntBE(0, 6) % 1e6).padStart(6, "0")
	};
}
/** Siegel unter einer Nachricht. `way`: `ask` vom Gerät, `answer` vom Server, damit niemand eine zurückspielt */
var seal = (key, way, id, count, body) => createHmac("sha256", Buffer.from(key, "base64url")).update(`${way}.${id}.${count}.`).update(body).digest("base64url");
function sealed(key, way, id, count, body, given) {
	const [want, got] = [Buffer.from(seal(key, way, id, count, body)), Buffer.from(String(given ?? ""))];
	return want.length === got.length && timingSafeEqual(want, got);
}
// src/lib/kiosks.ts
/** Befehle, die ein Gerät annimmt. Es prüft jeden Wert noch einmal selbst. */
var KIOSK_COMMANDS = [
	"screen",
	"volume",
	"mute",
	"output",
	"tone",
	"keyboard",
	"sleep",
	"wake",
	"full",
	"reload",
	"restart",
	"update"
];
// server/kiosk.ts
var WAITING = 6e5;
/** So lange bleibt eine Anfrage des Geräts offen, bis es etwas Neues gibt */
var HOLD = 25e3;
/** Ein „Aufwecken“ von gestern soll niemand mehr bekommen */
var FRESH = 6e4;
var MAX_TEXT$1 = 8e3;
var text$1 = (value, max = 60) => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) : "";
var plain = (status, value) => ({
	status,
	body: JSON.stringify(value)
});
var KioskDesk = class {
	store;
	folder;
	hold;
	waiting = /* @__PURE__ */ new Map();
	live = /* @__PURE__ */ new Map();
	made;
	constructor(store, folder, hold) {
		this.store = store;
		this.folder = folder;
		this.hold = hold;
	}
	/** Die mitgelieferte App, einmal gelesen */
	app() {
		this.made ??= Promise.all([readFile(`${this.folder}/kiosk.json`, "utf8"), readFile(`${this.folder}/kiosk.tgz`)]).then(([about, file]) => ({
			version: String(JSON.parse(about).version),
			file
		})).catch(() => void 0);
		return this.made;
	}
	of(id) {
		const live = this.live.get(id) ?? {
			state: {},
			seen: 0,
			count: 0,
			last: 0,
			queue: []
		};
		this.live.set(id, live);
		return live;
	}
	open() {
		for (const [id, w] of this.waiting) if (Date.now() - w.at > (w.key ? WAITING : 15e3)) this.waiting.delete(id);
		return this.waiting;
	}
	/** Zwei Schritte: erst festlegen, dann den eigenen Schlüssel zeigen */
	pair(sent) {
		const { id, commit, pub } = sent ?? {};
		if (!isKioskId(id)) throw new HttpError(400, "Ungültige Angabe");
		const open = this.open();
		if (typeof commit === "string") {
			if (commit.length !== 43) throw new HttpError(400, "Ungültige Angabe");
			if (!open.has(id) && open.size >= 5) throw new HttpError(429, "Zu viele Versuche. Bitte kurz warten.");
			const pair = newPair();
			open.set(id, {
				name: text$1(sent.name) || "Wandgerät",
				version: text$1(sent.version, 20),
				commit,
				pair,
				at: Date.now(),
				wrong: 0
			});
			return plain(200, { pub: pair.pub });
		}
		const w = open.get(id);
		if (!w || w.key || typeof pub !== "string" || pub.length > 200 || commitOf(pub) !== w.commit) throw new HttpError(400, "Ungültige Angabe");
		try {
			Object.assign(w, agree(w.pair.privateKey, pub, id, pub, w.pair.pub));
		} catch {
			throw new HttpError(400, "Ungültige Angabe");
		}
		return plain(200, {});
	}
	/** Nur mit gültigem Siegel, und jede Nummer nur einmal */
	async trusted(req, body) {
		const id = req.headers["x-kiosk"];
		const count = Number(req.headers["x-kiosk-count"]);
		if (!isKioskId(id) || !Number.isSafeInteger(count) || count <= 0) throw new HttpError(400, "Ungültige Angabe");
		const given = req.headers["x-kiosk-seal"];
		const w = this.open().get(id);
		const saved = (await this.store.kiosks()).find((k) => k.id === id);
		if (!saved || !sealed(saved.key, "ask", id, count, body, given)) {
			if (w?.key && sealed(w.key, "ask", id, count, body, given)) return { wait: true };
			throw new HttpError(403, "Nicht verbunden");
		}
		const live = this.of(id);
		if (count <= live.count) return { behind: live.count };
		live.count = count;
		return {
			saved,
			live,
			id,
			count
		};
	}
	signed(saved, count, body, type = "application/json") {
		return {
			status: 200,
			body,
			headers: {
				"Content-Type": type,
				"x-kiosk-seal": seal(saved.key, "answer", saved.id, count, body)
			}
		};
	}
	/** Das Gerät meldet seinen Stand und wartet auf Befehle */
	async link(req, body, gone) {
		if (body.length > MAX_TEXT$1) throw new HttpError(413, "Zu groß");
		const who = await this.trusted(req, body);
		if ("wait" in who) return plain(202, {});
		if ("behind" in who) return plain(409, { count: who.behind });
		const { saved, live, count } = who;
		const sent = JSON.parse(body);
		if (sent.hello) return this.signed(saved, count, "{}");
		live.state = sent.state && typeof sent.state === "object" ? sent.state : {};
		live.seen = Date.now();
		const done = Number(sent.done) || 0;
		live.queue = live.queue.filter((c) => c.id > done);
		live.last = Math.max(live.last, done);
		const version = text$1(sent.version, 20);
		if (version && version !== saved.version) await this.store.changeKiosk(saved.id, { version });
		live.ring?.();
		const fresh = () => live.queue = live.queue.filter((c) => Date.now() - c.at < FRESH);
		if (!fresh().length && count === live.count) {
			let timer;
			await Promise.race([gone, new Promise((ring) => (live.ring = ring, timer = setTimeout(ring, this.hold)))]);
			clearTimeout(timer);
		}
		live.seen = Date.now();
		return this.signed(saved, count, JSON.stringify({ commands: fresh().map(({ id, name, value }) => ({
			id,
			name,
			value
		})) }));
	}
	/** Die App für ein Update, mit Siegel */
	async update(req, body) {
		const who = await this.trusted(req, body);
		if ("behind" in who) return plain(409, { count: who.behind });
		const app = await this.app();
		if ("wait" in who || !app) throw new HttpError(404, "Nicht gefunden");
		return this.signed(who.saved, who.count, app.file, "application/gzip");
	}
	async file() {
		const app = await this.app();
		if (!app) throw new HttpError(404, "Nicht gefunden");
		return {
			status: 200,
			body: app.file,
			headers: { "Content-Type": "application/gzip" }
		};
	}
	/** Ein Befehl im Terminal des neuen Geräts richtet alles ein */
	setup(host, secure) {
		if (!host || !/^[\w.-]+(:\d{1,5})?$|^\[[\da-f:]+\](:\d{1,5})?$/i.test(host)) throw new HttpError(400, "Ungültige Angabe");
		const base = `${secure ? "https" : "http"}://${host}`;
		return {
			status: 200,
			body: `#!/usr/bin/env bash
# Richtet die HorizonView-Kiosk-App für den angemeldeten Benutzer ein, ohne sudo.
set -euo pipefail
d=$(mktemp -d)
trap 'rm -rf -- "$d"' EXIT
get() { if command -v curl >/dev/null; then curl -fsSL "$1"; else wget -qO- "$1"; fi; }
get '${base}/hv/kiosk/app.tgz' | tar -xz -C "$d"
bash "$d/installieren.sh" --autostart --adresse '${base}/' --starten </dev/null
`,
			headers: { "Content-Type": "text/plain; charset=utf-8" }
		};
	}
	async list(port) {
		return {
			kiosks: (await this.store.kiosks()).map(({ id, name, version }) => {
				const live = this.live.get(id);
				return {
					id,
					name,
					version,
					seen: live?.seen ?? 0,
					online: Date.now() - (live?.seen ?? 0) < this.hold + 15e3,
					state: live?.state ?? {}
				};
			}),
			pending: [...this.open()].filter(([, w]) => w.key).map(([id, w]) => ({
				id,
				name: w.name,
				at: w.at
			})),
			app: (await this.app())?.version,
			port
		};
	}
	async accept(sent) {
		const code = String(sent?.code ?? "").replace(/\D/g, "");
		const id = String(sent?.id ?? "");
		const w = this.open().get(id);
		if (!w?.key) throw new HttpError(404, "Das Gerät wartet nicht mehr. Starte das Verbinden dort noch einmal.");
		if (code !== w.code) {
			if (++w.wrong >= 5) this.waiting.delete(id);
			throw new HttpError(403, w.wrong >= 5 ? "Zu oft falsch. Starte das Verbinden am Gerät noch einmal." : "Der Code stimmt nicht");
		}
		this.live.delete(id);
		await this.store.addKiosk({
			id,
			name: w.name,
			key: w.key,
			version: w.version
		});
		this.waiting.delete(id);
	}
	async command(id, name, value) {
		if (!KIOSK_COMMANDS.includes(name) || JSON.stringify(value ?? null).length > 500) throw new HttpError(400, "Ungültige Angabe");
		if (!(await this.store.kiosks()).some((k) => k.id === id)) throw new HttpError(404, "Nicht gefunden");
		const live = this.of(id);
		live.queue = [...live.queue.filter((c) => c.name !== name), {
			id: live.last = Math.max(live.last + 1, Date.now()),
			name,
			value,
			at: Date.now()
		}];
		live.ring?.();
	}
	rename(id, name) {
		return this.store.changeKiosk(id, { name: text$1(name) || "Wandgerät" });
	}
	async remove(id) {
		if (this.waiting.delete(id)) return;
		await this.store.removeKiosk(id);
		this.live.get(id)?.ring?.();
		this.live.delete(id);
	}
};
var desks = /* @__PURE__ */ new WeakMap();
function kioskDesk(store, folder, hold = HOLD) {
	const desk = desks.get(store) ?? new KioskDesk(store, folder, hold);
	desks.set(store, desk);
	return desk;
}
/** Eigener Port des Add-ons, damit die Anleitung die richtige Adresse zeigt */
var asked;
async function ownPort(token = process.env.SUPERVISOR_TOKEN) {
	if (!token) return;
	if (asked && Date.now() - asked.at < 6e4) return asked.port;
	const info = await fetch("http://supervisor/addons/self/info", {
		headers: { Authorization: `Bearer ${token}` },
		signal: AbortSignal.timeout(4e3)
	}).then((r) => r.json()).catch(() => void 0);
	asked = {
		at: Date.now(),
		port: Object.values(info?.data?.network ?? {}).find((p) => typeof p === "number") ?? void 0
	};
	return asked.port;
}
// server/pin.ts
var derive = (pin, salt) => new Promise((resolve, reject) => scrypt(pin, Buffer.from(salt, "hex"), 32, (error, key) => error ? reject(error) : resolve(key)));
var FREE = 5;
/** Die PIN des Tippschutzes. Gespeichert ist nur eine Prüfsumme, und niemand darf lange raten. */
var PinBook = class {
	store;
	wrong = /* @__PURE__ */ new Map();
	constructor(store) {
		this.store = store;
	}
	async has() {
		return Boolean(await this.store.pin());
	}
	/** Leer entfernt sie */
	async set(pin) {
		if (pin && !/^\d{4,8}$/.test(pin)) throw new HttpError(400, "Die PIN braucht 4 bis 8 Ziffern");
		const salt = randomBytes(16).toString("hex");
		await this.store.savePin(pin ? {
			salt,
			hash: (await derive(pin, salt)).toString("hex")
		} : void 0);
		this.wrong.clear();
	}
	async check(who, pin) {
		const saved = await this.store.pin();
		const seen = this.wrong.get(who) ?? {
			count: 0,
			until: 0
		};
		if (Date.now() < seen.until) throw new HttpError(429, "Zu viele Versuche. Bitte kurz warten.");
		if (!saved) throw new HttpError(404, "Es ist keine PIN eingerichtet");
		const count = seen.count + 1;
		this.wrong.set(who, {
			count,
			until: count >= FREE ? Date.now() + Math.min(300, 30 * 2 ** (count - FREE)) * 1e3 : 0
		});
		if (!/^\d{4,8}$/.test(pin) || !timingSafeEqual(await derive(pin, saved.salt), Buffer.from(saved.hash, "hex"))) throw new HttpError(403, "Falsche PIN");
		this.wrong.delete(who);
	}
};
var books = /* @__PURE__ */ new WeakMap();
function pinBook(store) {
	const book = books.get(store) ?? new PinBook(store);
	books.set(store, book);
	return book;
}
// server/media.ts
var TYPES$1 = {
	".webp": "image/webp",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".gif": "image/gif",
	".avif": "image/avif"
};
var isMediaName = (name) => name.length < 160 && !/[\\/\0]|\.\./.test(name) && !name.startsWith(".") && extname(name).toLowerCase() in TYPES$1;
var folders = (o) => ({
	own: join(o.store.dir, "media"),
	built: o.mediaDir,
	share: join(o.shareDir, "media")
});
/** Bilder für Karten, getrennt vom Bildwechsel des Mediaplayers */
var cardImages = (o) => ({
	own: join(o.store.dir, "images"),
	built: "",
	share: ""
});
var all = (f) => [
	f.own,
	f.built,
	f.share
].filter(Boolean);
/** Gleicher Name zählt einmal, auch wenn das Bild als PNG und WebP da liegt. Eigene Bilder gewinnen. */
async function listMedia(f) {
	const found = /* @__PURE__ */ new Map();
	for (const [dir, own] of [
		[f.own, true],
		[f.built, false],
		[f.share, false]
	]) {
		const names = (await (dir ? readdir(dir).catch(() => []) : [])).filter(isMediaName).sort((a, b) => Number(b.endsWith(".webp")) - Number(a.endsWith(".webp")));
		for (const name of names) {
			const key = name.slice(0, -extname(name).length).toLowerCase();
			if (!found.has(key)) found.set(key, own ? {
				name,
				own
			} : { name });
		}
	}
	return [...found.values()].sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own)) || a.name.localeCompare(b.name, "de", { numeric: true }));
}
async function readMedia(f, name) {
	if (!isMediaName(name)) return;
	for (const dir of all(f)) {
		const data = await readFile(join(dir, name)).catch(() => void 0);
		if (data) return {
			data,
			type: TYPES$1[extname(name).toLowerCase()]
		};
	}
	const same = f.built && (await readdir(f.built).catch(() => [])).find((x) => isMediaName(x) && x.slice(0, -extname(x).length) === name.slice(0, -extname(name).length));
	const data = same && await readFile(join(f.built, same)).catch(() => void 0);
	if (data) return {
		data,
		type: TYPES$1[extname(same).toLowerCase()]
	};
}
/** Erkennt das Bild am Inhalt, nicht am Namen */
function kindOf$1(data) {
	if (data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP") return ".webp";
	if (data[0] === 255 && data[1] === 216) return ".jpg";
	if (data.subarray(1, 4).toString("latin1") === "PNG") return ".png";
}
/**
* `secret`: hängt eine zufällige Kennung an. Bilder lassen sich ohne Anmeldung abrufen (`<img>` schickt keine mit),
* so findet einen Grundriss nur, wer die Adresse kennt. Gleiche Dateinamen überschreiben sich dann auch nicht.
*/
async function saveMedia(f, name, data, secret = false) {
	const kind = kindOf$1(data);
	if (!kind) return;
	const base = name.replace(/\.[^.]*$/, "").replace(/[^\p{L}\p{N} _-]+/gu, "_").trim().slice(0, 80) || "bild";
	const stem = secret ? `${base}-${randomBytes(6).toString("hex")}` : base;
	await mkdir(f.own, { recursive: true });
	await writeFile(join(f.own, stem + kind), data);
	return {
		name: stem + kind,
		own: true
	};
}
async function removeMedia(f, name) {
	if (isMediaName(name)) await rm(join(f.own, name), { force: true });
}
// src/lib/rules.ts
/** Gewünschte Zustände als Liste */
var wanted = (r) => (Array.isArray(r.is) ? r.is : String(r.is ?? "").split(",")).map((s) => String(s).trim()).filter(Boolean);
// src/lib/timers.ts
var TIMER_ID_PREFIX = "horizon_timer_";
var WEEKDAYS = [
	"mon",
	"tue",
	"wed",
	"thu",
	"fri",
	"sat",
	"sun"
];
var ENTITY$2 = /^(switch|light|input_boolean|fan)\.[a-z0-9_]+$/;
var TIME$2 = /^([01]\d|2[0-3]):[0-5]\d$/;
var DATE = /^\d{4}-\d{2}-\d{2}$/;
var ID = /^horizon_timer_\d{1,20}$/;
function isTimerId(id) {
	return typeof id === "string" && ID.test(id);
}
function canSchedule(entityId) {
	return typeof entityId === "string" && ENTITY$2.test(entityId);
}
function isDate(value) {
	if (typeof value !== "string" || !DATE.test(value)) return false;
	const date = /* @__PURE__ */ new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
/** Prüft fremde Eingaben. Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
function checkTimer(raw) {
	const r = raw && typeof raw === "object" ? raw : {};
	if (!canSchedule(r.entity_id)) return { error: "Dieses Gerät lässt sich nicht per Zeit schalten" };
	if (r.mode !== "once" && r.mode !== "repeat") return { error: "Unbekannte Art von Zeitplan" };
	const on = r.on || void 0;
	const off = r.off || void 0;
	if (!on && !off) return { error: "Mindestens eine Uhrzeit angeben" };
	for (const time of [on, off]) if (time !== void 0 && (typeof time !== "string" || !TIME$2.test(time))) return { error: "Ungültige Uhrzeit" };
	const timer = {
		entity_id: r.entity_id,
		mode: r.mode
	};
	if (on) timer.on = on;
	if (off) timer.off = off;
	if (timer.mode === "once") {
		if (on && !isDate(r.on_date)) return { error: "Datum zum Einschalten fehlt" };
		if (off && !isDate(r.off_date)) return { error: "Datum zum Ausschalten fehlt" };
		if (on) timer.on_date = r.on_date;
		if (off) timer.off_date = r.off_date;
		if (on && off && `${timer.off_date}T${off}` <= `${timer.on_date}T${on}`) return { error: "Ausschalten muss nach dem Einschalten liegen" };
		return { timer };
	}
	if (on && on === off) return { error: "Ein- und Ausschalten haben dieselbe Uhrzeit" };
	const days = Array.isArray(r.weekdays) ? r.weekdays : [];
	const weekdays = WEEKDAYS.filter((day) => days.includes(day));
	if (weekdays.length && weekdays.length < 7) timer.weekdays = weekdays;
	for (const key of ["from", "to"]) {
		if (!r[key]) continue;
		if (!isDate(r[key])) return { error: "Ungültiges Datum im Zeitraum" };
		timer[key] = r[key];
	}
	if (timer.from && timer.to && timer.to < timer.from) return { error: "Das Ende des Zeitraums liegt vor dem Anfang" };
	return { timer };
}
/** Ausschalten erst am nächsten Tag, z. B. 17:00 an und 01:00 aus */
function overnight(timer) {
	return timer.mode === "repeat" && Boolean(timer.on && timer.off && timer.off < timer.on);
}
function branch(timer, action) {
	const conditions = [{
		condition: "trigger",
		id: action
	}];
	if (timer.mode === "once") {
		const date = action === "on" ? timer.on_date : timer.off_date;
		conditions.push({
			condition: "template",
			value_template: `{{ now().date().isoformat() == '${date}' }}`
		});
	} else {
		const shift = action === "off" && overnight(timer);
		if (timer.weekdays?.length) conditions.push({
			condition: "time",
			weekday: WEEKDAYS.filter((_, i) => timer.weekdays.includes(WEEKDAYS[shift ? (i + 6) % 7 : i]))
		});
		if (timer.from || timer.to) {
			const day = shift ? "(now() - timedelta(days=1)).date().isoformat()" : "now().date().isoformat()";
			const parts = [timer.from && `${day} >= '${timer.from}'`, timer.to && `${day} <= '${timer.to}'`].filter(Boolean);
			conditions.push({
				condition: "template",
				value_template: `{{ ${parts.join(" and ")} }}`
			});
		}
	}
	return {
		conditions,
		sequence: [{
			action: `homeassistant.turn_${action}`,
			target: { entity_id: timer.entity_id }
		}]
	};
}
/** Automation für die HA-Konfiguration. `timer` muss durch checkTimer gelaufen sein. */
function buildAutomation(timer, name) {
	const used = ["on", "off"].filter((action) => timer[action]);
	return {
		alias: `Zeitplan ${name}`,
		description: "Von HorizonView angelegt. Änderungen bitte dort machen.",
		variables: { horizon_timer: timer },
		triggers: used.map((action) => ({
			trigger: "time",
			at: `${timer[action]}:00`,
			id: action
		})),
		conditions: [],
		actions: [{ choose: used.map((action) => branch(timer, action)) }],
		mode: "queued"
	};
}
// src/lib/flows.ts
var SCENE_ID = "horizon_scene_";
var FLOW_ID = "horizon_flow_";
var isSceneId = (id) => typeof id === "string" && /^horizon_scene_\d{1,20}$/.test(id);
var isFlowId = (id) => typeof id === "string" && /^horizon_flow_\d{1,20}$/.test(id);
var ENTITY$1 = /^[a-z_]+\.[a-z0-9_]+$/;
var TIME$1 = /^([01]\d|2[0-3]):[0-5]\d$/;
var ICON$1 = /^[a-z0-9-]+:[a-z0-9-]+$/;
var domain = (id) => id.split(".")[0];
var GONE = ["unavailable", "unknown"];
var PRESSED = [
	"button",
	"input_button",
	"event",
	"scene"
];
/** Was ein Schritt mit Geräten tun kann, und mit welchen */
var DO = {
	on: {
		name: "Einschalten",
		action: "homeassistant.turn_on",
		domains: [
			"light",
			"switch",
			"fan",
			"input_boolean",
			"humidifier",
			"media_player",
			"climate",
			"siren"
		]
	},
	off: {
		name: "Ausschalten",
		action: "homeassistant.turn_off",
		domains: [
			"light",
			"switch",
			"fan",
			"input_boolean",
			"humidifier",
			"media_player",
			"climate",
			"siren"
		]
	},
	open: {
		name: "Rollos öffnen",
		action: "cover.open_cover",
		domains: ["cover"]
	},
	close: {
		name: "Rollos und Tore schließen",
		action: "cover.close_cover",
		domains: ["cover"]
	},
	lock: {
		name: "Abschließen",
		action: "lock.lock",
		domains: ["lock"]
	},
	pause: {
		name: "Wiedergabe anhalten",
		action: "media_player.media_pause",
		domains: ["media_player"]
	},
	clean: {
		name: "Saugroboter losschicken",
		action: "vacuum.start",
		domains: ["vacuum"]
	},
	dock: {
		name: "Saugroboter zur Station",
		action: "vacuum.return_to_base",
		domains: ["vacuum"]
	}
};
/** Diese Werte merkt sich eine Szene je Gerät */
var KEEP = {
	light: [
		"brightness",
		"color_temp_kelvin",
		"hs_color",
		"effect"
	],
	cover: ["current_position", "current_tilt_position"],
	climate: [
		"temperature",
		"target_temp_high",
		"target_temp_low",
		"fan_mode",
		"preset_mode",
		"swing_mode"
	],
	fan: [
		"percentage",
		"preset_mode",
		"oscillating"
	],
	media_player: ["volume_level", "source"],
	humidifier: ["humidity", "mode"],
	switch: [],
	input_boolean: [],
	input_select: [],
	select: [],
	input_number: [],
	number: []
};
Object.keys(KEEP);
var text = (v, max) => String(v ?? "").trim().slice(0, max);
/** Home Assistant würde solche Zeichen als Rechenvorschrift ausführen */
var plainText = (s) => !/\{[{%#]/.test(s);
var number = (v, min, max) => v === void 0 || v === "" || v === null || !Number.isFinite(Number(v)) ? void 0 : Math.min(max, Math.max(min, Number(v)));
function checkScene(raw) {
	const r = raw && typeof raw === "object" ? raw : {};
	const name = text(r.name, 60);
	if (!name) return { error: "Gib der Szene einen Namen" };
	const entities = {};
	const list = Object.entries(r.entities && typeof r.entities === "object" ? r.entities : {});
	if (!list.length) return { error: "Wähle mindestens ein Gerät" };
	if (list.length > 100) return { error: "Zu viele Geräte" };
	for (const [id, value] of list) {
		const v = value && typeof value === "object" ? value : {};
		const keep = KEEP[domain(id)];
		if (!ENTITY$1.test(id) || !keep) return { error: "Dieses Gerät passt nicht in eine Szene" };
		const state = text(v.state, 120);
		if (!state || GONE.includes(state)) return { error: "Ein Gerät ist gerade nicht erreichbar" };
		entities[id] = { state };
		for (const key of keep) {
			const x = v[key];
			if (typeof x === "number" || typeof x === "boolean" || typeof x === "string" && x.length < 120 || Array.isArray(x) && x.length <= 3 && x.every((n) => typeof n === "number")) entities[id][key] = x;
		}
	}
	return { scene: {
		name,
		...ICON$1.test(r.icon) ? { icon: r.icon } : {},
		entities
	} };
}
var buildScene = (s) => ({
	name: s.name,
	...s.icon ? { icon: s.icon } : {},
	entities: s.entities,
	metadata: Object.fromEntries(Object.keys(s.entities).map((id) => [id, { entity_only: true }]))
});
function checkRule(r) {
	if (!r.entity || !ENTITY$1.test(r.entity)) return;
	const is = wanted(r).filter((s) => s.length < 120).slice(0, 20);
	const above = number(r.above, -1e9, 1e9);
	const below = number(r.below, -1e9, 1e9);
	return {
		entity: r.entity,
		...is.length ? { is } : {},
		...above !== void 0 ? { above } : {},
		...below !== void 0 ? { below } : {},
		...r.not ? { not: true } : {}
	};
}
function checkFlow(raw) {
	const r = raw && typeof raw === "object" ? raw : {};
	const list = (v) => Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
	const flow = { name: text(r.name, 60) };
	if (!flow.name) return { error: "Gib dem Ablauf einen Namen" };
	if (!plainText(flow.name)) return { error: "Der Text darf keine doppelten geschweiften Klammern enthalten" };
	if (ICON$1.test(r.icon)) flow.icon = r.icon;
	const starts = [];
	for (const s of list(r.starts).slice(0, 20)) {
		const type = s.type ?? "time";
		if (type === "time") {
			if (!TIME$1.test(s.at ?? "")) return { error: "Bei „Wann“ fehlt eine Uhrzeit" };
			starts.push({
				type,
				at: s.at
			});
		} else if (type === "sunset" || type === "sunrise") starts.push({
			type,
			...number(s.shift, -240, 240) ? { shift: number(s.shift, -240, 240) } : {}
		});
		else if (type === "away" || type === "home") starts.push({ type });
		else if (type === "state") {
			const rule = checkRule(s);
			if (!rule) return { error: "Bei „Wann“ fehlt ein Gerät" };
			if (rule.above !== void 0 && rule.below !== void 0 && Number(rule.above) >= Number(rule.below)) return { error: "Der erste Wert muss kleiner sein als der zweite." };
			const wait = number(s.for, 0, 1440);
			starts.push({
				type,
				...rule,
				...wait ? { for: wait } : {}
			});
		} else return { error: "Unbekannter Auslöser" };
	}
	if (starts.length) flow.starts = starts;
	const days = [
		...WEEKDAYS,
		"workday",
		"weekend"
	].filter((d) => Array.isArray(r.days) && r.days.includes(d));
	if (days.length) flow.days = days;
	for (const key of ["from", "to"]) if (TIME$1.test(r[key] ?? "")) flow[key] = r[key];
	if (r.sun === "day" || r.sun === "night") flow.sun = r.sun;
	if (r.who === "home" || r.who === "away") flow.who = r.who;
	const only = list(r.only).slice(0, 20).map((x) => checkRule(x));
	if (only.some((x) => !x)) return { error: "Bei „Nur wenn“ fehlt ein Gerät" };
	if (only.length) flow.only = only;
	const steps = [];
	for (const s of list(r.steps).slice(0, 40)) {
		const type = s.type ?? "device";
		if (type === "device") {
			const what = DO[s.to ?? "on"];
			const entities = (Array.isArray(s.entities) ? s.entities : []).filter((id) => typeof id === "string" && ENTITY$1.test(id)).slice(0, 100);
			if (!what || !entities.length) return { error: "Bei „Dann“ fehlt ein Gerät" };
			if (entities.some((id) => !what.domains.includes(domain(id)))) return { error: "Ein Gerät passt nicht zu dem, was es tun soll" };
			const level = number(s.level, 1, 100);
			steps.push({
				type,
				to: s.to ?? "on",
				entities,
				...level && (s.to ?? "on") === "on" ? { level } : {}
			});
		} else if (type === "scene") {
			if (!/^(scene|script)\.[a-z0-9_]+$/.test(s.entity ?? "")) return { error: "Bei „Dann“ fehlt eine Szene" };
			steps.push({
				type,
				entity: s.entity
			});
		} else if (type === "temperature") {
			const entities = (Array.isArray(s.entities) ? s.entities : []).filter((id) => typeof id === "string" && /^climate\.[a-z0-9_]+$/.test(id));
			if (!entities.length) return { error: "Bei „Dann“ fehlt ein Gerät" };
			steps.push({
				type,
				entities,
				temperature: number(s.temperature, 4, 35) ?? 20
			});
		} else if (type === "notify") {
			const [title, message] = [text(s.title, 120), text(s.text, 500)];
			if (!message) return { error: "Bei der Nachricht fehlt der Text" };
			if (!plainText(title + message)) return { error: "Der Text darf keine doppelten geschweiften Klammern enthalten" };
			if (s.service && !/^notify\.[a-z0-9_]+$/.test(s.service)) return { error: "Unbekannter Empfänger" };
			steps.push({
				type,
				...s.service ? { service: s.service } : {},
				...title ? { title } : {},
				text: message
			});
		} else if (type === "wait") steps.push({
			type,
			minutes: number(s.minutes, .1, 1440) ?? 1
		});
		else return { error: "Unbekannter Schritt" };
	}
	if (!steps.length) return { error: "Es fehlt noch, was passieren soll" };
	flow.steps = steps;
	return { flow };
}
/** Rollos und Tore, die aufgehen würden. Der Server prüft, dass kein Tor und keine Tür dabei ist. */
var opens = (x) => "entities" in x ? Object.entries(x.entities).filter(([id, v]) => domain(id) === "cover" && (v.state !== "closed" || Number(v.current_position) > 0)).map(([id]) => id) : (x.steps ?? []).filter((s) => s.type === "device" && s.to === "open").flatMap((s) => s.entities ?? []);
var minutes = (n) => ({ seconds: Math.round(n * 60) });
function trigger(s) {
	if (s.type === "sunset" || s.type === "sunrise") return [{
		trigger: "sun",
		event: s.type,
		offset: Math.round((s.shift ?? 0) * 60)
	}];
	if (s.type === "away") return [{
		trigger: "state",
		entity_id: "zone.home",
		to: "0",
		not_from: GONE,
		for: { minutes: 3 }
	}];
	if (s.type === "home") return [{
		trigger: "state",
		entity_id: "zone.home",
		from: "0",
		not_to: ["0", ...GONE]
	}];
	if (s.type !== "state") return [{
		trigger: "time",
		at: `${s.at}:00`
	}];
	const wait = s.for ? { for: minutes(s.for) } : {};
	const entity_id = s.entity;
	if (PRESSED.includes(domain(entity_id))) return [{
		trigger: "state",
		entity_id,
		not_from: ["unavailable"],
		not_to: GONE
	}];
	const states = wanted(s);
	if (!states.length && (s.above !== void 0 || s.below !== void 0)) {
		const base = {
			trigger: "numeric_state",
			entity_id
		};
		if (s.not) return [...s.above !== void 0 ? [{
			...base,
			below: s.above,
			...wait
		}] : [], ...s.below !== void 0 ? [{
			...base,
			above: s.below,
			...wait
		}] : []];
		return [{
			...base,
			...s.above !== void 0 ? { above: s.above } : {},
			...s.below !== void 0 ? { below: s.below } : {},
			...wait
		}];
	}
	const is = states.length ? states : ["on"];
	return [s.not ? {
		trigger: "state",
		entity_id,
		from: is,
		not_to: [...is, ...GONE],
		...wait
	} : {
		trigger: "state",
		entity_id,
		to: is,
		not_from: GONE,
		...wait
	}];
}
function condition(r) {
	const states = wanted(r);
	const test = !states.length && (r.above !== void 0 || r.below !== void 0) ? {
		condition: "numeric_state",
		entity_id: r.entity,
		...r.above !== void 0 ? { above: r.above } : {},
		...r.below !== void 0 ? { below: r.below } : {}
	} : {
		condition: "state",
		entity_id: r.entity,
		state: states.length ? states : ["on"]
	};
	return r.not ? {
		condition: "not",
		conditions: [test]
	} : test;
}
var weekdays = (days) => WEEKDAYS.filter((d, i) => days.includes(d) || days.includes(i < 5 ? "workday" : "weekend"));
function conditions(f) {
	const out = [];
	const days = f.days?.length ? weekdays(f.days) : void 0;
	const span = (from, to, on = days) => ({
		condition: "time",
		...from ? { after: `${from}:00` } : {},
		...to ? { before: `${to}:00` } : {},
		...on ? { weekday: on } : {}
	});
	if (days && f.from && f.to && f.from > f.to) out.push({
		condition: "or",
		conditions: [span(f.from), span(void 0, f.to, WEEKDAYS.filter((_, i) => days.includes(WEEKDAYS[(i + 6) % 7])))]
	});
	else if (days || f.from || f.to) out.push(span(f.from, f.to));
	if (f.sun) out.push({
		condition: "state",
		entity_id: "sun.sun",
		state: f.sun === "day" ? "above_horizon" : "below_horizon"
	});
	if (f.who) out.push({
		condition: "numeric_state",
		entity_id: "zone.home",
		...f.who === "home" ? { above: 0 } : { below: 1 }
	});
	if (f.starts?.some((s) => trigger(s).some((x) => x.trigger === "numeric_state"))) out.push({
		condition: "template",
		value_template: "{{ trigger.platform != 'numeric_state' or (trigger.from_state is not none and is_number(trigger.from_state.state)) }}"
	});
	return [...out, ...(f.only ?? []).map(condition)];
}
function action(s) {
	const go = { continue_on_error: true };
	switch (s.type) {
		case "wait": return [{ delay: minutes(s.minutes) }];
		case "scene": return [{
			action: `${domain(s.entity)}.turn_on`,
			target: { entity_id: s.entity },
			...go
		}];
		case "temperature": return [{
			action: "climate.set_temperature",
			target: { entity_id: s.entities },
			data: { temperature: s.temperature },
			...go
		}];
		case "notify": return [{
			action: s.service ?? "persistent_notification.create",
			data: {
				...s.title ? { title: s.title } : {},
				message: s.text
			},
			...go
		}];
		default: {
			const lights = s.level ? s.entities.filter((id) => domain(id) === "light") : [];
			const rest = s.entities.filter((id) => !lights.includes(id));
			return [...lights.length ? [{
				action: "light.turn_on",
				target: { entity_id: lights },
				data: { brightness_pct: s.level },
				...go
			}] : [], ...rest.length ? [{
				action: DO[s.to].action,
				target: { entity_id: rest },
				...go
			}] : []];
		}
	}
}
/** Automation für Home Assistant. `flow` muss durch `checkFlow` gelaufen sein. */
var buildFlow = (flow) => ({
	alias: flow.name,
	description: "Von HorizonView angelegt. Änderungen bitte dort machen.",
	variables: { horizon_flow: flow },
	triggers: (flow.starts ?? []).flatMap(trigger),
	conditions: conditions(flow),
	actions: flow.steps.flatMap(action),
	mode: "restart"
});
// src/lib/shutters.ts
/**
* Zeiten für Rollos. Je Rollo eine normale Automation in Home Assistant, darum fahren sie auch ohne offenes Dashboard
* und ohne zusätzliche Integration. Die Eingaben stehen zusätzlich in `variables`, damit HorizonView sie wieder lesen kann.
*/
var WHATS = ["open", "close"];
var PREFIX$1 = "horizon_shutter_";
var COVER = /^cover\.[a-z0-9_]{1,200}$/;
var TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
var isShutterId = (id) => typeof id === "string" && /^horizon_shutter_[a-z0-9_]{1,200}$/.test(id);
/** Aus dem Rollo abgeleitet, so gibt es je Rollo höchstens eine Automation */
var shutterId = (entity) => PREFIX$1 + entity.slice(entity.indexOf(".") + 1);
/** Tore und Türen fahren nie von selbst */
var GATES = [
	"garage",
	"gate",
	"door"
];
/** So lange wartet das Schließen auf ein offenes Fenster */
var PATIENCE = { hours: 8 };
function checkMove(raw, what) {
	if (!raw || typeof raw !== "object") return void 0;
	const r = raw;
	const time = (key) => typeof r[key] === "string" && TIME.test(r[key]) ? r[key] : void 0;
	if ([
		"at",
		"from",
		"to"
	].some((key) => r[key] && !time(key)) || r.weekend && r.weekend !== "off" && !time("weekend")) return "Ungültige Uhrzeit";
	const move = { by: r.by === "sun" ? "sun" : "time" };
	if (move.by === "time") {
		if (!time("at")) return what === "open" ? "Beim Öffnen fehlt die Uhrzeit" : "Beim Schließen fehlt die Uhrzeit";
		move.at = time("at");
	} else {
		const shift = Math.round(Math.min(240, Math.max(-240, Number(r.shift) || 0)));
		if (shift) move.shift = shift;
		if (time("from")) move.from = time("from");
		if (time("to")) move.to = time("to");
	}
	if (r.weekend) move.weekend = r.weekend;
	if (move.to && [move.from, move.weekend].some((x) => x && x !== "off" && x >= move.to)) return "„Spätestens“ muss nach „Nicht vor“ liegen";
	const position = r.position === void 0 || r.position === "" ? NaN : Math.round(Number(r.position));
	if (position >= 0 && position <= 100 && position !== (what === "open" ? 100 : 0)) move.position = position;
	return move;
}
/** Prüft fremde Eingaben. Das Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
function checkPlan(raw) {
	const r = raw && typeof raw === "object" ? raw : {};
	if (typeof r.entity_id !== "string" || !COVER.test(r.entity_id)) return { error: "Das ist kein Rollo" };
	const plan = { entity_id: r.entity_id };
	for (const what of WHATS) {
		const move = checkMove(r[what], what);
		if (typeof move === "string") return { error: move };
		if (move) plan[what] = move;
	}
	if (!plan.open && !plan.close) return { error: "Wähle, wann das Rollo öffnen oder schließen soll" };
	if (plan.open?.by === "time" && plan.close?.by === "time" && plan.open.at === plan.close.at) return { error: "Öffnen und Schließen haben dieselbe Uhrzeit" };
	if (typeof r.window === "string" && /^binary_sensor\.[a-z0-9_]{1,200}$/.test(r.window)) plan.window = r.window;
	return { plan };
}
/** Werktage und Wochenende getrennt, wenn sie sich unterscheiden. Fehlt eine Gruppe, fährt das Rollo dort nicht. */
function groups(move) {
	const base = {
		at: move.at,
		from: move.from
	};
	if (!move.weekend) return [base];
	const work = {
		...base,
		days: WEEKDAYS.slice(0, 5)
	};
	return move.weekend === "off" ? [work] : [work, {
		days: WEEKDAYS.slice(5),
		...move.by === "time" ? { at: move.weekend } : { from: move.weekend }
	}];
}
/** Auslöser mit den Bedingungen, unter denen er zählt */
function moments(move, what) {
	const clock = (time) => ({
		trigger: "time",
		at: `${time}:00`
	});
	const event = what === "open" ? "sunrise" : "sunset";
	const offset = (move.shift ?? 0) * 60;
	const passed = {
		condition: "sun",
		after: event,
		after_offset: offset
	};
	return groups(move).flatMap(({ days, at, from }) => {
		const day = days ? [{
			condition: "time",
			weekday: days
		}] : [];
		if (move.by === "time") return [{
			trigger: clock(at),
			conditions: day
		}];
		const span = from || move.to ? [{
			condition: "time",
			...from ? { after: `${from}:00` } : {},
			...move.to ? { before: `${move.to}:00` } : {}
		}] : [];
		return [
			{
				trigger: {
					trigger: "sun",
					event,
					offset
				},
				conditions: [...day, ...span]
			},
			...from ? [{
				trigger: clock(from),
				conditions: [...day, passed]
			}] : [],
			...move.to ? [{
				trigger: clock(move.to),
				conditions: [...day, {
					condition: "not",
					conditions: [passed]
				}]
			}] : []
		];
	});
}
function drive(plan, what) {
	const target = { entity_id: plan.entity_id };
	const position = plan[what].position;
	const go = position === void 0 ? {
		action: `cover.${what}_cover`,
		target
	} : {
		action: "cover.set_cover_position",
		target,
		data: { position }
	};
	if (what === "open" || !plan.window) return [go];
	const wait = {
		wait_for_trigger: [{
			trigger: "state",
			entity_id: plan.window,
			to: "off"
		}],
		timeout: PATIENCE,
		continue_on_timeout: false
	};
	return [{
		if: [{
			condition: "state",
			entity_id: plan.window,
			state: "on"
		}],
		then: [wait]
	}, go];
}
/** Automation für Home Assistant. `plan` muss durch `checkPlan` gelaufen sein. */
function buildShutter(plan, name) {
	const used = WHATS.filter((what) => plan[what]).map((what) => ({
		what,
		list: moments(plan[what], what).map((m, i) => ({
			...m,
			id: `${what}_${i + 1}`
		}))
	}));
	const all = used.flatMap((u) => u.list);
	return {
		alias: `Rollo-Zeiten ${name}`,
		description: "Von HorizonView angelegt. Änderungen bitte dort machen.",
		variables: { horizon_shutter: plan },
		triggers: all.map((m) => ({
			...m.trigger,
			id: m.id
		})),
		conditions: [{
			condition: "or",
			conditions: all.map((m) => ({
				condition: "and",
				conditions: [{
					condition: "trigger",
					id: m.id
				}, ...m.conditions]
			}))
		}],
		actions: [{ choose: used.map((u) => ({
			conditions: [{
				condition: "trigger",
				id: u.list.map((m) => m.id)
			}],
			sequence: drive(plan, u.what)
		})) }],
		mode: "restart"
	};
}
// src/lib/week.ts
/**
* Wochenplan für Heizung, Licht und Schalter: an welchen Tagen von wann bis wann.
* Je Gerät eine normale Automation in Home Assistant, darum schaltet er auch ohne offenes Dashboard.
* Der gezeichnete Plan steht zusätzlich in `variables`, damit HorizonView ihn wieder lesen kann.
*/
var FULL = 1440;
var WEEK = 7 * FULL;
var ENTITY = /^(climate|light|switch|input_boolean|fan|humidifier)\.[a-z0-9_]{1,200}$/;
var PREFIX = "horizon_week_";
var REST = 17;
var canWeek = (id) => typeof id === "string" && ENTITY.test(id);
var kindOf = (id) => id.startsWith("climate.") ? "climate" : id.startsWith("light.") ? "light" : "switch";
/** Aus dem Gerät abgeleitet, so gibt es je Gerät höchstens einen Plan */
var weekId = (entity) => PREFIX + entity.replace(".", "_");
var isWeekId = (id) => typeof id === "string" && /^horizon_week_(climate|light|switch|input_boolean|fan|humidifier)_[a-z0-9_]{1,200}$/.test(id);
var pad = (n) => String(n).padStart(2, "0");
var clockText = (minute) => `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
var inOrder = (blocks) => [...blocks].sort((a, b) => a.day - b.day || a.from - b.from);
var whole = (n, min, max) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
var degrees = (n) => typeof n === "number" && n >= 4 && n <= 95 ? Math.round(n * 10) / 10 : void 0;
/** Prüft fremde Eingaben. Das Ergebnis enthält nur bekannte Felder oder eine Fehlermeldung. */
function checkWeek(raw) {
	const r = raw && typeof raw === "object" ? raw : {};
	if (!canWeek(r.entity_id)) return { error: "Für dieses Gerät gibt es keinen Wochenplan" };
	const list = Array.isArray(r.blocks) ? r.blocks : [];
	if (!list.length) return { error: "Zeichne mindestens eine Zeit ein" };
	if (list.length > 120) return { error: "Das sind zu viele Zeiten" };
	const kind = kindOf(r.entity_id);
	const blocks = [];
	for (const b of list) {
		if (!b || !whole(b.day, 0, 6) || !whole(b.from, 0, 1439) || !whole(b.to, 1, 1440) || b.to <= b.from) return { error: "Ungültige Uhrzeit" };
		const block = {
			day: b.day,
			from: b.from,
			to: b.to
		};
		if (kind === "climate") {
			block.level = degrees(b.level);
			if (block.level === void 0) return { error: "Bei einer Zeit fehlt die Temperatur" };
		} else if (kind === "light" && whole(b.level, 1, 100)) block.level = b.level;
		blocks.push(block);
	}
	const plan = {
		entity_id: r.entity_id,
		blocks: inOrder(blocks)
	};
	if (plan.blocks.some((b, i) => i && plan.blocks[i - 1].day === b.day && plan.blocks[i - 1].to > b.from)) return { error: "Zwei Zeiten überschneiden sich" };
	if (kind === "climate") {
		plan.rest = r.rest === "off" ? "off" : degrees(r.rest) ?? REST;
		if (plan.rest === "off") plan.mode = typeof r.mode === "string" && /^[a-z_]{1,20}$/.test(r.mode) && r.mode !== "off" ? r.mode : "heat";
	}
	if (!stepsOf(plan).length) return { error: "Der Plan würde nie schalten" };
	return { plan };
}
/** Was der Plan wann schaltet. Grenzen zwischen gleichen Zeiten, auch über Mitternacht, schalten nichts. */
function stepsOf(plan) {
	const list = plan.blocks.map((b) => ({
		level: b.level,
		start: b.day * FULL + b.from,
		end: (b.day * FULL + b.to) % WEEK
	}));
	const steps = [];
	const add = (at, on, level) => steps.push({
		at: at % FULL,
		day: Math.floor(at / FULL),
		on,
		...level === void 0 ? {} : { level }
	});
	for (const x of list) {
		const before = list.find((y) => y.end === x.start);
		if (!before || before.level !== x.level) add(x.start, true, x.level);
		if (!list.some((y) => y.start === x.end)) add(x.end, false);
	}
	return steps.sort((a, b) => a.day - b.day || a.at - b.at);
}
function sequence(plan, s) {
	const target = { entity_id: plan.entity_id };
	if (kindOf(plan.entity_id) === "climate") {
		const warm = (temperature) => ({
			action: "climate.set_temperature",
			target,
			data: { temperature }
		});
		const mode = (hvac_mode) => ({
			action: "climate.set_hvac_mode",
			target,
			data: { hvac_mode }
		});
		if (plan.rest !== "off") return [warm(s.on ? s.level : plan.rest)];
		return s.on ? [mode(plan.mode), warm(s.level)] : [mode("off")];
	}
	if (s.on && s.level !== void 0) return [{
		action: "light.turn_on",
		target,
		data: { brightness_pct: s.level }
	}];
	return [{
		action: `homeassistant.turn_${s.on ? "on" : "off"}`,
		target
	}];
}
/** Automation für Home Assistant. `plan` muss durch `checkWeek` gelaufen sein. */
function buildWeek(plan, name) {
	const groups = /* @__PURE__ */ new Map();
	for (const s of [...stepsOf(plan)].sort((a, b) => a.at - b.at || a.day - b.day)) {
		const key = `${s.at} ${s.on} ${s.level}`;
		const known = groups.get(key);
		if (known) known.days.push(s.day);
		else groups.set(key, {
			step: s,
			days: [s.day]
		});
	}
	const all = [...groups.values()];
	const awake = kindOf(plan.entity_id) === "climate" && plan.rest !== "off" ? [{
		condition: "not",
		conditions: [{
			condition: "state",
			entity_id: plan.entity_id,
			state: "off"
		}]
	}] : [];
	return {
		alias: `Wochenplan ${name}`,
		description: "Von HorizonView angelegt. Änderungen bitte dort machen.",
		variables: { horizon_week: plan },
		triggers: [...new Set(all.map((g) => g.step.at))].map((at) => ({
			trigger: "time",
			at: `${clockText(at)}:00`,
			id: clockText(at)
		})),
		conditions: awake,
		actions: [{ choose: all.map(({ step, days }) => ({
			conditions: [{
				condition: "trigger",
				id: clockText(step.at)
			}, ...days.length < 7 ? [{
				condition: "time",
				weekday: days.map((d) => WEEKDAYS[d])
			}] : []],
			sequence: sequence(plan, step)
		})) }],
		mode: "queued"
	};
}
// server/api.ts
var MAX_BODY = 4194304;
async function raw(req, max) {
	const parts = [];
	let size = 0;
	for await (const part of req) {
		size += part.length;
		if (size > max) throw new HttpError(413, "Zu groß");
		parts.push(part);
	}
	return Buffer.concat(parts);
}
async function body(req) {
	const data = await raw(req, MAX_BODY);
	try {
		return JSON.parse(data.toString("utf8"));
	} catch {
		throw new HttpError(400, "Kein gültiges JSON");
	}
}
var mdi;
/** Material-Icons liegen bei. Andere Sammlungen holt der Server einmal und merkt sie sich. */
async function icons(o, prefix, names) {
	if (!/^[a-z0-9-]{1,40}$/.test(prefix) || names.some((n) => !/^[a-z0-9-]{1,80}$/.test(n))) throw new HttpError(400, "Ungültiges Symbol");
	if (prefix === "mdi") {
		mdi ??= readFile(o.mdiFile, "utf8").then((raw) => JSON.parse(raw));
		const all = await mdi;
		const aliases = all.aliases ?? {};
		const found = {};
		for (const n of names) {
			const icon = all.icons[n] ?? all.icons[aliases[n]?.parent];
			if (icon) found[n] = icon;
		}
		return {
			prefix,
			icons: found,
			not_found: names.filter((n) => !found[n]),
			width: 24,
			height: 24
		};
	}
	const file = join(o.store.dir, "icons", `${prefix}.json`);
	const cache = await readFile(file, "utf8").then((raw) => JSON.parse(raw)).catch(() => ({
		prefix,
		icons: {}
	}));
	const missing = names.filter((n) => !cache.icons[n]);
	if (missing.length) {
		const res = await fetch(`https://api.iconify.design/${prefix}.json?icons=${missing.join(",")}`, { signal: AbortSignal.timeout(8e3) }).catch(() => void 0);
		if (res?.ok) {
			const got = await res.json();
			const { width, height } = got;
			for (const [n, icon] of Object.entries(got.icons ?? {})) cache.icons[n] = {
				width,
				height,
				...icon
			};
			await mkdir(join(o.store.dir, "icons"), { recursive: true });
			await writeFile(file, JSON.stringify(cache), "utf8");
		}
	}
	const found = Object.fromEntries(names.filter((n) => cache.icons[n]).map((n) => [n, cache.icons[n]]));
	return {
		prefix,
		icons: found,
		not_found: names.filter((n) => !found[n])
	};
}
/** Symbolnamen zu einem englischen Wort, kürzeste zuerst */
async function findIcons(o, word) {
	const w = word.toLowerCase().replace(/^mdi:/, "").replace(/[^a-z0-9-]/g, "");
	if (w.length < 2) return [];
	mdi ??= readFile(o.mdiFile, "utf8").then((raw) => JSON.parse(raw));
	return Object.keys((await mdi).icons).filter((n) => n.includes(w)).sort((a, b) => Number(b.startsWith(w)) - Number(a.startsWith(w)) || a.length - b.length).slice(0, 90);
}
/**
* Zeitplan als Automation anlegen, ändern oder löschen. Die Automation entsteht hier aus geprüften
* Feldern: niemand kann darüber beliebige Automationen schreiben oder fremde löschen.
*/
/** Anfrage an Home Assistant, mit verständlichen Fehlern */
async function core(o, req, path, method, data) {
	const res = await fetch(`${o.core.url}/api/${path}`, {
		method,
		headers: {
			Authorization: `Bearer ${o.core.token || req?.headers["x-hv-token"]}`,
			"Content-Type": "application/json"
		},
		body: data === void 0 ? void 0 : JSON.stringify(data),
		signal: AbortSignal.timeout(15e3)
	}).catch(() => {
		throw new HttpError(502, "Home Assistant ist nicht erreichbar");
	});
	const answer = await res.json().catch(() => ({}));
	if (!res.ok) throw new HttpError(502, `Home Assistant hat abgelehnt: ${answer.message || res.status}`);
	return answer;
}
async function timers(o, req, id) {
	if (id !== void 0 && !isTimerId(id)) throw new HttpError(400, "Unbekannter Zeitplan");
	let automation;
	if (req.method === "PUT") {
		const { timer, name } = await body(req);
		const checked = checkTimer(timer);
		if ("error" in checked) throw new HttpError(400, checked.error);
		automation = buildAutomation(checked.timer, String(name || checked.timer.entity_id).trim().slice(0, 80));
		id ??= `${TIMER_ID_PREFIX}${Date.now()}`;
	} else if (req.method !== "DELETE" || !id) throw new HttpError(405, "Nicht erlaubt");
	await core(o, req, `config/automation/config/${id}`, automation ? "POST" : "DELETE", automation);
	return { id };
}
/** Zeiten eines Rollos, genauso abgesichert. Tore und Türen lehnt der Server ab. */
async function shutters(o, req, id) {
	if (req.method === "DELETE" && isShutterId(id)) return await core(o, req, `config/automation/config/${id}`, "DELETE"), { id };
	if (req.method !== "PUT" || id !== void 0) throw new HttpError(405, "Nicht erlaubt");
	const { plan, name } = await body(req);
	const checked = checkPlan(plan);
	if ("error" in checked) throw new HttpError(400, checked.error);
	const entity = checked.plan.entity_id;
	const state = await core(o, req, `states/${entity}`, "GET");
	if (GATES.includes(String(state.attributes?.device_class))) throw new HttpError(400, "Tore und Türen öffnet HorizonView nicht von selbst");
	const own = shutterId(entity);
	await core(o, req, `config/automation/config/${own}`, "POST", buildShutter(checked.plan, String(name || entity).trim().slice(0, 80)));
	return { id: own };
}
/** Wochenplan eines Geräts, genauso abgesichert */
async function weeks(o, req, id) {
	if (req.method === "DELETE" && isWeekId(id)) return await core(o, req, `config/automation/config/${id}`, "DELETE"), { id };
	if (req.method !== "PUT" || id !== void 0) throw new HttpError(405, "Nicht erlaubt");
	const { plan, name } = await body(req);
	const checked = checkWeek(plan);
	if ("error" in checked) throw new HttpError(400, checked.error);
	const entity = checked.plan.entity_id;
	const own = weekId(entity);
	await core(o, req, `config/automation/config/${own}`, "POST", buildWeek(checked.plan, String(name || entity).trim().slice(0, 80)));
	return { id: own };
}
/** Szenen und Abläufe. Der Server baut beides selbst, gespeichert wird nur Geprüftes unter eigenen Kennungen. */
async function routines(o, req, what, id) {
	const scenes = what === "scenes";
	if (id !== void 0 && !(scenes ? isSceneId(id) : isFlowId(id))) throw new HttpError(400, "Das ist nicht hier entstanden");
	const path = `config/${scenes ? "scene" : "automation"}/config/`;
	if (req.method === "GET" && id && scenes) return core(o, req, path + id, "GET");
	if (req.method === "DELETE" && id) return await core(o, req, path + id, "DELETE"), { id };
	if (req.method !== "PUT") throw new HttpError(405, "Nicht erlaubt");
	const sent = await body(req);
	const checked = scenes ? checkScene(sent.scene) : checkFlow(sent.flow);
	if ("error" in checked) throw new HttpError(400, checked.error);
	const made = "scene" in checked ? checked.scene : checked.flow;
	const covers = [...new Set(opens(made))];
	if ((await Promise.all(covers.map((cover) => core(o, req, `states/${cover}`, "GET").catch(() => void 0)))).some((e) => [
		"garage",
		"gate",
		"door"
	].includes(String(e?.attributes?.device_class)))) throw new HttpError(400, "Tore und Türen öffnet HorizonView nicht von selbst");
	id ??= `${scenes ? SCENE_ID : FLOW_ID}${Date.now()}`;
	await core(o, req, path + id, "POST", "scene" in checked ? buildScene(checked.scene) : buildFlow(checked.flow));
	return { id };
}
/** Kurze Kennung eines Textes, damit der Browser geänderten Code neu lädt */
var mark = (text) => text ? createHash("sha256").update(text).digest("hex").slice(0, 12) : void 0;
var importable = (name) => /^[\w. -]+\.ya?ml$/i.test(name) && !name.startsWith(".") && !name.startsWith("configuration");
/** Beantwortet alles unter `hv/`. `false`: nicht zuständig. */
async function api(o, req, res) {
	const url = new URL(req.url ?? "/", "http://x");
	const path = url.pathname.split("/").filter(Boolean);
	if (path[0] !== "hv") return proxy(o.hassInternal, req, res);
	const [, what, id, sub, time] = path;
	const method = req.method ?? "GET";
	const send = (status, value, cache = "no-store") => {
		const text = JSON.stringify(value);
		res.writeHead(status, {
			"Content-Type": "application/json; charset=utf-8",
			"Content-Length": Buffer.byteLength(text),
			"Cache-Control": cache
		});
		res.end(text);
	};
	try {
		const needAdmin = async () => {
			if (req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			if (!await o.admin.allowed(req)) throw new HttpError(403, "Nur ein Home-Assistant-Admin darf das ändern");
		};
		const needLogin = async () => {
			if (!await o.admin.known(req)) throw new HttpError(401, "Bitte bei Home Assistant anmelden");
		};
		if (what === "screens" && method === "PUT" && id) {
			if (req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			await o.store.saveScreen(id, await body(req));
			return send(200, {}), true;
		}
		if (what === "kiosk") {
			const desk = kioskDesk(o.store, o.kioskDir ?? "");
			const answer = (a) => {
				res.writeHead(a.status, {
					"Content-Type": "application/json; charset=utf-8",
					"Content-Length": Buffer.byteLength(a.body),
					"Cache-Control": "no-store",
					...a.headers
				});
				res.end(a.body);
				return true;
			};
			if (method === "GET" && id === "app.tgz") return answer(await desk.file());
			if (method === "GET" && id === "setup") return answer(desk.setup(req.headers.host, String(req.headers["x-forwarded-proto"] ?? "").split(",")[0] === "https"));
			if (method === "POST") {
				if (!req.headers["x-kiosk"]) throw new HttpError(403, "Nicht erlaubt");
				const text = (await raw(req, 16384)).toString("utf8");
				if (id === "link") return answer(await desk.link(req, text, new Promise((gone) => res.once("close", gone))));
				if (id === "app") return answer(await desk.update(req, text));
				if (id === "pair") try {
					return answer(desk.pair(JSON.parse(text)));
				} catch (error) {
					throw error instanceof HttpError ? error : new HttpError(400, "Kein gültiges JSON");
				}
				throw new HttpError(404, "Nicht gefunden");
			}
			await needAdmin();
			if (method === "GET" && !id) return send(200, await desk.list(await ownPort())), true;
			if (method === "DELETE" && id) return await desk.remove(id), send(200, {}), true;
			if (method === "PUT" && id === "accept") return await desk.accept(await body(req)), send(200, {}), true;
			if (method === "PUT" && id) {
				const sent = await body(req);
				await (sent.command ? desk.command(id, sent.command, sent.value) : desk.rename(id, sent.name));
				return send(200, {}), true;
			}
			throw new HttpError(404, "Nicht gefunden");
		}
		if (what === "done") {
			if (method === "PUT" && req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			return send(200, method === "PUT" ? await o.store.saveDone(await body(req)) : await o.store.done()), true;
		}
		if (what === "announce") {
			if (method === "PUT" && req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			if (!(await o.store.settings()).announce?.on) throw new HttpError(403, "Durchsagen sind ausgeschaltet.");
			const desk = announcer(o.store);
			if (method === "PUT") return desk.say(await body(req)), send(200, {}), true;
			const after = url.searchParams.get("after");
			const news = await desk.after(after === null ? void 0 : Number(after), new Promise((gone) => res.once("close", gone)));
			if (!res.destroyed) send(200, news);
			return true;
		}
		if (what === "shared") {
			if (method === "PUT" && req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			return send(200, method === "PUT" ? await o.shared.change(await body(req)) : await o.shared.get()), true;
		}
		if (what === "family") {
			if (method === "PUT" && req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			const rev = Number(url.searchParams.get("rev") ?? NaN);
			return send(200, method === "PUT" ? await familyBook(o.store).change(await body(req)) : await familyBook(o.store).get(rev)), true;
		}
		if (what === "charge" && (method === "GET" || method === "PUT" && id)) {
			if (method === "PUT" && req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			return send(200, method === "PUT" ? await o.charger.hold(id, (await body(req)).hold) : await o.charger.get()), true;
		}
		if (what === "outside" && method === "GET") {
			await needLogin();
			if ((await o.store.settings()).outside === false) return send(200, { off: true }), true;
			return send(200, await o.outside.get(() => core(o, req, "config", "GET"))), true;
		}
		if (what === "pin" && id === "check" && method === "PUT") {
			if (req.headers["x-hv"] !== "1") throw new HttpError(403, "Nicht erlaubt");
			await needLogin();
			const { pin } = await body(req);
			await pinBook(o.store).check((await o.admin.who(req))?.id ?? "", String(pin ?? ""));
			return send(200, {}), true;
		}
		if (method !== "GET") await needAdmin();
		if (what === "pin" && method === "PUT" && !id) {
			await pinBook(o.store).set(String((await body(req)).pin ?? ""));
			return send(200, { pin: await pinBook(o.store).has() }), true;
		}
		if (what === "screens") {
			await needAdmin();
			return send(200, await o.store.screens()), true;
		}
		if (what === "language" && id) {
			const book = languageBook(o.store, o.languagesDir);
			if (method === "PUT") return await book.change(id, await body(req)), send(200, {}), true;
			if (method === "DELETE") return await book.remove(id), send(200, {}), true;
			return send(200, await book.get(id)), true;
		}
		if (what === "health") return send(200, { ok: true }), true;
		if (what === "boot") {
			if (!await o.admin.known(req)) {
				const { language, hassUrl } = await o.store.settings();
				return send(200, {
					version: o.version,
					hassUrl: o.hassUrl,
					hassPort: o.hassPort,
					settings: {
						language,
						hassUrl
					},
					dashboards: [],
					imports: [],
					code: {},
					keys: {},
					languages: await languageBook(o.store, o.languagesDir).list(),
					locked: true
				}), true;
			}
			const imports = await readdir(o.shareDir).catch(() => []);
			const who = await o.admin.who(req);
			const { users, ...settings } = await o.store.settings();
			const all = await o.store.dashboards();
			const mine = who && Object.hasOwn(users ?? {}, who.id) ? users[who.id] : void 0;
			const fixed = who && !who.admin && !mine?.free ? all.filter((d) => d.id === mine?.dashboard) : [];
			return send(200, {
				version: o.version,
				hassUrl: o.hassUrl,
				hassPort: o.hassPort,
				settings: who?.admin ? {
					...settings,
					users
				} : settings,
				dashboards: fixed.length ? fixed : all,
				mine: mine?.dashboard,
				imports: imports.filter(importable).sort(),
				code: {
					js: mark(await o.store.code("custom.js")),
					css: mark(await o.store.code("custom.css"))
				},
				keys: await keySources(o.store, o.shareDir, o.privateDir),
				pin: await pinBook(o.store).has(),
				languages: await languageBook(o.store, o.languagesDir).list()
			}), true;
		}
		if (what === "me") return send(200, { admin: await o.admin.allowed(req) }), true;
		if (what === "icons" && id) {
			const names = (url.searchParams.get("icons") ?? "").split(",").filter(Boolean).slice(0, 200);
			return send(200, await icons(o, id.replace(/\.json$/, ""), names), "public, max-age=604800"), true;
		}
		if (what === "find-icon" && id) return send(200, await findIcons(o, decodeURIComponent(id)), "public, max-age=604800"), true;
		if (what === "ha-app") {
			const app = await haApp(o.hassInternal);
			if (!app) throw new HttpError(502, "Home Assistant ist nicht erreichbar");
			return send(200, { app }), true;
		}
		if (what === "code" && id) {
			if (method === "PUT") {
				const { text } = await body(req);
				await o.store.saveCode(id, String(text ?? ""));
				return send(200, {}), true;
			}
			const text = await o.store.code(id);
			if (!text || url.searchParams.get("v") !== mark(text)) await needLogin();
			res.writeHead(200, {
				"Content-Type": id.endsWith(".js") ? "text/javascript; charset=utf-8" : "text/css; charset=utf-8",
				"Content-Length": Buffer.byteLength(text),
				"Cache-Control": "no-cache",
				"X-Content-Type-Options": "nosniff"
			});
			res.end(text);
			return true;
		}
		if (what === "artwork" || what === "maptiler") await needLogin();
		if (what === "artwork") return send(200, await artwork(o.store, await keys(o.store, o.shareDir, o.privateDir), url.searchParams.get("title") ?? "", url.searchParams.get("year") ?? "", url.searchParams.get("kind") ?? "")), true;
		if (what === "maptiler") return await mapTiler((await keys(o.store, o.shareDir, o.privateDir)).maptiler, url, res), true;
		if (what === "secrets" && method === "PUT") {
			const sent = await body(req);
			const change = {};
			for (const name of KEY_NAMES) if (name in sent) change[name] = String(sent[name] ?? "").trim();
			if (Object.values(change).some((key) => key && !/^[\w.-]{16,400}$/.test(key))) throw new HttpError(400, "Das sieht nicht nach einem Schlüssel aus");
			await o.store.saveSecrets(change);
			await forgetArtwork(o.store);
			return send(200, await keySources(o.store, o.shareDir, o.privateDir)), true;
		}
		if (what === "media" || what === "images") {
			const f = what === "media" ? folders(o) : cardImages(o);
			if (!id) {
				await needLogin();
				return send(200, await listMedia(f)), true;
			}
			const name = decodeURIComponent(id);
			if (method === "PUT") {
				const saved = await saveMedia(f, name, await raw(req, 8e6), what === "images");
				if (!saved) throw new HttpError(400, "Das ist kein Bild");
				return send(200, saved), true;
			}
			if (method === "DELETE") return await removeMedia(f, name), send(200, {}), true;
			const image = await readMedia(f, name);
			if (!image) throw new HttpError(404, "Bild nicht gefunden");
			res.writeHead(200, {
				"Content-Type": image.type,
				"Content-Length": image.data.length,
				"Cache-Control": "public, max-age=3600",
				"X-Content-Type-Options": "nosniff"
			});
			res.end(image.data);
			return true;
		}
		if (what === "settings" && method === "PUT") return send(200, await o.store.saveSettings(await body(req))), true;
		if (what === "scenes" || what === "flows") {
			if (method === "GET") await needAdmin();
			return send(200, await routines(o, req, what, id)), true;
		}
		if (what === "timers" && method !== "GET") return send(200, await timers(o, req, id)), true;
		if (what === "shutters" && method !== "GET") return send(200, await shutters(o, req, id)), true;
		if (what === "weeks" && method !== "GET") return send(200, await weeks(o, req, id)), true;
		if (what === "charge" && method === "PUT") {
			const { plan, on } = await body(req);
			return send(200, await o.charger.save(plan, on !== false)), true;
		}
		if (what === "charge" && method === "DELETE" && id) return send(200, await o.charger.remove(id)), true;
		if (what === "import" && id) {
			await needAdmin();
			const name = decodeURIComponent(id);
			if (!importable(name)) throw new HttpError(400, "Ungültiger Dateiname");
			return send(200, { text: await readFile(join(o.shareDir, name), "utf8").catch(() => {
				throw new HttpError(404, "Datei nicht gefunden");
			}) }), true;
		}
		if (what === "dashboard" && id) {
			if (sub === "versions") {
				await needLogin();
				await needAdmin();
			}
			if (sub === "versions") return send(200, time ? await o.store.version(id, time) : await o.store.versions(id)), true;
			if (sub === "rev") {
				await needLogin();
				return send(200, { rev: (await o.store.dashboards()).find((d) => d.id === id)?.rev ?? 0 }), true;
			}
			if (method === "PUT") return send(200, await o.store.saveDashboard(id, await body(req))), true;
			if (method === "DELETE") return await o.store.deleteDashboard(id), send(200, {}), true;
		}
		throw new HttpError(404, "Nicht gefunden");
	} catch (error) {
		const status = error instanceof HttpError ? error.status : error instanceof URIError ? 400 : 500;
		if (status === 500) console.error("HorizonView:", error);
		send(status, { error: status === 500 ? "Interner Fehler" : error.message });
		return true;
	}
}
// server/charge.ts
var EVERY = 3e4;
var MINUTE$1 = 6e4;
/** Günstig laden. Läuft hier und nicht im Browser, damit auch nachts ohne offenes Dashboard geladen wird. */
var Charger = class {
	store;
	ask;
	list = [];
	seen = /* @__PURE__ */ new Map();
	loading;
	queue = Promise.resolve();
	prices = /* @__PURE__ */ new Map();
	written = 0;
	zone = Boolean(process.env.TZ);
	/** `ask` fehlt, wenn der Server keine eigene Anmeldung bei Home Assistant hat */
	constructor(store, ask) {
		this.store = store;
		this.ask = ask;
	}
	/** Nacheinander, damit ein Klick keinen laufenden Schritt überholt */
	alone(job) {
		const run = this.queue.then(job, job);
		this.queue = run.catch(() => {});
		return run;
	}
	load() {
		this.loading ??= this.store.charges().then((list) => void (this.list = list));
		return this.loading;
	}
	async start() {
		if (!this.ask) return;
		await this.load();
		const go = () => void this.tick().catch((error) => console.error("HorizonView: Ladeplan:", error.message));
		go();
		setInterval(go, EVERY).unref();
	}
	/** Uhrzeiten gelten dort, wo das Haus steht */
	async clock() {
		if (this.zone) return;
		const { time_zone } = await this.ask("config", "GET");
		if (time_zone) process.env.TZ = time_zone;
		this.zone = true;
	}
	async tibber(home, now) {
		const key = home ?? "";
		const old = this.prices.get(key);
		const full = old?.slots.some((s) => s.end > dayStart(now, 1) + MINUTE$1);
		if (old && now - old.at < (full ? 60 : 10) * MINUTE$1) return old.slots;
		try {
			const slots = tibberSlots((await this.ask("services/tibber/get_prices?return_response", "POST", {
				start: new Date(dayStart(now)).toISOString(),
				end: new Date(dayStart(now, 2)).toISOString()
			})).service_response, home);
			this.prices.set(key, {
				at: now,
				slots: slots.length ? slots : old?.slots ?? []
			});
		} catch (error) {
			console.error("HorizonView: Keine Preise von Tibber:", error.message);
			this.prices.set(key, {
				at: now,
				slots: old?.slots ?? []
			});
		}
		return this.prices.get(key).slots;
	}
	async send(plan, what) {
		const [service, data] = commandOf(plan.control, what);
		await this.ask(`services/${service.replace(".", "/")}`, "POST", data);
	}
	async one(s, now) {
		const { plan } = s;
		const states = /* @__PURE__ */ new Map();
		await Promise.all(needs(plan).map(async (id) => states.set(id, await this.ask(`states/${id}`, "GET").catch(() => void 0))));
		const look = lookOf(plan, (id) => states.get(id ?? ""), now, plan.kind !== "time" && plan.source === "tibber" ? await this.tibber(plan.home, now) : []);
		const out = step(s, look, now);
		let error;
		if (out.send) try {
			await this.send(plan, out.send);
			console.log(`HorizonView: Ladeplan ${plan.id}: Laden ${out.send === "start" ? "gestartet" : "beendet"}`);
		} catch (x) {
			error = x.message;
			Object.assign(out.saved, {
				tries: s.tries,
				did: s.did
			});
			console.error(`HorizonView: Ladeplan ${plan.id}:`, error);
		}
		else if (out.saved.sent !== void 0 && out.saved.sent === s.sent) error = this.seen.get(plan.id)?.error;
		this.seen.set(plan.id, statusOf(out, look, error));
		return out.saved;
	}
	async step(force = false) {
		const now = Date.now();
		if (!this.list.some((s) => s.on)) return;
		await this.clock();
		const before = this.list;
		this.list = await Promise.all(before.map((s) => s.on ? this.one(s, now) : s));
		const plain = (list) => JSON.stringify(list.map(({ last, got, ...rest }) => rest));
		if (force || now - this.written >= 5 * MINUTE$1 || plain(before) !== plain(this.list)) await this.write(now);
	}
	async write(now) {
		this.written = now;
		await this.store.saveCharges(this.list);
	}
	tick = () => this.alone(async () => (await this.load(), this.step()));
	async get() {
		if (!this.ask) return {
			plans: [],
			off: true
		};
		await this.load();
		return { plans: this.list.map((s) => s.on && this.seen.get(s.plan.id) || {
			plan: s.plan,
			on: s.on,
			phase: "ready",
			why: "none",
			parts: [],
			got: 0
		}) };
	}
	change(id, fn) {
		if (!this.ask) throw new HttpError(400, "Der Ladeplan läuft nur als Add-on in Home Assistant");
		return this.alone(async () => {
			await this.load();
			const old = this.list.find((s) => s.plan.id === id);
			const next = fn(old);
			if (old?.on && old.did === "stop" && !next?.on && (old.plan.control.kind !== "press" || !["free", "gone"].includes(this.seen.get(id)?.why ?? ""))) {
				await this.send(old.plan, "start").catch((error) => console.error(`HorizonView: Ladeplan ${id}:`, error.message));
				if (next) next.did = void 0;
			}
			this.seen.delete(id);
			this.list = next ? old ? this.list.map((s) => s === old ? next : s) : [...this.list, next] : this.list.filter((s) => s !== old);
			await this.write(Date.now());
			await this.step(true).catch((error) => console.error("HorizonView: Ladeplan:", error.message));
			return this.get();
		});
	}
	save(sent, on) {
		const checked = checkCharge(sent);
		if ("error" in checked) throw new HttpError(400, checked.error);
		if (this.list.length >= 10 && !this.list.some((s) => s.plan.id === checked.plan.id)) throw new HttpError(400, "Zu viele Geräte");
		return this.change(checked.plan.id, (old) => fresh(checked.plan, on, old));
	}
	hold(id, sent) {
		const what = sent === "charge" || sent === "stop" ? sent : void 0;
		return this.change(id, (old) => {
			if (!old?.on) throw new HttpError(404, "Hier läuft kein Ladeplan");
			return held(old, what, Date.now());
		});
	}
	remove(id) {
		if (!isChargeId(id)) throw new HttpError(400, "Unbekannter Ladeplan");
		return this.change(id, () => void 0);
	}
};
// src/lib/outside/outside.ts
var POLLEN = [
	["alder", "Erle"],
	["birch", "Birke"],
	["grass", "Gräser"],
	["mugwort", "Beifuß"],
	["ragweed", "Ambrosia"]
];
/** Auf fünf Hundertstel Grad gerundet, das sind je nach Richtung bis zu drei Kilometer daneben. Genauer geht der Standort nie hinaus. */
var rough = (degrees) => (Math.round(degrees * 20) / 20).toFixed(2);
/** Grobes Rechteck um Deutschland, falls Home Assistant kein Land kennt */
var isGermany = (lat, lon, country) => country ? country === "DE" : lat > 47.2 && lat < 55.1 && lon > 5.8 && lon < 15.1;
var num = (value) => typeof value === "number" && Number.isFinite(value) ? value : void 0;
var clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== void 0));
function readAir(data) {
	const now = data.current ?? {};
	const air = clean({
		aqi: num(now.european_aqi),
		pm25: num(now.pm2_5),
		pm10: num(now.pm10),
		ozone: num(now.ozone),
		no2: num(now.nitrogen_dioxide)
	});
	const times = data.hourly?.time ?? [];
	const days = [...new Set(times.map((time) => time.slice(0, 10)))];
	const pollen = {};
	for (const [key] of POLLEN) {
		const list = data.hourly?.[`${key}_pollen`] ?? [];
		const means = [];
		for (const day of days) {
			const known = list.filter((n, i) => times[i].startsWith(day) && num(n) !== void 0);
			if (!known.length) break;
			means.push(Math.round(known.reduce((a, b) => a + b, 0) / known.length * 10) / 10);
		}
		if (means.length) pollen[key] = means;
	}
	return {
		...Object.keys(air).length && { air },
		...Object.keys(pollen).length && { pollen }
	};
}
function readUv(data) {
	const list = (data.daily?.uv_index_max ?? []).map(num);
	const end = list.indexOf(void 0);
	const known = end < 0 ? list : list.slice(0, end);
	return known.length ? known : void 0;
}
var LEVEL = {
	Minor: 1,
	Moderate: 2,
	Severe: 3,
	Extreme: 4
};
/** Der Wetterdienst schreibt in Großbuchstaben: „SCHWERE STURMBÖEN“ → „Schwere Sturmböen“ */
var calm = (text) => text.replace(/\p{L}{2,}/gu, (w) => w === w.toUpperCase() && w !== "UV" ? [
	"UND",
	"MIT",
	"IN",
	"AB",
	"BIS",
	"VOR"
].includes(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase() : w);
var tidy$1 = (text, max) => String(text ?? "").replace(/[ \t]*\r?\n[ \t]*/g, "\n").trim().slice(0, max);
function readWarnings(data) {
	if (!Array.isArray(data.features)) throw new Error("Unerwartete Antwort");
	const seen = /* @__PURE__ */ new Map();
	for (const { properties: p } of data.features) {
		if (!p?.EVENT || p.MSGTYPE === "Cancel" || p.RESPONSETYPE === "AllClear") continue;
		const at = (value) => Date.parse(String(value)) || void 0;
		const w = clean({
			event: calm(tidy$1(p.EVENT, 80)),
			level: LEVEL[p.SEVERITY] ?? 1,
			text: tidy$1(p.DESCRIPTION, 900),
			advice: tidy$1(p.INSTRUCTION, 900),
			from: at(p.ONSET),
			to: at(p.EXPIRES)
		});
		const key = `${w.event}|${w.from}|${w.to}`;
		if ((seen.get(key)?.level ?? 0) < w.level) seen.set(key, w);
	}
	return [...seen.values()].slice(0, 12);
}
// server/outside.ts
var MINUTE = 6e4;
/** Eine Quelle: gleichzeitige Anfragen teilen sich den Abruf, bei einer Störung gilt der letzte Stand noch eine Weile */
var Source = class {
	value;
	at = 0;
	failed = 0;
	running;
	job;
	fresh;
	keep;
	constructor(job, fresh, keep) {
		this.job = job;
		this.fresh = fresh;
		this.keep = keep;
	}
	get(lat, lon) {
		const now = Date.now();
		const old = now - this.at < this.keep ? this.value : void 0;
		if (old !== void 0 && now - this.at < this.fresh || now - this.failed < 2 * MINUTE) return Promise.resolve(old);
		this.running ??= this.job(lat, lon).then((value) => (this.at = Date.now(), this.value = value)).catch((error) => {
			this.failed = Date.now();
			console.error("HorizonView: Wetterdienst antwortet nicht:", error.message);
			return Date.now() - this.at < this.keep ? this.value : void 0;
		}).finally(() => this.running = void 0);
		return this.running;
	}
};
/** Holt eine JSON-Antwort. Fehler nennen nur den Dienst, nie den Standort. */
async function load(address, query, wait) {
	const url = new URL(address);
	url.search = new URLSearchParams(query).toString();
	const res = await fetch(url, { signal: AbortSignal.timeout(wait) }).catch(() => void 0);
	if (!res?.ok) throw new Error(`${url.hostname} ${res?.status ?? "nicht erreichbar"}`);
	return res.json().catch(() => {
		throw new Error(`${url.hostname}: keine lesbare Antwort`);
	});
}
/** Pollen, Luft, UV und Warnungen für zu Hause. Gefragt wird nur, wenn eine Karte oder ein Hinweis es braucht. */
var OutsideWeather = class {
	where = "";
	place;
	sources = this.fresh();
	fresh() {
		return {
			air: new Source(async (latitude, longitude) => readAir(await load("https://air-quality-api.open-meteo.com/v1/air-quality", {
				latitude,
				longitude,
				current: "european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone",
				hourly: "alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen",
				forecast_days: "3",
				timezone: "auto"
			}, 1e4)), 60 * MINUTE, 360 * MINUTE),
			uv: new Source(async (latitude, longitude) => readUv(await load("https://api.open-meteo.com/v1/forecast", {
				latitude,
				longitude,
				daily: "uv_index_max",
				forecast_days: "3",
				timezone: "auto"
			}, 1e4)) ?? [], 180 * MINUTE, 720 * MINUTE),
			warnings: new Source(async (lat, lon) => readWarnings(await load("https://maps.dwd.de/geoserver/dwd/ows", {
				service: "WFS",
				version: "2.0.0",
				request: "GetFeature",
				typeName: "dwd:Warnungen_Gemeinden",
				outputFormat: "application/json",
				count: "60",
				propertyName: "EVENT,SEVERITY,DESCRIPTION,INSTRUCTION,ONSET,EXPIRES,MSGTYPE,RESPONSETYPE",
				CQL_FILTER: `INTERSECTS(THE_GEOM,POINT(${lat} ${lon}))`
			}, 25e3)), 10 * MINUTE, 60 * MINUTE)
		};
	}
	/** `home`: Standort aus Home Assistant */
	async get(home) {
		if (!this.place || Date.now() - this.place.at > 60 * MINUTE) {
			const { latitude, longitude, country } = await home();
			if (typeof latitude !== "number" || typeof longitude !== "number") throw new HttpError(502, "Home Assistant kennt keinen Standort");
			this.place = {
				lat: rough(latitude),
				lon: rough(longitude),
				germany: isGermany(latitude, longitude, country),
				at: Date.now()
			};
		}
		const { lat, lon, germany } = this.place;
		if (this.where !== `${lat} ${lon}`) [this.where, this.sources] = [`${lat} ${lon}`, this.fresh()];
		const [air, uv, warnings] = await Promise.all([
			this.sources.air.get(lat, lon),
			this.sources.uv.get(lat, lon),
			germany ? this.sources.warnings.get(lat, lon) : void 0
		]);
		return {
			...air,
			...uv?.length && { uv },
			...warnings && { warnings },
			germany
		};
	}
};
// src/lib/shared/shared.ts
var MAX_MS = 864e5;
var HEX = /^#[0-9a-f]{6}$/i;
var ICON = /^[a-z0-9-]{1,40}:[a-z0-9-]{1,80}$/;
var RECEIVER = /^notify\.[a-z0-9_]{1,120}$/;
var line = (v, max) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
var color = (v) => typeof v === "string" && HEX.test(v) ? v : void 0;
var span = (v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 864e5 ? Math.round(v) : void 0;
/** Abgelaufenes und Verschwundenes weglassen */
var tidy = (s, now) => ({
	timers: s.timers.filter((x) => x.end === void 0 || now - x.end < 9e5),
	notes: s.notes.filter((n) => !n.until || n.until > now)
});
var leftOf = (x, now) => Math.max(0, x.end === void 0 ? x.left ?? 0 : x.end - now);
var isDone = (x, now) => x.end !== void 0 && x.end <= now;
/** Neuer Stand nach einer Änderung, oder warum sie nicht geht */
function apply(state, sent, now, id) {
	const c = sent ?? {};
	const s = tidy(state, now);
	const timer = (fn) => ({
		...s,
		timers: s.timers.flatMap((x) => x.id === c.id ? fn(x) ?? [] : x)
	});
	switch (c.do) {
		case "start": {
			const total = span(c.ms);
			if (!total || total < 1e3) return { error: "Ungültige Dauer" };
			if (s.timers.length >= 12) return { error: "Es laufen schon sehr viele Timer" };
			const notify = typeof c.notify === "string" && RECEIVER.test(c.notify) ? c.notify : void 0;
			return {
				...s,
				timers: [...s.timers, {
					id,
					name: line(c.name, 60),
					icon: typeof c.icon === "string" && ICON.test(c.icon) ? c.icon : void 0,
					color: color(c.color),
					total,
					end: now + total,
					notify,
					message: notify ? line(c.message, 160) : void 0
				}]
			};
		}
		case "pause": return timer((x) => x.end === void 0 || x.end <= now ? x : {
			...x,
			left: x.end - now,
			end: void 0
		});
		case "resume": return timer((x) => x.end === void 0 ? {
			...x,
			end: now + (x.left ?? x.total),
			left: void 0
		} : x);
		case "again": return timer((x) => ({
			...x,
			end: now + x.total,
			left: void 0,
			sent: void 0
		}));
		case "stop": return timer(() => void 0);
		case "more": {
			const by = span(c.ms);
			if (!by) return { error: "Ungültige Dauer" };
			return timer((x) => {
				const left = Math.min(MAX_MS, Math.max(1e3, leftOf(x, now) + by));
				const next = {
					...x,
					total: Math.max(x.total, left),
					sent: void 0
				};
				return x.end === void 0 ? {
					...next,
					left
				} : {
					...next,
					end: now + left
				};
			});
		}
		case "note": {
			const text = typeof c.text === "string" ? c.text.replace(/\r/g, "").trim().slice(0, 600) : "";
			if (!text) return { error: "Der Zettel ist leer" };
			const old = s.notes.find((n) => n.id === c.id);
			if (c.id !== void 0 && !old) return { error: "Den Zettel gibt es nicht mehr" };
			if (!old && s.notes.length >= 100) return { error: "Die Pinnwand ist voll" };
			const days = typeof c.days === "number" && c.days >= 0 && c.days <= 366 ? c.days : void 0;
			const note = {
				id: old?.id ?? id,
				board: old ? old.board : line(c.board, 40),
				text,
				color: color(c.color),
				by: old ? old.by : line(c.by, 40) || void 0,
				at: old?.at ?? now,
				pin: c.pin === true || void 0,
				until: days === void 0 ? old?.until : days ? now + days * 864e5 : void 0
			};
			return {
				...s,
				notes: old ? s.notes.map((n) => n === old ? note : n) : [note, ...s.notes]
			};
		}
		case "unnote": return {
			...s,
			notes: s.notes.filter((n) => n.id !== c.id)
		};
	}
	return { error: "Ungültige Angabe" };
}
// server/shared.ts
/** Gemeinsame Timer und Zettel. Der Stand liegt im Speicher, geschrieben wird nur bei Änderungen. */
var SharedState = class {
	store;
	tell;
	state;
	loading;
	alarm;
	/** `tell` fehlt, wenn der Server keine eigene Anmeldung bei Home Assistant hat */
	constructor(store, tell) {
		this.store = store;
		this.tell = tell;
	}
	load() {
		this.loading ??= this.store.shared().then((s) => this.state = s);
		return this.loading;
	}
	/** Beim Start: laufende Timer sollen auch nach einem Neustart Bescheid geben */
	async start() {
		await this.load();
		this.plan();
	}
	async get() {
		const now = Date.now();
		return {
			...tidy(this.state ?? await this.load(), now),
			now
		};
	}
	async change(sent) {
		await this.load();
		const now = Date.now();
		const next = apply(this.state, sent, now, `${now.toString(36)}${Math.random().toString(36).slice(2, 7)}`);
		if ("error" in next) throw new HttpError(400, next.error);
		this.state = next;
		this.plan();
		await this.store.saveShared(next);
		return {
			...next,
			now
		};
	}
	plan() {
		clearTimeout(this.alarm);
		if (!this.tell) return;
		const ends = this.state.timers.filter((x) => x.notify && !x.sent && x.end !== void 0).map((x) => x.end);
		if (ends.length) this.alarm = setTimeout(() => void this.ring(), Math.max(50, Math.min(...ends) - Date.now()));
	}
	async ring() {
		const now = Date.now();
		const due = this.state.timers.filter((x) => x.notify && !x.sent && isDone(x, now));
		const late = (end) => now - end > 3e5;
		this.state = {
			...this.state,
			timers: this.state.timers.map((x) => due.includes(x) ? {
				...x,
				sent: true
			} : x)
		};
		this.plan();
		await this.store.saveShared(this.state).catch((error) => console.error("HorizonView: Timer nicht gespeichert", error));
		for (const x of due) if (!late(x.end) && RECEIVER.test(x.notify)) await this.tell(x.notify, x.message || x.name || "Timer").catch((error) => console.error("HorizonView: Nachricht zum Timer ging nicht raus:", error.message));
	}
};
// server/index.ts
var root = import.meta.dirname;
var web = join(root, "web");
var env = process.env;
var port = Number(env.PORT || 8099);
var version = JSON.parse(readFileSync(join(root, "version.json"), "utf8")).version;
var store = new Store(env.DATA_DIR || join(process.cwd(), "data"));
var supervisor = {
	url: "http://supervisor/core",
	token: env.SUPERVISOR_TOKEN
};
var options = {
	store,
	shared: new SharedState(store, env.SUPERVISOR_TOKEN ? (service, message) => core({ core: supervisor }, void 0, `services/${service.replace(".", "/")}`, "POST", {
		title: "HorizonView",
		message
	}) : void 0),
	outside: new OutsideWeather(),
	charger: new Charger(store, env.SUPERVISOR_TOKEN ? (path, method, data) => core({ core: supervisor }, void 0, path, method, data) : void 0),
	admin: new AdminCheck({
		hassUrl: env.HASS_INTERNAL || env.HASS_URL,
		supervisorToken: env.SUPERVISOR_TOKEN
	}),
	version,
	hassUrl: env.HASS_URL || void 0,
	hassPort: env.HASS_PORT || void 0,
	core: env.SUPERVISOR_TOKEN ? supervisor : { url: (env.HASS_INTERNAL || env.HASS_URL || "").replace(/\/$/, "") },
	hassInternal: env.HASS_INTERNAL || env.HASS_URL || "",
	shareDir: env.SHARE_DIR || "/share/horizon",
	mediaDir: join(root, "media"),
	privateDir: root,
	kioskDir: root,
	languagesDir: join(root, "languages"),
	mdiFile: join(root, "mdi.json")
};
var TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".webp": "image/webp",
	".woff2": "font/woff2",
	".json": "application/json",
	".webmanifest": "application/manifest+json"
};
for (const [name, change] of [
	["0.5.0", migrate],
	["0.9.10", renameApps],
	["0.9.11", lightButtons]
]) await options.store.migrateOnce(name, change).catch((error) => console.error("HorizonView: Dashboards ließen sich nicht anpassen", error));
try {
	if (JSON.parse(readFileSync(join(store.dir, "options.json"), "utf8")).reset_pin === true) {
		await store.savePin(void 0);
		console.log("HorizonView: PIN entfernt. Bitte den Schalter in den Einstellungen des Add-ons wieder ausschalten.");
	}
} catch {}
await options.shared.start().catch((error) => console.error("HorizonView: Timer und Zettel ließen sich nicht laden", error));
await options.charger.start().catch((error) => console.error("HorizonView: Ladepläne ließen sich nicht laden", error));
createServer(async (req, res) => {
	try {
		if (await api(options, req, res)) return;
		const path = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
		const file = normalize(join(web, path === "/" ? "index.html" : path));
		const info = file.startsWith(web + sep) ? await stat(file).catch(() => void 0) : void 0;
		if (!info?.isFile()) return void res.writeHead(404).end();
		res.writeHead(200, {
			"Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
			"Content-Length": info.size,
			"X-Content-Type-Options": "nosniff",
			"Cache-Control": path.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache"
		});
		if (req.method === "HEAD") return void res.end();
		createReadStream(file).on("error", () => res.destroy()).pipe(res);
	} catch {
		if (!res.headersSent) res.writeHead(400);
		res.end();
	}
}).listen(port, () => console.log(`HorizonView ${version} läuft auf Port ${port}`));
export {};
