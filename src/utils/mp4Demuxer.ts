/**
 * Lightweight ISO-BMFF (MP4) Demuxer for WebCodecs VideoDecoder.
 * Parses moov/trak/mdia/minf/stbl boxes: avcC, stsz, stts, ctts (B-frames), stss, stco/co64, stsc.
 */

export interface DemuxedSample {
  offset: number;
  size: number;
  ptsUs: number;
  dtsUs: number;
  durationUs: number;
  isKey: boolean;
}

export interface DemuxedTrack {
  codec: string;
  codedWidth: number;
  codedHeight: number;
  description: Uint8Array;
  timescale: number;
  durationSec: number;
  samples: DemuxedSample[];
  buffer: ArrayBuffer;
}

interface BoxRange {
  type: string;
  start: number;
  dataStart: number;
  end: number;
}

function readType(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

function iterBoxes(view: DataView, start: number, end: number): BoxRange[] {
  const boxes: BoxRange[] = [];
  let pos = start;

  while (pos + 8 <= end) {
    let size = view.getUint32(pos);
    const type = readType(view, pos + 4);
    let headerSize = 8;

    if (size === 1) {
      if (pos + 16 > end) break;
      const hi = view.getUint32(pos + 8);
      const lo = view.getUint32(pos + 12);
      size = hi * 0x100000000 + lo;
      headerSize = 16;
    } else if (size === 0) {
      size = end - pos;
    }

    if (size < headerSize || pos + size > end) break;

    boxes.push({
      type,
      start: pos,
      dataStart: pos + headerSize,
      end: pos + size,
    });

    pos += size;
  }

  return boxes;
}

function findBox(view: DataView, start: number, end: number, targetType: string): BoxRange | null {
  const boxes = iterBoxes(view, start, end);
  return boxes.find((b) => b.type === targetType) ?? null;
}

function toHex2(n: number): string {
  return n.toString(16).padStart(2, "0");
}

export function demuxMp4Video(buffer: ArrayBuffer): DemuxedTrack {
  const view = new DataView(buffer);
  const moov = findBox(view, 0, buffer.byteLength, "moov");
  if (!moov) {
    throw new Error("MP4 inválido: box 'moov' não encontrada.");
  }

  const moovChildren = iterBoxes(view, moov.dataStart, moov.end);
  const traks = moovChildren.filter((b) => b.type === "trak");

  let videoStbl: BoxRange | null = null;
  let timescale = 90000;

  for (const trak of traks) {
    const mdia = findBox(view, trak.dataStart, trak.end, "mdia");
    if (!mdia) continue;

    const hdlr = findBox(view, mdia.dataStart, mdia.end, "hdlr");
    if (hdlr && hdlr.dataStart + 12 <= hdlr.end) {
      const handlerType = readType(view, hdlr.dataStart + 8);
      if (handlerType !== "vide") continue;
    }

    const mdhd = findBox(view, mdia.dataStart, mdia.end, "mdhd");
    if (mdhd) {
      const version = view.getUint8(mdhd.dataStart);
      if (version === 1) {
        timescale = view.getUint32(mdhd.dataStart + 20);
      } else {
        timescale = view.getUint32(mdhd.dataStart + 12);
      }
    }

    const minf = findBox(view, mdia.dataStart, mdia.end, "minf");
    if (!minf) continue;

    const stbl = findBox(view, minf.dataStart, minf.end, "stbl");
    if (stbl) {
      videoStbl = stbl;
      break;
    }
  }

  if (!videoStbl) {
    throw new Error("MP4 inválido: trilha de vídeo não encontrada.");
  }

  // 1. stsd -> avc1 / avc3 -> avcC
  const stsd = findBox(view, videoStbl.dataStart, videoStbl.end, "stsd");
  if (!stsd) {
    throw new Error("MP4 inválido: box 'stsd' não encontrada.");
  }

  const stsdEntriesStart = stsd.dataStart + 8; // version/flags (4) + entry_count (4)
  const sampleEntries = iterBoxes(view, stsdEntriesStart, stsd.end);
  const avcEntry = sampleEntries.find((b) => b.type === "avc1" || b.type === "avc3");
  if (!avcEntry) {
    throw new Error("Codec não suportado: entrada avc1/avc3 não encontrada.");
  }

  // VisualSampleEntry layout: 8-byte header + 6 reserved + 2 data_ref_idx + 16 pre_defined/reserved + 2 width + 2 height
  const codedWidth = view.getUint16(avcEntry.dataStart + 24);
  const codedHeight = view.getUint16(avcEntry.dataStart + 26);

  // Child boxes of VisualSampleEntry start 78 bytes after dataStart
  const avcC = findBox(view, avcEntry.dataStart + 78, avcEntry.end, "avcC");
  if (!avcC) {
    throw new Error("MP4 inválido: box 'avcC' não encontrada.");
  }

  const description = new Uint8Array(buffer, avcC.dataStart, avcC.end - avcC.dataStart);
  if (description.byteLength < 4) {
    throw new Error("MP4 inválido: avcC incompleto.");
  }

  const codec = `avc1.${toHex2(description[1])}${toHex2(description[2])}${toHex2(description[3])}`;

  // 2. stsz (sample sizes)
  const stsz = findBox(view, videoStbl.dataStart, videoStbl.end, "stsz");
  if (!stsz) {
    throw new Error("MP4 inválido: box 'stsz' não encontrada.");
  }
  const uniformSize = view.getUint32(stsz.dataStart + 4);
  const sampleCount = view.getUint32(stsz.dataStart + 8);
  const sampleSizes = new Uint32Array(sampleCount);
  if (uniformSize > 0) {
    sampleSizes.fill(uniformSize);
  } else {
    let p = stsz.dataStart + 12;
    for (let i = 0; i < sampleCount; i++) {
      sampleSizes[i] = view.getUint32(p);
      p += 4;
    }
  }

  // 3. stts (decoding timestamps & durations)
  const stts = findBox(view, videoStbl.dataStart, videoStbl.end, "stts");
  if (!stts) {
    throw new Error("MP4 inválido: box 'stts' não encontrada.");
  }
  const sttsCount = view.getUint32(stts.dataStart + 4);
  const sampleDts = new Float64Array(sampleCount);
  const sampleDur = new Uint32Array(sampleCount);
  {
    let p = stts.dataStart + 8;
    let idx = 0;
    let currentDts = 0;
    for (let i = 0; i < sttsCount; i++) {
      const count = view.getUint32(p);
      const delta = view.getUint32(p + 4);
      p += 8;
      for (let j = 0; j < count && idx < sampleCount; j++) {
        sampleDts[idx] = currentDts;
        sampleDur[idx] = delta;
        currentDts += delta;
        idx++;
      }
    }
  }

  // 4. ctts (optional composition time offsets for B-frames)
  const ctts = findBox(view, videoStbl.dataStart, videoStbl.end, "ctts");
  const samplePts = new Float64Array(sampleCount);
  let minPts = Infinity;
  if (ctts) {
    const version = view.getUint8(ctts.dataStart);
    const cttsCount = view.getUint32(ctts.dataStart + 4);
    let p = ctts.dataStart + 8;
    let idx = 0;
    for (let i = 0; i < cttsCount; i++) {
      const count = view.getUint32(p);
      const offset = version === 0 ? view.getUint32(p + 4) : view.getInt32(p + 4);
      p += 8;
      for (let j = 0; j < count && idx < sampleCount; j++) {
        const pts = sampleDts[idx] + offset;
        samplePts[idx] = pts;
        if (pts < minPts) minPts = pts;
        idx++;
      }
    }
    while (idx < sampleCount) {
      samplePts[idx] = sampleDts[idx];
      if (samplePts[idx] < minPts) minPts = samplePts[idx];
      idx++;
    }
  } else {
    for (let i = 0; i < sampleCount; i++) {
      samplePts[i] = sampleDts[i];
      if (samplePts[i] < minPts) minPts = samplePts[i];
    }
  }
  if (!isFinite(minPts)) minPts = 0;

  // 5. stss (sync/keyframe indices, 1-based; if missing, all samples are keyframes)
  const stss = findBox(view, videoStbl.dataStart, videoStbl.end, "stss");
  let keyframeSet: Set<number> | null = null;
  if (stss) {
    keyframeSet = new Set<number>();
    const stssCount = view.getUint32(stss.dataStart + 4);
    let p = stss.dataStart + 8;
    for (let i = 0; i < stssCount; i++) {
      keyframeSet.add(view.getUint32(p) - 1);
      p += 4;
    }
  }

  // 6. stco / co64 (chunk offsets)
  const stco = findBox(view, videoStbl.dataStart, videoStbl.end, "stco");
  const co64 = !stco ? findBox(view, videoStbl.dataStart, videoStbl.end, "co64") : null;
  if (!stco && !co64) {
    throw new Error("MP4 inválido: box 'stco'/'co64' não encontrada.");
  }

  const chunkOffsets: number[] = [];
  if (stco) {
    const count = view.getUint32(stco.dataStart + 4);
    let p = stco.dataStart + 8;
    for (let i = 0; i < count; i++) {
      chunkOffsets.push(view.getUint32(p));
      p += 4;
    }
  } else if (co64) {
    const count = view.getUint32(co64.dataStart + 4);
    let p = co64.dataStart + 8;
    for (let i = 0; i < count; i++) {
      const hi = view.getUint32(p);
      const lo = view.getUint32(p + 4);
      chunkOffsets.push(hi * 0x100000000 + lo);
      p += 8;
    }
  }

  // 7. stsc (sample-to-chunk mapping)
  const stsc = findBox(view, videoStbl.dataStart, videoStbl.end, "stsc");
  if (!stsc) {
    throw new Error("MP4 inválido: box 'stsc' não encontrada.");
  }
  const stscCount = view.getUint32(stsc.dataStart + 4);
  const stscEntries: Array<{ firstChunk: number; samplesPerChunk: number }> = [];
  {
    let p = stsc.dataStart + 8;
    for (let i = 0; i < stscCount; i++) {
      stscEntries.push({
        firstChunk: view.getUint32(p), // 1-based
        samplesPerChunk: view.getUint32(p + 4),
      });
      p += 12;
    }
  }

  // Build final sample table
  const samples: DemuxedSample[] = new Array(sampleCount);
  let sampleIdx = 0;
  let maxEndUs = 0;

  for (let chunkIdx = 0; chunkIdx < chunkOffsets.length && sampleIdx < sampleCount; chunkIdx++) {
    const chunkNumber = chunkIdx + 1;
    let samplesInChunk = 1;
    for (let e = stscEntries.length - 1; e >= 0; e--) {
      if (chunkNumber >= stscEntries[e].firstChunk) {
        samplesInChunk = stscEntries[e].samplesPerChunk;
        break;
      }
    }

    let offsetInChunk = chunkOffsets[chunkIdx];
    for (let s = 0; s < samplesInChunk && sampleIdx < sampleCount; s++) {
      const size = sampleSizes[sampleIdx];
      const ptsUs = Math.max(0, Math.round(((samplePts[sampleIdx] - minPts) / timescale) * 1_000_000));
      const dtsUs = Math.max(0, Math.round((sampleDts[sampleIdx] / timescale) * 1_000_000));
      const durationUs = Math.max(1, Math.round((sampleDur[sampleIdx] / timescale) * 1_000_000));
      const endUs = ptsUs + durationUs;
      if (endUs > maxEndUs) maxEndUs = endUs;

      samples[sampleIdx] = {
        offset: offsetInChunk,
        size,
        ptsUs,
        dtsUs,
        durationUs,
        isKey: keyframeSet ? keyframeSet.has(sampleIdx) : true,
      };

      offsetInChunk += size;
      sampleIdx++;
    }
  }

  return {
    codec,
    codedWidth,
    codedHeight,
    description,
    timescale,
    durationSec: maxEndUs / 1_000_000,
    samples: sampleIdx < sampleCount ? samples.slice(0, sampleIdx) : samples,
    buffer,
  };
}
