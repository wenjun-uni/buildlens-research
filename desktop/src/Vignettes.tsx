const ivory = '#fffefe'

function Reel({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(-6) scale(.94 1)`}>
      <circle cx="4" cy=".8" r="22" fill="currentColor" />
      <path d="M9-20Q28-12 23 9" stroke={ivory} strokeWidth=".9" />
      <circle r="22" fill={ivory} />
      <circle r="19.6" fill="#d2ebda" strokeWidth=".95" />
      <path
        d="M-18-5Q-14-18 0-18M-14-10Q-9-17 2-17"
        stroke={ivory}
        strokeWidth="1.7"
      />
      {[0, 72, 144, 216, 288].map((angle) => (
        <g transform={`rotate(${turn + angle})`} key={angle}>
          <circle cy="-12.2" r="4.95" fill="currentColor" />
          <path d="M-3.9-11Q-2.8-7.2 1.4-8.3" stroke={ivory} strokeWidth=".9" />
        </g>
      ))}
      <circle r="4.2" fill={ivory} strokeWidth="1.15" />
      <circle r="1.5" fill="currentColor" />
      <path
        d="M-16 11l-1 1m3 1-1 1m3 .5-1 1.3m3 .2-1 1.2m3-.1-1 1.3m3-.5-.8 1.2M14 12l1.1 1.1m.2-3.2 1.4 1.1m-.4-3.2 1.4.7"
        strokeWidth=".74"
      />
    </g>
  )
}

function Projector() {
  return (
    <g>
      <path
        fill="#bcd9ff"
        fillOpacity=".65"
        stroke="none"
        d="M116 63L159 43V96L116 82Z"
      />
      <path d="M130 62l19-8m-13 17 20-1m-25 10 18 7" strokeWidth=".86" />
      <path
        d="M15 118h40m-23 3h17m7-5 44-5m-14 4 33-3m-20 4 16-1"
        strokeWidth=".9"
      />
      <path
        d="M36 94l-7 21 10-1 10-18m31-6 6 20 10-1-6-19"
        fill="currentColor"
      />
      <path d="M34 110l2-5m52-1 1 3" stroke={ivory} strokeWidth="1.3" />
      <path d="M32 53l56-6 13 4v44l-66 8-11-6z" fill="#a6caff" />
      <path d="M91 55l10-4v44l-11 5Z" fill="currentColor" />
      <path
        d="M94 60l5-3m-5 6 5-3m-5 7 5-3m-5 7 5-3m-5 8 5-3m-5 7 5-3m-5 7 5-3m-5 7 5-3m-5 7 5-3m-5 7 5-3"
        stroke={ivory}
        strokeWidth=".8"
      />
      <path
        d="M29 58l57-6q5-.5 5 4v40q0 4-4 4.6l-58 6.2q-5 .4-5-4V64q0-5 5-6Z"
        fill={ivory}
      />
      <path
        d="M24.6 90l66-7.3v14q0 3-4 3.4L29 106q-4 .4-4-3Z"
        fill="#bedaff"
        strokeWidth="1"
      />
      <path
        d="M28 64l21-2m11-1 26-3M28 66l12-1m35-4 11-1M27 104l16-2m18-2 26-3"
        strokeWidth=".88"
      />
      <path
        d="M34 73l-2 9m6-9-2 9m6-10-2 9m6-9-2 9m6-10-2 9m6-10-2 9"
        strokeWidth="2.1"
      />
      <circle cx="72" cy="73" r="9" fill="currentColor" />
      <circle cx="70" cy="72" r="7.6" fill="#e7f2ff" />
      <path d="M66 76l8-8M68 77l6-6" strokeWidth="1.25" />
      <circle cx="34" cy="96.5" r="3.5" fill={ivory} />
      <circle cx="45" cy="95.2" r="3.5" fill="currentColor" />
      <path d="M64 91l18-2m-18 5 18-2" strokeWidth="1.5" />
      <path d="M98 65l14-2v19l-14 2q-5-10 0-19Z" fill="#d9eaff" />
      <path d="M103 66l-1 14m3-14-1 14m3-14-1 14" strokeWidth=".85" />
      <path d="M110 63l10-4v26l-11-3q-5-10 1-19Z" fill="currentColor" />
      <path
        d="M110 67l6-2m-7 5 5-1m-5 5h4m-4 3 5 1m-4 2 5 1"
        stroke={ivory}
        strokeWidth=".88"
      />
      <ellipse cx="120" cy="72" rx="6.8" ry="13" fill={ivory} />
      <ellipse cx="120.4" cy="72" rx="4.1" ry="10.5" fill="currentColor" />
      <path d="M119 67q-1 2-.6 6" stroke={ivory} strokeWidth="1.7" />
      <path d="M22 38l1 24m80-33-4 23" strokeWidth="2.1" />
      <Reel x={42} y={36} turn={7} />
      <Reel x={85} y={29} turn={-12} />
      <path d="M114 20l3-7m3 13 8-3M13 51l-6-1m9-7-4-4" strokeWidth="1.4" />
      <path
        d="M134 26q0 8 7 8-7 1-7 8-1-7-7-8 6 0 7-8Z"
        fill="#bcdcff"
        strokeWidth="1.15"
      />
    </g>
  )
}

function Parcel() {
  return (
    <g>
      <path
        d="M14 99l39 14m-17-3 27 10m-15-2 15 5m32-3 20-9m-5 5 15-7m-7 0 13-6"
        strokeWidth=".86"
      />
      <path d="M31 52l45-19 52 14 1 43-43 26-54-23Z" fill="currentColor" />
      <path d="M33 54l40-19 3 24-36 8Z" fill="#ffb067" strokeWidth=".95" />
      <path
        d="M79 38l45 12m-44-9 39 11m-38-8 35 10m-35-7 29 8m-28-5 21 6m-21-3 16 4"
        stroke="#ffbe83"
        strokeWidth=".94"
      />
      <path
        d="M31 52 12 36l44-19 20 16ZM76 33l16-18 52 14-16 18Z"
        fill="#fff3db"
      />
      <path
        d="M18 36l37-16m-28 15 17-8m50-9 42 12m-39-8 23 6"
        strokeWidth=".94"
      />
      <path d="M79 30l12-13 7 2-15 14Z" fill="#ffc27a" stroke="none" />
      <path d="M31 52l55 17v49L32 94Z" fill="#ffe1b9" />
      <path d="M86 69l42-22v47l-42 24Z" fill="#ffb970" />
      <path
        d="M32 75l54 17V70L32 53Z"
        fill="currentColor"
        fillOpacity=".2"
        stroke="none"
      />
      <path
        d="M90 71v41m3-43v42m3-44v42m3-44v40m3-41v40m3-41v39m3-41v40m3-42v38m3-39v38m3-40v39m3-41v39m3-41v40"
        strokeWidth=".82"
      />
      <path
        d="M34 81v10l16 7m-14-7 8 3m16 8 22 10V84M67 108l14 6"
        strokeWidth=".94"
      />
      <path d="M31 52 86 69 67 87 12 67Z" fill={ivory} />
      <path
        d="M16 67l50 18 15-14M23 67l29 10m7-2 8 3m-7-6 13 5"
        strokeWidth=".9"
      />
      <path d="M86 69l42-22 18 15-40 24Z" fill="#fff0d8" />
      <path
        d="M94 73l12 10 37-21m-34 16 22-13m-14 6 9-5M91 70l31-16"
        strokeWidth=".93"
      />
      <path d="M46 87l10 4v9l-10-4Zm2 4v4m3-3v4m3-2v3" strokeWidth="1" />
      <path
        d="M82 67q5 0 9 10t15 13q10 2 9-5t-8-3"
        stroke={ivory}
        strokeWidth="3.4"
      />
      <path d="M82 67q5 0 9 10t15 13q10 2 9-5t-8-3" strokeWidth="1.15" />
      <g transform="rotate(-26 111 91)">
        <path d="M106 81h10l7 8v22h-24V89Z" fill={ivory} />
        <circle cx="111" cy="88" r="2.1" />
        <path d="M104 96h14m-14 4h9m-10 5h16" strokeWidth="1.2" />
        <path d="M108 85q3 4 5 4" strokeWidth="1.35" />
      </g>
      <path
        d="M76 8v10m-10 2-4-7m19 10 4-7M25 24l-6-3M136 77l8 2m-7 4 5 6"
        strokeWidth="1.48"
      />
      <path
        d="M25 10q.5 7 7 7-7 1-7 8-1-7-7-8 7-.5 7-7Zm102 0q0 5 5 5-5 1-5 6-1-5-5-6 5 0 5-5Z"
        fill="#ffc888"
        strokeWidth="1.1"
      />
    </g>
  )
}

function Books() {
  return (
    <g>
      <path
        d="M17 105l35 9m-15-1 29 7m-7 1 14 3m12-2 31-8m-14 6 29-8m-17 0 27-7"
        strokeWidth=".92"
      />
      <path
        d="M33 81l53-19 49 15 1 20-58 22-53-17q-7-11 1-19Z"
        fill="currentColor"
      />
      <path d="M76 100l60-23q-5 9-.5 18l-59 21q-5-8-.5-16Z" fill={ivory} />
      <path
        d="M77 103l51-20m-32 15 35-13m-52 22 29-10m-28 14 51-19m-19 5 19-7M78 114l19-7"
        strokeWidth=".95"
      />
      <path
        d="M27 86l43 14m-45-11 14 5m13 3 17 6m-41-4 44 15m-16-8 14 5M32 91q-2 3-1 8m3-7q-2 3-1 8m30 0q-2 2-1 8m4-7q-2 3-1 8"
        stroke="#cbfff5"
        strokeWidth="1.08"
      />
      <path
        d="M33 65L92 49 131 65l2 13-54 22-49-15q-6-12 3-20Z"
        fill="#95e1d8"
      />
      <path d="M32 68l44 13q-4 7 1 16L31 83q-5-6 1-15Z" fill={ivory} />
      <path
        d="M32 72l38 11m-37-8 17 5m-18-2 38 11m-13-7 14 4m-38-5 40 13m-13-7 11 4"
        strokeWidth=".9"
      />
      <path
        d="M82 82l46-16m-46 20 47-17m-46 21 46-18m-45 21 43-17"
        strokeWidth="1.03"
      />
      <path
        d="M10 58l37-30 33 6 26-13 43 31-22 10-43 25q-6 2-10 0L31 74Z"
        fill="currentColor"
      />
      <path
        d="M13 55l4-9 32-21 30 14 22-12 41 13 4 13Q105 58 84 83q-4 3-10 0Q54 67 13 55Z"
        fill="#ddfcf6"
      />
      <path
        d="M16 48q36 9 58 30m-58-27q41 12 59 30m66-38Q107 50 84 77m59-30q-31 5-57 32m58-29Q128 53 117 59M21 55l23 9"
        strokeWidth=".97"
      />
      <path d="M79 78Q52 49 15 44L44 17q23 2 37 18Z" fill={ivory} />
      <path d="M79 78q20-31 65-39l-31-25q-24 5-32 21Z" fill="#e2fff7" />
      <path d="M80 78C67 56 53 36 37 29L56 10q17 6 25 25Z" fill="#d1f8ed" />
      <path d="M80 78C92 50 118 39 136 32l-23-18Q90 19 81 35Z" fill={ivory} />
      <path d="M112 14l-2 13 16-2Z" fill="#aab4ef" />
      <path
        d="M55 17q13 8 20 18M52 20q11 6 21 19m-24-16q17 12 24 23M46 27q14 7 23 22M43 30q13 9 15 15M30 42q14 4 22 9m-18-13 14 6"
        strokeWidth=".98"
      />
      <path
        d="M87 37q8-12 17-14M87 41q7-10 16-13M86 46q12-13 21-15M86 50q9-10 21-15m-19 19q11-13 26-17M89 58q13-15 28-18"
        strokeWidth=".95"
      />
      <path
        d="M116 46c5-3 9-6 13-6l8 11q4 7 2 23l-8-4-6 9q2-17-1-22Z"
        fill="currentColor"
      />
      <path d="M122 46l9 10q2 3 1 11" stroke={ivory} strokeWidth=".95" />
      <path d="M28 15l4 8m-14 4 9 3m103-14 6-6m3 14 8-3" strokeWidth="1.45" />
      <path
        d="M91 5q0 7 6 7-6 1-6 8-1-7-7-8 7 0 7-7ZM14 71q.5 5 5 5-5 .5-5 6-.5-5-5-6 5 0 5-5Z"
        fill="#c5cbf6"
        strokeWidth="1.2"
      />
    </g>
  )
}

export function Vignette({ i }: { i: number }) {
  return (
    <svg
      viewBox="0 0 160 130"
      aria-hidden="true"
      focusable="false"
      color={['#236952', '#c75b18', '#5058a0'][i]}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    >
      {i === 0 ? <Projector /> : i === 1 ? <Parcel /> : <Books />}
    </svg>
  )
}
