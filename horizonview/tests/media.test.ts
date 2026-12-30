import { expect, it } from 'vitest';
import { activeSource, appOf, type Source, companion, isOff, receiverOf, receiverOff, runtime, titleOf } from '../src/cards/media/apps';
import { factsOf, isLive, lineOf, deviceOf, pictureFormat } from '../src/cards/media/info';
import { strongest } from '../src/cards/media/tint';
import { effectOf } from '../src/cards/buttons/logic';
import { titleFrom, twinOf } from '../src/cards/media/stick';
import { infoOf } from '../server/artwork';
import { idleMode } from '../src/cards/media/idle';
import { importLegacy } from '../src/lib/import/legacy';

it('nimmt die Quelle, auf der wirklich etwas läuft', () => {
	const cast = { entity: 'cast', state: 'idle', attributes: {} };
	const tv = { entity: 'tv', state: 'on', attributes: { app_id: 'com.disney.disneyplus' } };
	const off = { entity: 'receiver', state: 'off', attributes: {} };
	expect(activeSource([off, cast, tv], 'receiver')?.entity).toBe('tv');
	expect(activeSource([{ ...cast, state: 'playing' }, tv])?.entity).toBe('cast');
	expect(activeSource([{ ...cast, state: 'off' }, off], 'receiver')?.entity).toBe('receiver');
	expect(activeSource([{ ...cast, state: 'off' }, off], 'gibt.es.nicht')?.entity).toBe('cast');
	expect(activeSource([])).toBeUndefined();
});
it('zeigt, was in Skyfin läuft, auch in der Pause', () => {
	const tv: Source = { entity: 'tv', state: 'on', attributes: { friendly_name: 'Android TV', app_id: 'io.github.darkdevil2385.skyfin.tv', app_name: 'io.github.darkdevil2385.skyfin.tv' } };
	const film: Source = { entity: 'server', state: 'paused', attributes: { client: 'Skyfin', device_name: 'Android TV', media_title: 'Alien', year: 1979, genres: ['Horror', 'Science-Fiction', 'Thriller'], official_rating: 'FSK-16' } };
	expect(activeSource([tv, film])?.entity).toBe('server');
	expect(activeSource([tv, { ...film, state: 'idle', attributes: { client: 'Jellyfin Web' } }])?.entity).toBe('tv');
	expect(appOf(film.attributes)?.name).toBe('Skyfin');
	expect(factsOf(film.attributes!, undefined, String).map((f) => f.text)).toEqual(['1979', 'Horror, Science-Fiction', 'FSK 16']);
	expect([deviceOf(film.attributes!, 'Jellyfin', 'Alien'), deviceOf(tv.attributes!, 'Fernseher', '')]).toEqual(['Android TV', 'Fernseher']);
	expect(companion(tv, 'Fernseher', () => [tv, film])).toBe(film);
	expect(companion(tv, 'Fernseher', () => [{ ...film, attributes: { ...film.attributes, device_name: 'Schlafzimmer' } }])).toBeUndefined();
	expect(companion({ ...tv, attributes: { ...tv.attributes, app_id: 'com.netflix.ninja' } }, '', () => [film])).toBeUndefined();
	expect(companion({ ...tv, state: 'off' }, '', () => [film])).toBeUndefined();
});
it('nimmt den Player von Skyfin, wenn zwei dasselbe Gerät melden', () => {
	const tv: Source = { entity: 'tv', state: 'on', attributes: { friendly_name: 'Android TV', app_id: 'io.github.darkdevil2385.skyfin.tv' } };
	const old: Source = { entity: 'alt', state: 'playing', attributes: { client: 'Skyfin', device_name: 'Android TV', media_title: 'Alien', user_name: 'x' } };
	const own: Source = { entity: 'skyfin', state: 'playing', attributes: { client: 'Skyfin', device_name: 'Android TV', media_title: 'Alien', kind: 'movie', profile: 'x' } };
	expect(companion(tv, '', () => [tv, old, own])).toBe(own);
	expect(companion(tv, '', () => [tv, old])).toBe(old);
	expect(companion(tv, '', () => [tv, old, { ...own, state: 'idle', attributes: { client: 'Skyfin', device_name: 'Android TV', kind: null, profile: 'x' } }])).toBe(old);
});
it('zeigt Lied, Sender und Podcast ohne Doppeltes', () => {
	const texts = (a: object) => [titleOf(a), lineOf(a)];
	expect(texts({ media_title: 'Nena - 99 Luftballons', media_artist: 'Nena', media_album_name: 'Radio Nord' })).toEqual(['99 Luftballons', 'Nena · Radio Nord']);
	expect(texts({ media_title: 'Radio Nord', media_album_name: 'Radio Nord' })).toEqual(['Radio Nord', '']);
	expect(texts({ media_title: 'Technik heute - Folge 12', media_artist: 'Technik heute', media_album_name: 'Technik heute' })).toEqual(['Folge 12', 'Technik heute']);
	expect(texts({ media_title: 'Nena', media_artist: 'Nena' })).toEqual(['Nena', '']);
});
it('lässt Skyfin los, wenn am Fernseher etwas anderes offen ist', () => {
	const tv = (app_id: string, state = 'on'): Source => ({ entity: 'tv', state, attributes: { friendly_name: 'Android TV', app_id } });
	const song = (state: string): Source => ({ entity: 'server', state, attributes: { client: 'Skyfin', device_name: 'Android TV', media_title: 'Lied' } });
	const pick = (a: Source, b: Source) => activeSource([a, b])?.entity;
	expect([pick(tv('com.netflix.ninja'), song('paused')), pick(tv('io.github.darkdevil2385.skyfin.tv'), song('paused')), pick(tv('com.netflix.ninja'), song('playing'))]).toEqual(['tv', 'server', 'server']);
});
it('findet den Verstärker zum Lautstärkeregler', () => {
	const known = (id: string) => id === 'media_player.rx_v685_main';
	expect(receiverOf(undefined, 'number.rx_v685_main_volume_db', known)).toBe('media_player.rx_v685_main');
	expect(receiverOf(undefined, 'number.anders', known)).toBeUndefined();
	expect(receiverOf('media_player.x', undefined, known)).toBe('media_player.x');
	expect([isOff('off'), isOff('unavailable'), isOff(undefined), isOff('idle')]).toEqual([true, true, true, false]);
	expect(['off', 'standby', 'unavailable', undefined, 'idle'].map(receiverOff)).toEqual([true, true, false, false, false]);
});
it('hält Namen von Apps nicht für Filme', () => {
	expect(titleOf({ media_title: 'Disney+', app_name: 'Disney+' })).toBe('');
	expect(titleOf({ media_title: 'com.netflix.ninja' })).toBe('');
	expect(titleOf({ media_title: 'Dune' })).toBe('Dune');
	expect(titleOf({})).toBe('');
	const dark = { media_title: 'Winden', media_series_title: 'Dark', media_season: 1, media_episode: 3 };
	expect([lineOf(dark), lineOf(dark, true), lineOf({ media_series_title: 'Dark', media_season: 1, media_episode: 3 })]).toEqual(['Dark · S1 E3', 'S1 E3 · Winden', 'S1 E3']);
	expect([runtime(71), runtime(3725)]).toEqual(['1:11', '1:02:05']);
});
it('erkennt Radio, Bildformat und Angaben zum Film', () => {
	const radio = { media_title: '1LIVE', media_content_type: 'music', duration_ticks: 0 };
	expect([isLive(radio), isLive({ ...radio, media_duration: 174 }), isLive({ ...radio, duration_ticks: 1745070000 }), isLive({ media_title: 'Dune', media_content_type: 'movie' }), isLive({})]).toEqual([true, false, false, false, false]);
	expect([pictureFormat({ video_range_type: 'DOVIWithHDR10' }), pictureFormat({ video_range_type: 'HDR10Plus' }), pictureFormat({ dynamic_range: 'HDR10' }), pictureFormat({ video_range: 'SDR' }), pictureFormat({ dynamic_range: null, dv_profile: null })]).toEqual(['Dolby Vision', 'HDR10+', 'HDR10', undefined, undefined]);
	const info = infoOf({ overview: ' Text ', vote_average: 7.84, vote_count: 900, genres: [{ name: 'Drama' }], first_air_date: '2017-12-01' });
	expect(info).toEqual({ overview: 'Text', rating: 7.8, genres: ['Drama'], year: '2017' });
	expect(infoOf({ vote_average: 10, vote_count: 2 })).toEqual({ genres: [] });
	expect(factsOf({ media_title: 'Dark' }, info, String).map((f) => f.text)).toEqual(['7.8', '2017', 'Drama']);
	expect(factsOf({ media_title: 'Lied', media_artist: 'X' }, info, String)).toEqual([]);
});
it('holt Pause und Titel vom Stick über ADB', () => {
	type Stick = { entity_id: string; state: string; attributes: Record<string, any> };
	const tv: Stick = { entity_id: 'media_player.tv', state: 'on', attributes: { app_id: 'de.sky.online', assumed_state: true } };
	const adb: Stick = { entity_id: 'media_player.stick', state: 'paused', attributes: { app_id: 'de.sky.online', adb_response: null } };
	const other = { ...adb, entity_id: 'media_player.oben', attributes: { ...adb.attributes, app_id: 'com.netflix.ninja' } };
	expect(twinOf(tv, undefined, () => [tv, adb, other])).toBe(adb);
	expect(twinOf(tv, other, () => [tv, adb])).toBe(other);
	expect(twinOf(adb, undefined, () => [adb])).toBe(adb);
	expect(twinOf(tv, undefined, () => [tv, adb, { ...adb, entity_id: 'media_player.zwei' }])).toBeUndefined();
	expect(twinOf({ ...tv, state: 'off' }, undefined, () => [adb])).toBeUndefined();
	const text = 'package=de.sky.online\ndescription=null, null, null\npackage=de.exaring.waipu\ndescription=Pastewka, null, null\npackage=a.b\ndescription=Liebe, Geld, Tod, Folge 3, null';
	expect(['de.sky.online', 'de.exaring.waipu', 'a.b', 'c.d', undefined].map((app) => titleFrom(text, app))).toEqual(['', 'Pastewka', 'Liebe, Geld, Tod', '', '']);
});
it('Buttons für Apps leuchten alle gleich', () => {
	expect([effectOf({ app: 'x' }), effectOf({ app: 'x', effect: 'run' }), effectOf({ app: 'x', effect: 'none' }), effectOf({ entity: 'light.x' })]).toEqual(['pulse', 'run', '', '']);
});
it('nimmt die kräftigste Farbe aus dem Bild', () => {
	const pixels = (n: number, ...rgb: number[]) => Array.from({ length: n }, () => [...rgb, 255]).flat();
	expect(strongest([...pixels(60, 20, 20, 20), ...pixels(30, 200, 30, 30), ...pixels(10, 30, 60, 200)])).toMatch(/^hsl\(0 /);
	expect(strongest(pixels(100, 128, 128, 128))).toBeUndefined();
});
it('wechselt die Bilder, solange keines ausgesucht ist', () => {
	expect([idleMode({}), idleMode({ picture: 'kino.webp' }), idleMode({ picture: 'kino.webp', idle: 'rotate' })]).toEqual(['rotate', 'single', 'rotate']);
});
it('übernimmt alle Einstellungen des alten Players', () => {
	const yaml = `views:
  - name: Start
    icon: mdi:home
    sections:
      - id: 1
        items:
          - id: 2
            type: universal_media
            sources:
              - { entity: media_player.tv, type: android_tv, name: Fernseher, audio_source: media_player.rx }
            default_source: media_player.tv
            volume_entity: number.rx_volume_db
            receiver_entity: media_player.rx
            use_app_icon_as_logo: true
            idle_background_url: /_api/idle_background/Mein%20Kino.webp
            idle_background_mode: rotate
            backdrop_blur: 20
`;
	const text = JSON.stringify(importLegacy(yaml, 'x', 'X'));
	const config = JSON.parse(`{${text.match(/"sources":\[.*?\],.*?(?=\})/)![0]}}`);
	expect(config).toEqual({
		sources: [{ entity: 'media_player.tv', name: 'Fernseher', kind: 'android_tv', audio: 'media_player.rx' }],
		source: 'media_player.tv', volume: 'number.rx_volume_db', receiver: 'media_player.rx', idle: 'rotate', picture: 'Mein Kino.webp', blur: 20
	});
});
