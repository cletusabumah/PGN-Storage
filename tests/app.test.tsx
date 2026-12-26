// @vitest-environment happy-dom
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../src/App'
import { encodeText, formatPgn } from '../src/codec'

configure({ asyncUtilTimeout: 20_000 }) // the usual second is too short for slow machines

let user: UserEvent

beforeEach(() => {
  user = userEvent.setup()
  render(<App />)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

/** The tab that is open. The other one stays in the page, but hidden. */
const panel = () => screen.getByRole('tabpanel')
const text = (content: string | RegExp) => within(panel()).getByText(content)
const field = (name: string) => screen.getByRole<HTMLTextAreaElement>('textbox', { name })
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
const isOff = (name: string) =>
  button(name).disabled || button(name).getAttribute('aria-disabled') === 'true'
const heading = () => screen.getByRole('heading', { level: 2 }).textContent
const boardCaption = () => screen.getByRole('img').getAttribute('aria-label')

const enter = (name: string, value: string) => fireEvent.change(field(name), { target: { value } })

/** Encodes a message and waits for its games. */
async function encode(message: string) {
  const pgn = formatPgn(encodeText(message).games)
  enter('Text', message)
  await waitFor(() => expect(field('PGN').value).toBe(pgn))
}

/** Everything on the page that is highlighted, apart from the board. */
function highlighted() {
  const moves = screen.getByRole('list', { name: 'Moves and their bits' })
  const mapping = screen.getByRole('list', { name: 'Legal moves and their bits' })
  return {
    move: moves.querySelector('[aria-current]')?.getAttribute('aria-label'),
    choice: Array.from(
      mapping.querySelector('[aria-current]')!.children,
      (cell) => cell.textContent,
    ),
    bits: panel().querySelector('mark')?.textContent,
  }
}

/**
 * Leaves only the browser's copy command, as on a page opened over plain HTTP. The command fires a copy
 * event and, unless the page takes over, copies the selected field with \n for every line break.
 */
function blockClipboardApi({ refuseCommand = false } = {}) {
  const clipboard = { text: '' }
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Not allowed'))
  document.execCommand = () => {
    if (refuseCommand) return false
    const field = document.activeElement as HTMLTextAreaElement
    const clipboardData = new DataTransfer()
    const event = new ClipboardEvent('copy', { clipboardData, bubbles: true, cancelable: true })
    const copiesSelection = field.dispatchEvent(event)
    clipboard.text = copiesSelection
      ? field.value.replace(/\r\n?/g, '\n')
      : clipboardData.getData('text/plain')
    return true
  }
  return clipboard
}

describe('encoding', () => {
  it('starts empty, with a hint instead of a sample message', () => {
    expect(field('Text').value).toBe('')
    expect(field('Text').placeholder).toBe('Type here to encode…')
    expect(field('PGN').value).toBe('')
    expect(heading()).toBe('Starting position')
  })

  it('turns text into a PGN as it is typed', async () => {
    await user.clear(field('Text'))
    await user.type(field('Text'), 'A')
    await waitFor(() => expect(field('PGN').value).toBe('[Game "1"]\n1. e4 Nh6 *\n'))
    text('1 byte, 8 bits')
    text('2 plies in 1 game')
    text('Step 1 of 2')
  })

  it('shows the count, the mapping, and the current bits and move at every step', async () => {
    await encode('A')
    expect(heading()).toBe('1. e4')
    expect(boardCaption()).toBe('Chess board after 1. e4')
    text('20 legal moves')
    expect(highlighted()).toEqual({
      move: 'e4, bits 0100',
      choice: ['e2e4', 'e4', '0100'],
      bits: '0100',
    })

    await user.click(button('Forward'))
    expect(heading()).toBe('1... Nh6')
    expect(highlighted()).toEqual({
      move: 'Nh6, bits 0001',
      choice: ['g8h6', 'Nh6', '0001'],
      bits: '0001',
    })
    expect(isOff('Forward')).toBe(true)

    await user.click(button('Back'))
    expect(heading()).toBe('1. e4')
    await user.click(button('Back'))
    expect(heading()).toBe('Starting position')
    expect(isOff('Back')).toBe(true)
  })

  it('shows how 20 opening moves give 16 choices and 4 bits', async () => {
    await encode('A')
    const explanation = text('20 legal moves').parentElement!
    expect(explanation.textContent).toContain(
      '20 legal moves. In descending UCI order, the first 16 carry 4 bits',
    )
    const mapping = within(screen.getByRole('list', { name: 'Legal moves and their bits' }))
    expect(mapping.getAllByRole('listitem')).toHaveLength(20)
    expect(mapping.getAllByText('unused')).toHaveLength(4)
  })

  it('explains forced moves and padding', async () => {
    await encode('bishop')
    await user.click(button('Kxf7, forced'))
    text('1 legal move')
    expect(highlighted()).toEqual({
      move: 'Kxf7, forced',
      choice: ['e8f7', 'Kxf7', 'no bits'],
      bits: undefined,
    })

    await user.click(button('Go to the end'))
    text(/the last 2 bits are zero padding/)
  })

  it('keeps the keyboard focus on a button that reaches either end', async () => {
    await encode('A')
    await user.click(button('Forward'))
    expect(document.activeElement).toBe(button('Forward'))
    await user.click(button('Forward'))
    expect(heading()).toBe('1... Nh6')
  })

  it('steps with the arrow keys, except while a field is being edited', async () => {
    await encode('A')
    await user.click(document.body)
    await user.keyboard('{ArrowRight}')
    expect(heading()).toBe('1... Nh6')
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}')
    expect(heading()).toBe('Starting position')

    await user.click(field('Text'))
    await user.keyboard('{ArrowRight}')
    expect(heading()).toBe('Starting position')
  })

  it('plays through to the end and stops', async () => {
    await encode('A')
    vi.useFakeTimers()
    fireEvent.click(button('Go to the end'))
    fireEvent.click(button('Play')) // at the end, playing starts over
    expect(heading()).toBe('Starting position')
    act(() => vi.advanceTimersByTime(1000))
    expect(heading()).toBe('1. e4')
    act(() => vi.advanceTimersByTime(1000))
    expect(heading()).toBe('1... Nh6')
    button('Play')
  })

  it('moves between games', async () => {
    const message = 'Every message becomes a game of chess. '.repeat(3)
    await encode(message)
    const [firstGame, secondGame] = encodeText(message).games
    expect(screen.getAllByRole('option')).toHaveLength(2)

    await user.selectOptions(screen.getByRole('combobox'), '1')
    expect(heading()).toBe(`1. ${secondGame.plies[0].san}`)

    await user.click(button('Back'))
    expect(heading()).toBe(`79. ${firstGame.plies.at(-1)!.san}`)
    text(/ends the game \(1-0\), so the message goes on in game 2/)
  })

  it('stays on the current move while more text is added after it', async () => {
    await encode('A')
    await user.click(button('Forward'))
    await encode('AB')
    expect(heading()).toBe('1... Nh6')
    await encode('B')
    expect(heading()).toBe('1. e4')
  })

  it('copies the PGN', async () => {
    await encode('A')
    await user.click(button('Copy PGN'))
    await screen.findByRole('button', { name: 'Copied' })
    expect(await navigator.clipboard.readText()).toBe(field('PGN').value)
  })

  it('downloads the PGN', async () => {
    const createObjectURL = vi.spyOn(URL, 'createObjectURL')
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await encode('A')
    await user.click(button('Download PGN'))
    expect(click.mock.contexts[0]).toMatchObject({ download: 'message.pgn' })
    expect(await (createObjectURL.mock.calls[0][0] as Blob).text()).toBe(field('PGN').value)
  })

  it('drops an old error at once, even while the new text is still being encoded', async () => {
    enter('Text', 'half an emoji: \uD83D')
    expect((await screen.findByRole('alert')).textContent).toContain('lone surrogate')

    enter('Text', 'A valid message that takes a while. '.repeat(100))
    screen.getByRole('progressbar') // still busy
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears the text and its games, ready for typing something new', async () => {
    expect(isOff('Clear')).toBe(true)
    await encode('A')
    await user.click(button('Clear'))
    await waitFor(() => expect(field('PGN').value).toBe(''))
    expect(field('Text').value).toBe('')
    expect(heading()).toBe('Starting position')
    expect(isOff('Clear')).toBe(true)

    await user.keyboard('B') // without clicking the field first
    expect(field('Text').value).toBe('B')
  })

  it('marks a count as stale while it still belongs to an earlier text', async () => {
    await encode('A')
    expect(text('1 byte, 8 bits').dataset.stale).toBeUndefined()

    enter('Text', 'A valid message that takes a while. '.repeat(100))
    expect(text('1 byte, 8 bits').dataset.stale).toBe('true')
  })

  it('has nothing to copy, download or replay without a message', async () => {
    enter('Text', '')
    await waitFor(() => expect(field('PGN').value).toBe(''))
    for (const name of ['Copy PGN', 'Download PGN', 'Back', 'Play', 'Forward']) {
      expect(isOff(name)).toBe(true)
    }
    expect(heading()).toBe('Starting position')
  })
})

describe('decoding', () => {
  beforeEach(() => user.click(screen.getByRole('tab', { name: 'Decode' })))

  it('recovers A from 1. e4 Nh6 and replays it', async () => {
    enter('PGN', '1. e4 Nh6')
    await waitFor(() => expect(field('Text').value).toBe('A'))
    expect(highlighted()).toEqual({
      move: 'e4, bits 0100',
      choice: ['e2e4', 'e4', '0100'],
      bits: '0100',
    })
    await user.click(button('Forward'))
    expect(boardCaption()).toBe('Chess board after 1... Nh6')
  })

  it('reads an uploaded file', async () => {
    const message = 'hello 😀🎉♞'
    const file = new File([formatPgn(encodeText(message).games)], 'message.pgn')
    await user.upload(screen.getByLabelText('Upload PGN'), file)
    await waitFor(() => expect(field('Text').value).toBe(message))
  })

  it('copies the text exactly, although fields show every line break as \\n', async () => {
    const message = 'one\r\ntwo\rthree\n'
    enter('PGN', formatPgn(encodeText(message).games))
    await waitFor(() => expect(isOff('Copy text')).toBe(false))
    await user.click(button('Copy text'))
    expect(await navigator.clipboard.readText()).toBe(message)
  })

  it('copies the text exactly even when the browser hides the clipboard', async () => {
    const message = 'one\r\ntwo\rthree\n'
    enter('PGN', formatPgn(encodeText(message).games))
    await waitFor(() => expect(isOff('Copy text')).toBe(false))
    const clipboard = blockClipboardApi()
    await user.click(button('Copy text'))
    await screen.findByRole('button', { name: 'Copied' })
    expect(clipboard.text).toBe(message)
  })

  it('admits it when nothing could be copied', async () => {
    enter('PGN', '1. e4 Nh6')
    await waitFor(() => expect(isOff('Copy text')).toBe(false))
    blockClipboardApi({ refuseCommand: true })
    await user.click(button('Copy text'))
    await screen.findByRole('button', { name: 'Copy failed' })
  })

  it('says what is wrong with a PGN, and recovers once it is fixed', async () => {
    enter('PGN', '1. a3')
    expect((await screen.findByRole('alert')).textContent).toContain('a2a3 is number 20')
    expect(field('Text').value).toBe('')
    expect(isOff('Copy text')).toBe(true)

    enter('PGN', '1. e4 Nh6')
    await waitFor(() => expect(field('Text').value).toBe('A'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears the PGN along with its text or error', async () => {
    enter('PGN', '1. e4 Nh6')
    await waitFor(() => expect(field('Text').value).toBe('A'))
    await user.click(button('Clear'))
    await waitFor(() => expect(field('Text').value).toBe(''))
    expect(field('PGN').value).toBe('')
    expect(document.activeElement).toBe(field('PGN'))

    enter('PGN', '1. a3')
    await screen.findByRole('alert')
    await user.click(button('Clear'))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('does not complain about an empty field', () => {
    expect(field('PGN').value).toBe('')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('tells an empty message from no message', async () => {
    enter('PGN', formatPgn(encodeText('').games))
    await waitFor(() => expect(field('Text').placeholder).toBe('These games hold an empty message'))
    text('0 bytes, 0 bits')
  })
})

it('keeps the work on each tab while the other one is open', async () => {
  await encode('two tabs')
  await user.click(button('Copy PGN'))
  await user.click(screen.getByRole('tab', { name: 'Decode' }))
  await user.click(field('PGN'))
  await user.paste()
  await waitFor(() => expect(field('Text').value).toBe('two tabs'))

  await user.click(screen.getByRole('tab', { name: 'Encode' }))
  expect(field('Text').value).toBe('two tabs')
  await user.keyboard('{ArrowRight}') // the arrow keys also switch tabs
  expect(screen.getByRole('tab', { name: 'Decode' }).getAttribute('aria-selected')).toBe('true')
})

it('switches to dark mode and back, and remembers the choice', async () => {
  const toggle = screen.getByRole('switch', { name: 'Dark mode' })
  expect(toggle.getAttribute('aria-checked')).toBe('false')

  await user.click(toggle)
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('pgn-storage-theme')).toBe('dark')
  expect(toggle.getAttribute('aria-checked')).toBe('true')

  await user.click(toggle)
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('pgn-storage-theme')).toBe('light')
})
