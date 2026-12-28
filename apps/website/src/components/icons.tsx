import type { ComponentProps } from "react"

// lucide-react v1 dropped brand icons; these are the original lucide paths.
type IconProps = ComponentProps<"svg">

const base = {
  xmlns: "http://www.w3.org/2000/svg",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const

export function FigmaIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M5 5.5A3.5 3.5 0 0 1 8.5 2H12v7H8.5A3.5 3.5 0 0 1 5 5.5z" />
      <path d="M12 2h3.5a3.5 3.5 0 1 1 0 7H12V2z" />
      <path d="M12 12.5a3.5 3.5 0 1 1 7 0 3.5 3.5 0 1 1-7 0z" />
      <path d="M5 19.5A3.5 3.5 0 0 1 8.5 16H12v3.5a3.5 3.5 0 1 1-7 0z" />
      <path d="M5 12.5A3.5 3.5 0 0 1 8.5 9H12v7H8.5A3.5 3.5 0 0 1 5 12.5z" />
    </svg>
  )
}

export function GitHubIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  )
}

export function LogoMark(props: IconProps) {
  return (
    <svg viewBox="0 0 26 26" fill="currentColor" aria-hidden {...props}>
      <path d="M16.2745 1.99997C20.2163 1.99997 23.4117 5.19543 23.4117 9.13723C23.4117 12.8787 20.5327 15.9473 16.8693 16.2495V13.8954C16.8693 10.5008 19.2408 9.13844 21.0327 9.13839C18.4049 9.13831 16.2745 7.00745 16.2745 4.37906C16.2745 7.0075 14.1442 9.13839 11.5163 9.13839C14.1435 9.13839 16.2734 11.2679 16.2745 13.8954V16.2745C16.2745 20.2163 13.079 23.4117 9.13723 23.4117C5.1955 23.4117 1.99998 20.2162 1.99998 16.2745C1.99998 12.533 4.879 9.46392 8.54246 9.16162V11.5163C8.54246 15.259 6.17125 16.2756 4.37906 16.2756C7.00623 16.2756 9.1361 18.4052 9.13723 21.0327C9.13837 18.4052 11.2683 16.2757 13.8954 16.2756C11.2676 16.2756 9.13723 14.1447 9.13723 11.5163V9.132C9.14006 5.19266 12.3345 2.00005 16.2745 1.99997Z" />
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="flex items-center gap-1 text-xl font-semibold tracking-tight">
        <LogoMark className="size-6" />
        Shadgentic
      </span>
    </span>
  )
}
