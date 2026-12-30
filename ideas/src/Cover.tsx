import { BookOpen, Globe2, LibraryBig } from 'lucide-react'
export function Cover({ slug }: { slug: string }) {
  const Extra =
    slug === 'geosports' ? Globe2 : slug === 'llm-wiki' ? LibraryBig : BookOpen
  return (
    <div className="cover" aria-hidden="true">
      <svg
        viewBox="0 0 340 114"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M40 73h8m-4-4v8m211-53h6m-3-3v6M89 23h6m-3-3v6m167 57h9m-4-4v8"
          opacity=".55"
        />
        {slug === 'hackertube' ? (
          <g transform="translate(170 57) rotate(-7)">
            <g strokeWidth="1.2" opacity=".5">
              <path d="M-118 2h28m-13 6h17m151 8h34m-23 6h13M-103-31h15" />
              <circle r="2" cx="89" cy="-14" />
            </g>
            <rect
              x="-26"
              y="-31"
              width="87"
              height="58"
              rx="7"
              fill="var(--wash)"
              transform="rotate(17)"
            />
            <rect
              x="-38"
              y="-34"
              width="89"
              height="61"
              rx="7"
              fill="white"
              transform="rotate(9)"
            />
            <rect x="-55" y="-32" width="93" height="65" rx="7" fill="white" />
            <rect
              x="-50"
              y="-27"
              width="83"
              height="45"
              rx="4"
              fill="var(--wash)"
              stroke="none"
            />
            <circle cx="-8" cy="-5" r="14" fill="currentColor" />
            <path d="M-11-11l9 6-9 6Z" fill="white" stroke="white" />
            <path d="M-47 25H29" opacity=".35" />
            <path d="M-47 25h29" strokeWidth="2.2" />
            <circle cx="-21" cy="25" r="2.5" fill="currentColor" />
            <path d="M-70-26l-5-5m4 12h-9m17-14-1-7" strokeWidth="2.4" />
          </g>
        ) : slug === 'genaipi' ? (
          <g>
            <path
              d="M82 52h58m54 14h61m-142-14V31h27m70 35v21h31"
              strokeDasharray="3 4"
            />
            <g transform="translate(169 57) rotate(6)">
              <rect
                x="-31"
                y="-35"
                width="61"
                height="76"
                rx="6"
                fill="currentColor"
                opacity=".25"
              />
              <rect
                x="-35"
                y="-39"
                width="61"
                height="76"
                rx="6"
                fill="white"
              />
              <rect
                x="-19"
                y="-44"
                width="29"
                height="10"
                rx="4"
                fill="currentColor"
              />
              {[-18, 0, 18].map((y) => (
                <g key={y} transform={'translate(0 ' + y + ')'}>
                  <rect
                    x="-24"
                    y="-4"
                    width="9"
                    height="9"
                    rx="2"
                    fill="var(--wash)"
                  />
                  <path d="M-8-1h22M-8 4H6" opacity=".7" />
                  <path d="m-23-1 3 3 7-8" />
                </g>
              ))}
            </g>
            <circle cx="91" cy="52" r="13" fill="white" />
            <circle cx="91" cy="49" r="3" />
            <path d="M85 58q6-9 12 0" />
            <rect
              x="232"
              y="51"
              width="29"
              height="29"
              rx="8"
              fill="currentColor"
            />
            <path d="m240 65 5 5 9-10" stroke="white" strokeWidth="2.6" />
            <circle cx="113" cy="31" r="3" fill="white" />
            <circle cx="210" cy="87" r="3" fill="white" />
            <path d="m205 34 7-6m-12 1 1-8m9 19 8-1" strokeWidth="2.4" />
          </g>
        ) : slug === 'fly-pieter' ? (
          <g>
            <path
              d="M-5 94Q71 107 152 61M-5 102Q71 118 152 71"
              strokeDasharray="6 5"
              opacity=".65"
            />
            <path
              d="M61 52h59q-1-9-12-8c-2-16-26-19-30-3q-15-3-17 11Zm163 37h66q0-10-13-10c-6-18-28-17-32-1q-15-3-21 11Z"
              opacity=".48"
              fill="white"
            />
            <g transform="translate(175 58) rotate(-23)">
              <path
                d="M-53 0-66-24h13l20 16H42Q80 1 44 9H-45L-63 5Z"
                fill="white"
              />
              <path
                d="M14-8-19-39h-15l16 31ZM-4 3l-39 33h19L20 4"
                fill="var(--wash)"
              />
              <path
                d="M-53 0-66-24h13l20 16-11 1ZM-4 3l-39 33h15L11 3Z"
                fill="currentColor"
              />
              <path
                d="M35-8l5 6h14M-28-2h1m7 0h1m7 0h1m7 0h1m7 0h1m7 0h1m7 0h1"
                strokeWidth="2.6"
              />
            </g>
          </g>
        ) : (
          <Extra x="138" y="25" width="64" height="64" strokeWidth="1.2" />
        )}
      </svg>
    </div>
  )
}
