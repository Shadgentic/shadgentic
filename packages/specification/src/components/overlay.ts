// Shared structure of the Base UI overlays (Tooltip, Popover, Preview Card): the Root renders no
// element, the trigger stays where the consumer placed it, and the content is rendered through a
// Portal at the end of the body (Positioner, then Popup). The composed tree keeps that boundary: the
// trigger and the portal are siblings under the body, so no rule relates the popup to the trigger as
// an ancestor. Placement attributes are the resolved side and align, which Base UI computes at
// runtime; the tree uses the requested placement unless a scenario passes another one.

import type { ElementSpec } from "../code/component-code.ts"
import type { CanonicalAssignment } from "../parity/enumeration.ts"

export interface OverlayPlacement {
  open: boolean
  side: string
  align: string
}

/** The popup's state and placement attributes (Positioner, Popup and Arrow carry the same ones). */
export const overlayAttrs = (p: OverlayPlacement): Record<string, string> => ({ ...(p.open ? { "data-open": "" } : { "data-closed": "" }), "data-side": p.side, "data-align": p.align })

/** The requested placement and open state of an assignment. */
export const placementOf = (a: CanonicalAssignment): OverlayPlacement => ({ open: a.variables.get("state:state.open") === true, side: a.props.get("prop.side")!, align: a.props.get("prop.align")! })

/** body > [trigger, portal > positioner > popup]. */
export function overlayTree(trigger: ElementSpec, positionerClasses: string[], popup: ElementSpec, p: OverlayPlacement): ElementSpec {
  return {
    tag: "body",
    classes: [],
    children: [
      trigger,
      { tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: [{ tag: "div", classes: positionerClasses, attrs: { role: "presentation", ...overlayAttrs(p) }, children: [popup] }] },
    ],
  }
}

/** Every resolved side: a scenario compares the values each one yields with the requested side's. */
export const SIDES = ["top", "bottom", "left", "right", "inline-start", "inline-end"]

/** The open state attributes of a modal's backdrop, viewport and popup. */
export const openAttrs = (open: boolean): Record<string, string> => (open ? { "data-open": "" } : { "data-closed": "" })

/** body > [trigger, portal > (backdrop?, ...layers)]: a modal's content has no positioner. */
export function modalTree(trigger: ElementSpec, layers: ElementSpec[]): ElementSpec {
  return { tag: "body", classes: [], children: [trigger, { tag: "div", classes: [], attrs: { "data-base-ui-portal": "" }, children: layers }] }
}

/** Header (title, description) and footer children of a dialog-like popup, each present or not. */
export interface ModalContent {
  header?: boolean
  title?: boolean
  description?: boolean
  footer?: boolean
}

export function modalContent(slot: string, lists: { header: string[]; title: string[]; description: string[]; footer: string[] }, c: ModalContent, footerChildren: ElementSpec[] = []): ElementSpec[] {
  const heading: ElementSpec[] = [
    ...(c.title ? [{ part: "part.title", tag: "h2", classes: lists.title, attrs: { "data-slot": `${slot}-title` } }] : []),
    ...(c.description ? [{ part: "part.description", tag: "p", classes: lists.description, attrs: { "data-slot": `${slot}-description` } }] : []),
  ]
  return [
    ...(c.header ? [{ part: "part.header", tag: "div", classes: lists.header, attrs: { "data-slot": `${slot}-header` }, children: heading }] : heading),
    ...(c.footer ? [{ part: "part.footer", tag: "div", classes: lists.footer, attrs: { "data-slot": `${slot}-footer` }, children: footerChildren }] : []),
  ]
}

/** The optional content parts of an assignment. */
export const contentOf = (a: CanonicalAssignment): ModalContent => ({ header: a.variables.get("part:part.header") === true, title: a.variables.get("part:part.title") === true, description: a.variables.get("part:part.description") === true, footer: a.variables.get("part:part.footer") === true })

type Layer = Record<string, any>
/** The first descendant layer with this name (depth-first), if any. */
export function findLayer(layer: Layer | undefined, name: string): Layer | undefined {
  for (const c of (layer?.children ?? []) as Layer[]) {
    if (c.name === name) return c
    const deeper = findLayer(c, name)
    if (deeper) return deeper
  }
  return undefined
}

/** The observation with one part's layer replaced (a sample layer for that part's property). */
export const withLayer = <O extends { layers: ReadonlyMap<string, Layer> }>(o: O, part: string, layer: Layer | undefined): O => (layer ? { ...o, layers: new Map(o.layers).set(part, layer) } : o)
