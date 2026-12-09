import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react';
import { selectParticipants, selectSelfPeerId, useStore } from '../store/useStore';
import { selectOtherShares, useScreenShareStore } from '../store/useScreenShareStore';
import type { ParticipantUI } from '../types';
import { justifiedLayout, type LayoutInput, type StageTarget } from './tileLayout';
import { AudioChip, CameraTile, ScreenShareTile, SelfScreenTile } from './CallTiles';
import { motionOn } from '../utils/motion';

const GAP = 12; // px — matches gap-3 used elsewhere

type Box = { x: number; y: number; w: number; h: number };

// When tiles come or go, the ones that stay glide from their old box to the new
// one (FLIP). Resizes and late aspect ratios just snap, so dragging the window
// stays smooth. Boxes come from offset* so a running entrance or glide
// transform doesn't skew them.
function useTileGlide(tileKeys: string, layout: unknown) {
  const gridRef = useRef<HTMLDivElement | null>(null);
  const prev = useRef<{ keys: string; boxes: Map<string, Box> }>({ keys: '', boxes: new Map() });
  useLayoutEffect(() => {
    const boxes = new Map<string, Box>();
    const els = gridRef.current?.querySelectorAll<HTMLElement>('[data-tile]') ?? [];
    const glide = tileKeys !== prev.current.keys && motionOn();
    for (const el of els) {
      const key = el.dataset.tile!;
      const r = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
      boxes.set(key, r);
      const old = prev.current.boxes.get(key);
      if (!glide || !old || !r.w || !r.h) continue;
      const dx = old.x - r.x;
      const dy = old.y - r.y;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(old.w - r.w) < 1 && Math.abs(old.h - r.h) < 1) continue;
      // A tile that moved rows remounts; drop its entrance so it only glides.
      el.getAnimations().forEach((a) => a.cancel());
      el.animate(
        [
          { transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${old.w / r.w}, ${old.h / r.h})` },
          { transformOrigin: 'top left', transform: 'none' },
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }
    prev.current = { keys: tileKeys, boxes };
  }, [tileKeys, layout]);
  return gridRef;
}

// Callback ref so the observer (re)attaches whenever the measured node mounts —
// the grid area only exists when there's video, so a mount-once effect would
// miss it on an audio-first call that later turns a camera on.
function useElementSize() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const roRef = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    roRef.current?.disconnect();
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    roRef.current = ro;
    setSize({ w: el.clientWidth, h: el.clientHeight });
  }, []);
  return { ref, size };
}

// `id` is the peer id; `key` is unique per tile — one peer can have both a
// screen and a camera tile.
type VideoTile = { key: string; id: string } & (
  | { kind: 'screen-self' }
  | { kind: 'screen'; hasSystemAudio: boolean }
  | { kind: 'camera'; participant: ParticipantUI }
);

export function ParticipantGrid({
  onLocalAudioChange,
  onPin,
}: {
  onLocalAudioChange: () => void;
  onPin: (target: StageTarget) => void;
}) {
  const participants = useStore(selectParticipants);
  const selfId = useStore(selectSelfPeerId);
  const shares = useScreenShareStore((s) => s.shares);
  const myStream = useScreenShareStore((s) => s.myStream);
  const myStatus = useScreenShareStore((s) => s.myStatus);

  const otherShares = useMemo(() => selectOtherShares(shares, selfId), [shares, selfId]);
  const showSelfShare = myStatus === 'publishing' && !!myStream;

  // Video tiles lead (screens first), audio-only participants collapse to chips.
  const { videoTiles, audioParticipants } = useMemo(() => {
    const video: VideoTile[] = [];
    if (showSelfShare && selfId)
      video.push({ kind: 'screen-self', key: `screen:${selfId}`, id: selfId });
    for (const sh of otherShares)
      video.push({
        kind: 'screen',
        key: `screen:${sh.publisherId}`,
        id: sh.publisherId,
        hasSystemAudio: sh.hasSystemAudio,
      });
    const audio: ParticipantUI[] = [];
    for (const p of participants) {
      if (p.cameraOn) video.push({ kind: 'camera', key: `camera:${p.id}`, id: p.id, participant: p });
      else audio.push(p);
    }
    return { videoTiles: video, audioParticipants: audio };
  }, [showSelfShare, selfId, otherShares, participants]);

  // Aspect ratios reported by live video elements; layout reflows when they land.
  const aspectsRef = useRef<Map<string, number>>(new Map());
  const [aspectVer, bumpAspects] = useReducer((x: number) => x + 1, 0);
  const reportAspect = useCallback((id: string, ar: number) => {
    const cur = aspectsRef.current.get(id);
    if (cur != null && Math.abs(cur - ar) < 0.01) return;
    aspectsRef.current.set(id, ar);
    bumpAspects();
  }, []);
  // Drop aspects for tiles that are gone so stale ratios don't linger.
  useEffect(() => {
    const ids = new Set(videoTiles.map((t) => t.key));
    for (const key of aspectsRef.current.keys()) if (!ids.has(key)) aspectsRef.current.delete(key);
  }, [videoTiles]);

  const { ref: areaRef, size } = useElementSize();

  const layout = useMemo(() => {
    const items: LayoutInput[] = videoTiles.map((t) => ({
      id: t.key,
      ar: aspectsRef.current.get(t.key) ?? 16 / 9,
    }));
    return justifiedLayout(items, size.w, size.h, GAP, { minH: 96, maxH: size.h });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoTiles, size.w, size.h, aspectVer]);

  const tileByKey = useMemo(() => new Map(videoTiles.map((t) => [t.key, t])), [videoTiles]);

  const hasVideo = videoTiles.length > 0;
  const gridRef = useTileGlide(videoTiles.map((t) => t.key).join(' '), layout);

  function renderTile(key: string, w: number, h: number) {
    const t = tileByKey.get(key);
    if (!t) return null;
    const { id } = t;
    return (
      <div key={key} data-tile={key} className="tile-in" style={{ width: w, height: h }}>
        {t.kind === 'screen-self' && myStream && (
          <SelfScreenTile
            stream={myStream}
            onPin={() => onPin({ kind: 'screen', id })}
            onAspect={(ar) => reportAspect(key, ar)}
          />
        )}
        {t.kind === 'screen' && (
          <ScreenShareTile
            publisherId={id}
            hasSystemAudio={t.hasSystemAudio}
            onPin={() => onPin({ kind: 'screen', id })}
          />
        )}
        {t.kind === 'camera' && (
          <CameraTile
            participant={t.participant}
            onLocalAudioChange={onLocalAudioChange}
            onPin={() => onPin({ kind: 'camera', id })}
            onAspect={(ar) => reportAspect(key, ar)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      {hasVideo ? (
        <div ref={areaRef} className="min-h-0 flex-1 overflow-y-auto">
          <div
            ref={gridRef}
            className="flex flex-col items-center gap-3 pointer-coarse:min-h-full pointer-coarse:justify-center"
          >
            {layout.rows.map((row, i) => (
              <div key={i} className="flex justify-center gap-3" style={{ height: row.h }}>
                {row.tiles.map((tl) => renderTile(tl.id, tl.w, tl.h))}
              </div>
            ))}
          </div>
        </div>
      ) : (
        // Pure audio call — center the avatars instead of a thin strip.
        <div className="flex min-h-0 flex-1 flex-wrap content-center items-center justify-center gap-3 overflow-y-auto">
          {audioParticipants.map((p) => (
            <AudioChip key={p.id} participant={p} size="lg" onLocalAudioChange={onLocalAudioChange} />
          ))}
        </div>
      )}

      {hasVideo && audioParticipants.length > 0 && (
        <div className="flex shrink-0 flex-wrap gap-2 border-t border-line pt-3">
          {audioParticipants.map((p) => (
            <AudioChip key={p.id} participant={p} onLocalAudioChange={onLocalAudioChange} />
          ))}
        </div>
      )}
    </div>
  );
}
