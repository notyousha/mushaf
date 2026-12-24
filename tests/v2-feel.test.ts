import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hapticsOn, setHaptics } from '../src/native/shell'
import { installFeel } from '../src/v2/feel'

const vibrate = vi.fn()
let off = () => {}
let now = 1000

beforeEach(() => {
  vibrate.mockClear()
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
  vi.spyOn(performance, 'now').mockImplementation(() => (now += 100))
  off = installFeel()
})
afterEach(() => {
  off()
  setHaptics(true)
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const slider = (max: number) => {
  document.body.innerHTML = `<input type="range" min="0" max="${max}">`
  document.querySelector('input')!.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('the feel of the app', () => {
  it('ticks for each year of the Taraweeh slider, not for each second of a recording', () => {
    slider(40)
    expect(vibrate).toHaveBeenCalledTimes(1)
    slider(3600)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('ticks for a button, not for the page', () => {
    document.body.innerHTML = '<p>words</p><button><i>go</i></button>'
    document.querySelector('p')!.click()
    expect(vibrate).not.toHaveBeenCalled()
    document.querySelector('i')!.click()
    expect(vibrate).toHaveBeenCalledTimes(1)
  })

  it('on iPhone, leaves the tap that opens a menu alone', () => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true })
    Object.defineProperty(window, 'ontouchstart', { value: null, configurable: true })
    document.body.innerHTML = '<select><option>one</option></select><button>go</button>'
    document.querySelector('select')!.click()
    expect(document.querySelector('[data-tick]')).toBeNull()
    document.querySelector('button')!.click()
    expect(document.querySelector('[data-tick]')).not.toBeNull()
    delete (window as { ontouchstart?: unknown }).ontouchstart
  })

  it('is silent once turned off', () => {
    setHaptics(false)
    expect(hapticsOn()).toBe(false)
    slider(40)
    expect(vibrate).not.toHaveBeenCalled()
  })

  it('does not blur a fast drag into one long buzz', () => {
    vi.spyOn(performance, 'now').mockReturnValue(now + 500)
    slider(40)
    slider(40)
    expect(vibrate).toHaveBeenCalledTimes(1)
  })
})
