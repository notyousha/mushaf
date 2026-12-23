/**
 * An on or off switch. The control under the finger is a real `switch` checkbox: a tap on one is the only thing in
 * Safari that plays the iPhone's own tick (scripts lost it in iOS 26.5). The track and knob are ours.
 */
export const Switch = ({ on, set, ...name }: { on: boolean; set: (on: boolean) => void; 'aria-label'?: string; 'aria-labelledby'?: string }) => (
  <span className="rd-switch" data-on={on || undefined}>
    <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} {...{ switch: '' }} {...name} />
  </span>
)
