import { Link } from "@inertiajs/react";

export default function GuestLayout({ children, wide = false }) {
  return (
    <div className="relative flex min-h-[100dvh] flex-col justify-between overflow-x-hidden bg-[#E6F7F4] font-sans text-slate-900 antialiased selection:bg-emerald-600 selection:text-white">
      {/* Enhanced Clinical Healthcare Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 58% 54% at 50% 48%, rgba(255,255,255,0.96) 0%, rgba(236,253,245,0.72) 52%, rgba(167,243,208,0.34) 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(circle at 92% 14%, rgba(13,148,136,0.16) 0%, transparent 45%), radial-gradient(circle at 8% 88%, rgba(5,150,105,0.16) 0%, transparent 48%), radial-gradient(circle at 86% 86%, rgba(13,148,136,0.18) 0%, transparent 46%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(13,148,136,0.095) 1px, transparent 1px), linear-gradient(to bottom, rgba(13,148,136,0.095) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />
        <svg
          className="h-full w-full"
          fill="none"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1440 900"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="crossLightGrad" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
              <stop offset="100%" stopColor="rgba(204,251,241,0.58)" />
            </linearGradient>
            <linearGradient id="crossTealGrad" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="rgba(13,148,136,0.16)" />
              <stop offset="100%" stopColor="rgba(5,150,105,0.07)" />
            </linearGradient>
            <radialGradient cx="35%" cy="30%" id="orbGrad" r="70%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
              <stop offset="65%" stopColor="rgba(204,251,241,0.62)" />
              <stop offset="100%" stopColor="rgba(13,148,136,0.22)" />
            </radialGradient>
          </defs>

          {/* Top-left subtle hollow cross */}
          <path
            d="M342 84h28v28h28v28h-28v28h-28v-28h-28v-28h28V84Z"
            fill="rgba(255,255,255,0.32)"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="3"
          />

          {/* Left upper prominent frosted cross */}
          <path
            d="M110 175h44v44h44v44h-44v44h-44v-44H66v-44h44v-44Z"
            fill="url(#crossLightGrad)"
            stroke="rgba(13,148,136,0.24)"
            strokeWidth="2"
          />

          {/* Left lower large teal-gradient cross */}
          <path
            d="M210 535h60v60h60v60h-60v60h-60v-60h-60v-60h60v-60Z"
            fill="url(#crossTealGrad)"
            stroke="rgba(13,148,136,0.24)"
            strokeWidth="2"
          />

          {/* Far bottom-left edge cross */}
          <path
            d="M-24 685h56v56h56v56h-56v56h-56v-56h-56v-56h56v-56Z"
            fill="url(#crossLightGrad)"
            stroke="rgba(5,150,105,0.2)"
            strokeWidth="2"
          />

          {/* Top-right frosted cross */}
          <path
            d="M1220 105h54v54h54v54h-54v54h-54v-54h-54v-54h54v-54Z"
            fill="url(#crossLightGrad)"
            stroke="rgba(13,148,136,0.24)"
            strokeWidth="2"
          />

          {/* Right lower large dimensional cross */}
          <path
            d="M1140 500h74v74h74v74h-74v74h-74v-74h-74v-74h74v-74Z"
            fill="url(#crossLightGrad)"
            stroke="rgba(13,148,136,0.24)"
            strokeWidth="2"
          />

          {/* Far bottom-right teal-gradient cross */}
          <path
            d="M1345 680h50v50h50v50h-50v50h-50v-50h-50v-50h50v-50Z"
            fill="url(#crossTealGrad)"
            stroke="rgba(5,150,105,0.22)"
            strokeWidth="2"
          />

          {/* Bottom-right hollow outline cross */}
          <path
            d="M998 725h34v34h34v34h-34v34h-34v-34h-34v-34h34v-34Z"
            fill="rgba(255,255,255,0.28)"
            stroke="rgba(255,255,255,0.9)"
            strokeWidth="3"
          />

          {/* Soft shaded spherical accents */}
          <circle
            cx="265"
            cy="225"
            fill="url(#orbGrad)"
            r="16"
            stroke="rgba(13,148,136,0.18)"
            strokeWidth="1.25"
          />
          <circle
            cx="148"
            cy="440"
            fill="url(#orbGrad)"
            r="24"
            stroke="rgba(5,150,105,0.16)"
            strokeWidth="1.25"
          />
          <circle
            cx="1285"
            cy="365"
            fill="url(#orbGrad)"
            r="22"
            stroke="rgba(13,148,136,0.18)"
            strokeWidth="1.25"
          />
          <circle
            cx="1085"
            cy="215"
            fill="url(#orbGrad)"
            r="14"
            stroke="rgba(5,150,105,0.16)"
            strokeWidth="1.25"
          />
          <circle
            cx="320"
            cy="790"
            fill="url(#orbGrad)"
            r="12"
            stroke="rgba(13,148,136,0.16)"
            strokeWidth="1.25"
          />
          <circle
            cx="935"
            cy="155"
            fill="rgba(255,255,255,0.65)"
            r="8"
            stroke="rgba(13,148,136,0.18)"
            strokeWidth="1.25"
          />
        </svg>
      </div>

      {/* Edge-aligned Institutional Header */}
      <header className="relative z-10 flex w-full items-center justify-between px-6 pt-5 sm:px-8 sm:pt-6 [@media(max-height:500px)]:pt-3">
        <Link className="inline-flex items-center gap-3" href="/">
          <img
            alt="Logo RS Jiwa Tampan"
            className="h-10 w-auto object-contain"
            height="40"
            src="/images/logo-vertikal-rsj.png"
            width="140"
          />
        </Link>
      </header>

      {/* Centered Auth Canvas */}
      <main className="relative z-10 flex w-full flex-1 items-center justify-center px-4 py-8 [@media(max-height:500px)]:py-3">
        <div className={`w-full ${wide ? "max-w-4xl" : "max-w-[440px]"}`}>
          {children}
        </div>
      </main>

      {/* Institutional Footer */}
      <footer className="relative z-10 w-full px-4 pb-6 text-center text-xs text-slate-600 [@media(max-height:500px)]:pb-3">
        <p>
          &copy; {new Date().getFullYear()} Pemerintah Provinsi Riau · Rumah
          Sakit Jiwa Tampan · Sistem SI-BLUD
        </p>
      </footer>
    </div>
  );
}
