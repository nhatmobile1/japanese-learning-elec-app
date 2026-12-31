import fs from 'node:fs';
import { pipeline } from 'node:stream';
import zlib from 'node:zlib';

export function gunzipText(file: string): AsyncIterable<string> {
  const gunzip = zlib.createGunzip();
  gunzip.setEncoding('utf8');
  // pipeline, unlike pipe, hands a read error on to whoever is iterating; the callback has nothing to add.
  pipeline(fs.createReadStream(file), gunzip, () => {});
  return gunzip;
}

export function gunzipBuffer(file: string): Buffer {
  return zlib.gunzipSync(fs.readFileSync(file));
}

export function decodeEucJp(buf: Uint8Array): string {
  return new TextDecoder('euc-jp', { fatal: true }).decode(buf);
}
