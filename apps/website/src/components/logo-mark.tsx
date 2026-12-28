// The Shadgentic logo mark (the symbol, without the wordmark), from the Shadgentic Figma library
// ("_Logo Mark"; the export is public/logo-mark.svg). Drawn in the current text color, so it follows
// light and dark themes. Used by Studio and the Figma plugin's panel.

/** `decorative`: next to the name, so assistive technology skips the mark. */
export function LogoMark({ className, decorative = false }: { className?: string; decorative?: boolean }) {
  return (
    <svg viewBox="0 0 34 34" fill="none" className={className} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": "Shadgentic" })}>
      <path d="M21.6429 2.6449C26.7975 2.6449 30.9762 6.82357 30.9762 11.9782C30.9762 16.8709 27.2114 20.8836 22.4206 21.2789V18.2005C22.4206 13.7614 25.5219 11.9798 27.8651 11.9798C24.4287 11.9796 21.6429 9.19314 21.6429 5.75601C21.6429 9.19321 18.8571 11.9798 15.4206 11.9798C18.8562 11.9798 21.6414 14.7645 21.6429 18.2005V21.3116C21.6429 26.4662 17.4642 30.6449 12.3095 30.6449C7.15496 30.6448 2.9762 26.4662 2.9762 21.3116C2.9762 16.4189 6.74108 12.4054 11.5318 12.0101V15.0893C11.5318 19.9836 8.43093 21.3131 6.08731 21.3131C9.52283 21.3131 12.308 24.0979 12.3095 27.5338C12.311 24.0979 15.0963 21.3132 18.5318 21.3131C15.0954 21.313 12.3095 18.5265 12.3095 15.0893V11.9714C12.3132 6.81994 16.4906 2.645 21.6429 2.6449Z" fill="currentColor" />
    </svg>
  )
}
