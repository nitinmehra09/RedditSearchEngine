import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Camera } from '../components/Camera';
import { Cursor, CursorWaypoint } from '../components/Cursor';
import { Sticker } from '../components/Sticker';
import { COLORS, COPY, EASE_IN_EXIT, EASE_IN_OUT, SCENES, SPRING_ENTRANCE, SPRING_SNAPPY } from '../config';
import { FONTS } from '../fonts';

const RESULTS = [
  {
    sub: 'r/programming',
    author: 'u/systems_scribe',
    age: '6 hours ago',
    title: 'Understanding distributed systems consensus: Raft vs Paxos in production',
    body: 'Practical breakdown of leader election, log replication, split-brain prevention, and quorum trade-offs.',
    upvotes: '642',
    comments: '118',
    zeroProof: false,
  },
  {
    sub: 'r/java',
    author: 'u/jvm_mechanic',
    age: '9 hours ago',
    title: 'Java 21 virtual threads under real JDBC and distributed HTTP workloads',
    body: 'Virtual threads shine on I/O-bound services, with benchmarks on connection pools and lock pinning.',
    upvotes: '731',
    comments: '162',
    zeroProof: false,
  },
  {
    sub: 'r/programming',
    author: 'u/fresh_poster',
    age: '30 minutes ago',
    title: 'Distributed tracing with OpenTelemetry across HTTP and async pipelines',
    body: 'Propagating W3C trace context cleanly — still ranked by BM25 even at 0 upvotes thanks to log2p.',
    upvotes: '0',
    comments: '0',
    zeroProof: true,
  },
];

export const Scene4ProductUI: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duration = SCENES.ui.duration;

  // Stage enters cleanly in 3D
  const uiEnter = spring({ frame: frame - 4, fps, config: SPRING_ENTRANCE });

  // Interactive timeline (pure functions of frame)
  const typingProgress = interpolate(frame, [96, 152], [0, COPY.searchQuery.length], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const dropdownOpen = frame >= 132 && frame < 214;
  const suggestionSelected = frame >= 214;
  const progActive = frame >= 254;
  const javaActive = frame >= 286;

  const searchText = suggestionSelected
    ? COPY.selectedQuery
    : COPY.searchQuery.slice(0, Math.round(typingProgress));

  const dropdownProgress = spring({
    frame: frame - 132,
    fps,
    config: SPRING_SNAPPY,
  });

  // Search button press pulse on selection
  const searchBtnScale =
    frame >= 214 && frame <= 222
      ? interpolate(frame, [214, 218, 222], [1, 0.95, 1], { extrapolateRight: 'clamp' })
      : 1;

  // Cinematic 3-stage easy-ease camera: zoom into search/autocomplete -> pan to sidebar -> pull back to full board
  let camScale = 1.0;
  let camX = 0;
  let camY = 0;
  let tiltY = -4;
  let tiltX = 5;

  if (frame < 75) {
    const t = EASE_IN_OUT(frame / 75);
    camScale = 0.94 + t * 0.08;
    tiltY = -5 + t * 2;
    tiltX = 6 - t * 2;
  } else if (frame < 130) {
    const t = EASE_IN_OUT((frame - 75) / 55);
    camScale = 1.02 + t * 0.24;
    camY = t * 155;
    camX = t * -45;
    tiltY = -3 + t * 3;
    tiltX = 4 - t * 4;
  } else if (frame < 225) {
    camScale = 1.26;
    camY = 155;
    camX = -45;
    tiltY = 0;
    tiltX = 0;
  } else if (frame < 265) {
    const t = EASE_IN_OUT((frame - 225) / 40);
    camScale = 1.26 - t * 0.06;
    camX = -45 + t * 290;
    camY = 155 - t * 115;
    tiltY = 0;
    tiltX = 0;
  } else if (frame < 305) {
    camScale = 1.2;
    camX = 245;
    camY = 40;
    tiltY = 0;
    tiltX = 0;
  } else {
    const t = EASE_IN_OUT(Math.min(1, (frame - 305) / 52));
    const microPush = ((frame - 305) / (duration - 305)) * 0.025;
    camScale = 1.2 - t * 0.18 + microPush;
    camX = 245 * (1 - t);
    camY = 40 * (1 - t) - t * 15;
    tiltY = t * 2.5;
    tiltX = t * 3;
  }

  // Curved Bezier cursor waypoints in 1920x1080 canvas coordinates
  const waypoints: CursorWaypoint[] = [
    { frame: 40, x: 1480, y: 820 },
    { frame: 92, x: 760, y: 274, click: true },       // click search input
    { frame: 175, x: 760, y: 274 },                   // pause while typing
    { frame: 214, x: 700, y: 365, click: true },      // click "distributed systems" Trie item
    { frame: 254, x: 355, y: 422, click: true },      // toggle r/programming
    { frame: 286, x: 472, y: 422, click: true },      // toggle r/java
    { frame: 335, x: 1280, y: 580 },                  // rest clear of cards
  ];

  const cursorOpacity = interpolate(frame, [40, 52, 330, 355], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const enterOpacity = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: 'clamp' });
  const exitOpacity = interpolate(frame, [duration - 16, duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: EASE_IN_EXIT,
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bgVoid,
        opacity: enterOpacity * exitOpacity,
      }}
    >
      {/* Dramatic dark studio crimson halo behind the Swiss white 3D app window */}
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 50%, rgba(212, 53, 28, 0.16) 0%, rgba(10, 10, 11, 0) 70%)',
        }}
      />

      <Camera x={camX} y={camY} scale={camScale} rotateX={tiltX} rotateY={tiltY}>
        {/* Floating 3D App Frame (razor-sharp vector UI — positioned slightly higher to clear bottom caption pill) */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '46.5%',
            width: 1460,
            height: 850,
            transform: `translate(-50%, -50%) translateY(${(1 - uiEnter) * 44}px)`,
            borderRadius: 12,
            backgroundColor: COLORS.paper,
            color: COLORS.inkDark,
            border: `1px solid ${COLORS.paperBorder}`,
            boxShadow:
              '0 42px 96px rgba(0, 0, 0, 0.85), 0 0 0 1px rgba(255, 255, 255, 0.08)',
            overflow: 'visible',
            fontFamily: FONTS.sans,
          }}
        >
          <Sticker
            text="Prefix Trie + search_as_you_type"
            startFrame={142}
            rotate={-2.5}
            variant="vermilion"
            style={{ position: 'absolute', top: -38, right: 26 }}
          />
          <Sticker
            text="0-upvote safe!"
            startFrame={316}
            rotate={3.2}
            variant="dark"
            style={{ position: 'absolute', bottom: 48, right: -24 }}
          />
          {/* App Top Nav */}
          <div
            style={{
              height: 60,
              padding: '0 44px',
              borderBottom: `1px solid ${COLORS.paperBorder}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 4,
                  backgroundColor: COLORS.inkDark,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <circle cx="10.5" cy="10.5" r="5" stroke="#ffffff" strokeWidth="2.2" />
                  <path d="M14.5 14.5L19 19" stroke={COLORS.vermilionBright} strokeWidth="2.4" />
                </svg>
              </div>
              <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: '-0.02em' }}>
                Reddit Search
              </span>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 20,
                fontFamily: FONTS.mono,
                fontSize: 13,
                color: COLORS.mutedDark,
              }}
            >
              <span>121 indexed · 4 subreddits</span>
              <span
                style={{
                  padding: '5px 12px',
                  borderRadius: 4,
                  border: `1px solid ${COLORS.paperBorder}`,
                  color: COLORS.inkDark,
                }}
              >
                Dark
              </span>
              <span>API docs ↗</span>
            </div>
          </div>

          {/* Search Hero inside App */}
          <div
            style={{
              padding: '28px 44px 24px',
              borderBottom: `1px solid ${COLORS.paperBorder}`,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                marginBottom: 18,
              }}
            >
              <div
                style={{
                  fontSize: 34,
                  fontWeight: 500,
                  letterSpacing: '-0.03em',
                }}
              >
                Search indexed Reddit posts
              </div>
              <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.mutedDark }}>
                BM25 · log2p(score) · 7d decay
              </span>
            </div>

            {/* Search Input + Vermilion CTA + Live Dual Autocomplete Dropdown */}
            <div style={{ position: 'relative', display: 'flex', gap: 10 }}>
              <div
                style={{
                  flex: 1,
                  height: 48,
                  padding: '0 16px',
                  borderRadius: 4,
                  backgroundColor: COLORS.paperSurface,
                  border: `1.5px solid ${frame >= 92 && frame < 235 ? COLORS.vermilion : '#c8c8cf'}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  fontSize: 16,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={COLORS.mutedDark} strokeWidth="2">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <span style={{ color: searchText ? COLORS.inkDark : COLORS.mutedDark }}>
                  {searchText || 'Search titles and post bodies...'}
                </span>
                {frame >= 92 && frame < 214 && frame % 30 < 16 && (
                  <span
                    style={{
                      width: 2,
                      height: 20,
                      backgroundColor: COLORS.vermilion,
                      marginLeft: -8,
                    }}
                  />
                )}
              </div>

              <div
                style={{
                  height: 48,
                  padding: '0 24px',
                  borderRadius: 4,
                  backgroundColor: COLORS.vermilion,
                  color: COLORS.paper,
                  fontWeight: 500,
                  fontSize: 15,
                  display: 'flex',
                  alignItems: 'center',
                  transform: `scale(${searchBtnScale})`,
                }}
              >
                Search posts
              </div>

              {/* Dual-layer Autocomplete Dropdown */}
              {dropdownOpen && (
                <div
                  style={{
                    position: 'absolute',
                    top: 54,
                    left: 0,
                    right: 154,
                    backgroundColor: COLORS.paper,
                    border: '1px solid #c8c8cf',
                    borderRadius: 6,
                    boxShadow: '0 20px 44px rgba(17,17,17,0.18)',
                    zIndex: 30,
                    overflow: 'hidden',
                    opacity: dropdownProgress,
                    transform: `translateY(${(1 - dropdownProgress) * -10}px)`,
                  }}
                >
                  <div
                    style={{
                      padding: '8px 16px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: COLORS.mutedDark,
                      backgroundColor: COLORS.paperSurface,
                      borderBottom: `1px solid ${COLORS.paperBorder}`,
                      fontFamily: FONTS.mono,
                    }}
                  >
                    Popular searches · Prefix Trie
                  </div>
                  <div
                    style={{
                      padding: '12px 16px',
                      fontSize: 15,
                      fontWeight: 500,
                      backgroundColor: frame >= 198 ? '#fceae7' : COLORS.paper,
                      color: COLORS.inkDark,
                      borderBottom: `1px solid ${COLORS.paperBorder}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <span style={{ color: COLORS.vermilion }}>↗</span>
                    <span>distributed systems</span>
                  </div>
                  <div
                    style={{
                      padding: '8px 16px',
                      fontSize: 12,
                      fontWeight: 600,
                      color: COLORS.mutedDark,
                      backgroundColor: COLORS.paperSurface,
                      borderBottom: `1px solid ${COLORS.paperBorder}`,
                      fontFamily: FONTS.mono,
                    }}
                  >
                    Matching posts · Elasticsearch search_as_you_type
                  </div>
                  <div
                    style={{
                      padding: '11px 16px',
                      fontSize: 14,
                      color: COLORS.inkDark,
                      borderBottom: `1px solid ${COLORS.paperBorder}`,
                    }}
                  >
                    Understanding distributed systems consensus: Raft vs Paxos
                  </div>
                  <div style={{ padding: '11px 16px', fontSize: 14, color: COLORS.inkDark }}>
                    Distributed tracing with OpenTelemetry across HTTP pipelines
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Workspace Grid: Left Filter Rail + Right Ranked Ledger */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '270px 1fr',
              gap: 38,
              padding: '24px 44px',
            }}
          >
            {/* Left Sidebar */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 14,
                    fontWeight: 600,
                    marginBottom: 12,
                  }}
                >
                  <span>Subreddits</span>
                  {(progActive || javaActive) && (
                    <span style={{ color: COLORS.vermilion, fontSize: 13 }}>
                      Clear ({(progActive ? 1 : 0) + (javaActive ? 1 : 0)})
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {[
                    { name: 'r/programming', active: progActive },
                    { name: 'r/java', active: javaActive },
                    { name: 'r/springboot', active: false },
                    { name: 'r/elasticsearch', active: false },
                  ].map((chip) => (
                    <div
                      key={chip.name}
                      style={{
                        padding: '7px 11px',
                        borderRadius: 4,
                        fontFamily: FONTS.mono,
                        fontSize: 13,
                        fontWeight: chip.active ? 600 : 400,
                        backgroundColor: chip.active ? COLORS.vermilion : COLORS.paper,
                        color: chip.active ? COLORS.paper : COLORS.inkDark,
                        border: `1px solid ${chip.active ? COLORS.vermilion : '#c8c8cf'}`,
                      }}
                    >
                      {chip.name}
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ paddingTop: 18, borderTop: `1px solid ${COLORS.paperBorder}` }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>Sort order</div>
                <div
                  style={{
                    height: 40,
                    padding: '0 12px',
                    borderRadius: 4,
                    backgroundColor: COLORS.paperSurface,
                    border: '1px solid #c8c8cf',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: 13,
                  }}
                >
                  <span>Relevance (BM25 + recency)</span>
                  <span>▾</span>
                </div>
              </div>

              <div style={{ paddingTop: 18, borderTop: `1px solid ${COLORS.paperBorder}` }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>Index controls</div>
                <div style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: COLORS.inkDark }} />
                  <span>Live source: Public archive (free)</span>
                </div>
                <div style={{ fontFamily: FONTS.mono, fontSize: 12, color: COLORS.mutedDark }}>
                  121 indexed · 121 stored
                </div>
              </div>
            </div>

            {/* Right Results Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  paddingBottom: 10,
                  borderBottom: `1px solid ${COLORS.paperBorder}`,
                  fontSize: 14,
                  color: COLORS.mutedDark,
                }}
              >
                <span>
                  <strong style={{ color: COLORS.inkDark, fontFamily: FONTS.mono }}>
                    {javaActive ? '18' : progActive ? '11' : suggestionSelected ? '27' : '121'}
                  </strong>{' '}
                  results
                  {(progActive || javaActive) && (
                    <>
                      {' '}in{' '}
                      <strong style={{ color: COLORS.inkDark, fontFamily: FONTS.mono }}>
                        {[progActive && 'r/programming', javaActive && 'r/java'].filter(Boolean).join(', ')}
                      </strong>
                    </>
                  )}
                </span>
                <span style={{ fontFamily: FONTS.mono, fontSize: 13 }}>Page 1 of 2</span>
              </div>

              {RESULTS.map((post, idx) => {
                const cardDelay = suggestionSelected ? 216 + idx * 7 : 26 + idx * 6;
                const p = spring({
                  frame: frame - cardDelay,
                  fps,
                  config: SPRING_SNAPPY,
                });

                return (
                  <div
                    key={post.title}
                    style={{
                      padding: '18px 22px',
                      borderRadius: 6,
                      backgroundColor: COLORS.paperSurface,
                      border: `1px solid ${post.zeroProof && suggestionSelected ? COLORS.vermilion : COLORS.paperBorder}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 7,
                      opacity: Math.max(0.2, p),
                      transform: `translateY(${(1 - p) * 16}px)`,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        color: COLORS.mutedDark,
                      }}
                    >
                      <span>
                        <strong style={{ color: COLORS.vermilion }}>{post.sub}</strong> / {post.author} · {post.age}
                      </span>
                      <span>reddit.com ↗</span>
                    </div>
                    <div style={{ fontSize: 18, fontWeight: 600, letterSpacing: '-0.015em', color: COLORS.inkDark }}>
                      {post.title}
                    </div>
                    <div style={{ fontSize: 14, color: '#3f3f46', lineHeight: 1.45 }}>
                      {post.body}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        gap: 20,
                        paddingTop: 6,
                        fontFamily: FONTS.mono,
                        fontSize: 12,
                        color: COLORS.mutedDark,
                      }}
                    >
                      <span style={{ color: COLORS.inkDark }}>
                        <span style={{ color: COLORS.vermilion }}>↑</span> {post.upvotes} upvotes
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 0 1-2.555-.337A5.972 5.972 0 0 1 5.41 18.09c-.437-.099-.9-.12-1.348-.1h-.116a.8.8 0 0 1-.734-1.218A5.961 5.961 0 0 0 4.5 15.06a7.485 7.485 0 0 1-.5-3.06C4 7.444 8.03 3.75 13 3.75s9 3.694 9 8.25Z" />
                        </svg>
                        {post.comments} comments
                      </span>
                      {post.zeroProof && (
                        <span
                          style={{
                            marginLeft: 'auto',
                            color: COLORS.vermilion,
                            fontWeight: 600,
                          }}
                        >
                          ✓ log2p zero-score safe
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Curved Bezier Arc Cursor */}
        <Cursor waypoints={waypoints} opacity={cursorOpacity} />
      </Camera>
    </AbsoluteFill>
  );
};
