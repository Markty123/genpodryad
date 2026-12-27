import type { ReactNode } from 'react';

interface PartnersSectionProps {
  eyebrow: string;
  heading: ReactNode;
}

/**
 * Displays the six client/partner brands in a responsive 2x3 (mobile) / 3x2 (desktop) grid
 * using crisp inline vector marks so they stay sharp on every screen without external image assets.
 */
export function PartnersSection({ eyebrow, heading }: PartnersSectionProps) {
  return (
    <section className="off" aria-label={eyebrow}>
      <div className="w">
        <p className="eb rv">{eyebrow}</p>
        <h2 className="rv">{heading}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-5 mt-[28px]">
          {/* BI GROUP */}
          <div
            className="rv flex items-center justify-center h-[104px] sm:h-[126px] rounded-[6px] bg-[#1a1f4b] border border-[#1a1f4b] px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c9a24b] hover:shadow-[0_12px_28px_rgba(10,9,8,.16)]"
            style={{ ['--d' as string]: '0s' }}
          >
            <svg viewBox="0 0 176 52" className="w-full max-w-[152px] sm:max-w-[178px] h-auto" role="img" aria-label="BI Group">
              <circle cx="26" cy="26" r="22" fill="#ffffff" />
              <text
                x="26"
                y="33.5"
                textAnchor="middle"
                fill="#1a1f4b"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="21"
                fontWeight="800"
                letterSpacing="-0.5"
              >
                BI
              </text>
              <text
                x="60"
                y="34.5"
                fill="#ffffff"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="25"
                fontWeight="700"
                letterSpacing="3.2"
              >
                GROUP
              </text>
            </svg>
          </div>

          {/* QAZAQ STROY */}
          <div
            className="rv flex items-center justify-center h-[104px] sm:h-[126px] rounded-[6px] bg-white border border-[#e3dccf] px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c9a24b] hover:shadow-[0_12px_28px_rgba(10,9,8,.10)]"
            style={{ ['--d' as string]: '.06s' }}
          >
            <svg viewBox="0 0 162 56" className="w-full max-w-[138px] sm:max-w-[162px] h-auto" role="img" aria-label="Qazaq Stroy">
              <g fill="none" stroke="#1d5aa6" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M29 9A19 19 0 1 0 48 28" />
                <path d="M25 21h8v14" />
                <path d="M35 19a6 6 0 0 1 0 12h-4" />
                <path d="M16 28h6a5 5 0 1 0-5-5" />
              </g>
              <text
                x="62"
                y="25"
                fill="#1d3d6f"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="20"
                fontWeight="800"
                letterSpacing="1.6"
              >
                QAZAQ
              </text>
              <text
                x="62"
                y="46"
                fill="#1d3d6f"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="20"
                fontWeight="800"
                letterSpacing="1.8"
              >
                STROY
              </text>
            </svg>
          </div>

          {/* Exclusive QURYLYS */}
          <div
            className="rv flex items-center justify-center h-[104px] sm:h-[126px] rounded-[6px] bg-white border border-[#e3dccf] px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c9a24b] hover:shadow-[0_12px_28px_rgba(10,9,8,.10)]"
            style={{ ['--d' as string]: '.12s' }}
          >
            <svg viewBox="30 2 120 76" className="w-full max-w-[116px] sm:max-w-[132px] h-auto" role="img" aria-label="Exclusive Qurylys">
              <g fill="#0c6b45">
                <polygon points="62,6 112,6 105,15 62,15" />
                <polygon points="62,19 102,19 95,28 62,28" />
                <polygon points="62,32 98,32 108,41 62,41" />
                <polygon points="103,6 117,6 117,41 103,28" opacity="0.22" />
              </g>
              <text
                x="90"
                y="58"
                textAnchor="middle"
                fill="#0c6b45"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="19"
                fontWeight="800"
                letterSpacing="0.3"
              >
                Exclusive
              </text>
              <text
                x="90"
                y="73"
                textAnchor="middle"
                fill="#0c6b45"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="11.5"
                fontWeight="700"
                letterSpacing="3.4"
              >
                QURYLYS
              </text>
            </svg>
          </div>

          {/* HALYK BANK */}
          <div
            className="rv flex items-center justify-center h-[104px] sm:h-[126px] rounded-[6px] bg-white border border-[#e3dccf] px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c9a24b] hover:shadow-[0_12px_28px_rgba(10,9,8,.10)]"
            style={{ ['--d' as string]: '.18s' }}
          >
            <svg viewBox="0 0 158 58" className="w-full max-w-[138px] sm:max-w-[162px] h-auto" role="img" aria-label="Halyk Bank">
              <g transform="translate(6,4)">
                <rect x="11" y="11" width="28" height="28" rx="4" fill="#d9a528" transform="rotate(45 25 25)" />
                <rect x="12" y="12" width="26" height="26" rx="4" fill="none" stroke="#007c4f" strokeWidth="3.5" />
                <circle cx="25" cy="25" r="7.5" fill="#007c4f" />
                <circle cx="25" cy="25" r="3.5" fill="#ffffff" />
              </g>
              <text
                x="64"
                y="26"
                fill="#007c4f"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="22"
                fontWeight="800"
                letterSpacing="1.2"
              >
                HALYK
              </text>
              <text
                x="64"
                y="47"
                fill="#007c4f"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="22"
                fontWeight="800"
                letterSpacing="1.8"
              >
                BANK
              </text>
            </svg>
          </div>

          {/* VERUM CONSTRUCTION */}
          <div
            className="rv flex items-center justify-center h-[104px] sm:h-[126px] rounded-[6px] bg-white border border-[#e3dccf] px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c9a24b] hover:shadow-[0_12px_28px_rgba(10,9,8,.10)]"
            style={{ ['--d' as string]: '.24s' }}
          >
            <svg viewBox="0 4 176 48" className="w-full max-w-[148px] sm:max-w-[180px] h-auto" role="img" aria-label="Verum Construction">
              <g fill="#1c2f7a">
                <polygon points="8,46 8,10 22,20 22,46" />
                <polygon points="26,46 26,18 36,24 36,46" opacity="0.82" />
                <polygon points="40,46 40,28 49,33 49,46" opacity="0.65" />
                <line x1="12" y1="22" x2="12" y2="42" stroke="#ffffff" strokeWidth="1.6" />
                <line x1="17" y1="25" x2="17" y2="42" stroke="#ffffff" strokeWidth="1.6" />
              </g>
              <rect x="6" y="45" width="164" height="2" fill="#8b6f38" />
              <text
                x="58"
                y="31"
                fill="#7a6234"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="26"
                fontWeight="800"
                letterSpacing="2.2"
              >
                VERUM
              </text>
              <text
                x="59"
                y="41.5"
                fill="#1c2f7a"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="8.8"
                fontWeight="700"
                letterSpacing="2.6"
              >
                CONSTRUCTION
              </text>
            </svg>
          </div>

          {/* QAMQOR GROUP */}
          <div
            className="rv flex items-center justify-center h-[104px] sm:h-[126px] rounded-[6px] bg-[#1d2233] border border-[#1d2233] px-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#c9a24b] hover:shadow-[0_12px_28px_rgba(10,9,8,.16)]"
            style={{ ['--d' as string]: '.3s' }}
          >
            <svg viewBox="30 2 120 84" className="w-full max-w-[116px] sm:max-w-[132px] h-auto" role="img" aria-label="Qamqor Group">
              <g fill="none" stroke="#ffffff" strokeWidth="2.2">
                <circle cx="90" cy="27" r="21" />
                <circle cx="90" cy="27" r="14" strokeDasharray="5 3" />
                <circle cx="90" cy="27" r="7" />
                <path d="M90 6v7M90 41v7M69 27h7M104 27h7M75 12l5 5M100 37l5 5M105 12l-5 5M80 37l-5 5" />
                <path d="M101 38l11 11" strokeWidth="3.5" strokeLinecap="round" />
              </g>
              <text
                x="90"
                y="67"
                textAnchor="middle"
                fill="#ffffff"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="19"
                fontWeight="800"
                letterSpacing="2.4"
              >
                QAMQOR
              </text>
              <text
                x="90"
                y="80"
                textAnchor="middle"
                fill="#cfd4e2"
                fontFamily="Manrope, Arial, sans-serif"
                fontSize="9"
                fontWeight="600"
                letterSpacing="4.2"
              >
                — GROUP —
              </text>
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}
