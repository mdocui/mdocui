import type { StreamingParser } from '@mdocui/core'

const TICK_MS = 60
const CHUNK_SIZES = [1, 2, 4, 8, 16]
const DEFAULT_SIZE = '4'
const SAMPLES: Record<string, string> = {
	'Split delimiters':
		'{% callout type="info" %}\nStep through both delimiters one character at a time.\n{% /callout %}\n{% button action="continue" label="Continue" /%}',
	'Open body':
		'{% callout type="info" %}\nThis body is still open. The final flush reports an unclosed tag.',
}

/** Controls that play a finished reply, or a sample, through a parser of their own. */
export class Replay {
	readonly el = document.createElement('fieldset')
	/** The parser as of the current position, or null while the panel shows the live reply. */
	parser: StreamingParser | null = null
	private reply = ''
	private chars: string[] = []
	private position = 0
	private timer: ReturnType<typeof setInterval> | undefined
	private source = select('Replay', ['This reply', ...Object.keys(SAMPLES)])
	private size = select('Chunk size', CHUNK_SIZES.map(String))
	private playButton = button('Play', () => (this.timer ? this.pause() : this.play()))
	private seek = document.createElement('input')
	private progress = document.createElement('span')

	constructor(
		private createParser: () => StreamingParser,
		private onChange: () => void,
	) {
		this.el.setAttribute('aria-label', 'Replay')
		this.size.value = DEFAULT_SIZE
		this.seek.type = 'range'
		this.seek.setAttribute('aria-label', 'Position')
		this.source.addEventListener('change', () => {
			const sample = SAMPLES[this.source.value]
			this.size.value = sample ? '1' : DEFAULT_SIZE
			this.chars = [...(sample ?? this.reply)]
			this.restart()
		})
		this.size.addEventListener('change', () => this.restart())
		this.seek.addEventListener('input', () => {
			this.pause()
			this.go(this.seek.valueAsNumber)
		})
		this.el.append(
			labelled(this.source),
			this.playButton,
			button('Step', () => {
				this.pause()
				this.go(this.parser ? this.position + 1 : 1)
			}),
			button('Restart', () => this.restart()),
			labelled(this.size),
			this.seek,
			this.progress,
		)
		this.update()
	}

	get status(): 'idle' | 'streaming' | 'done' {
		if (this.position === 0) return 'idle'
		return this.position < this.total ? 'streaming' : 'done'
	}

	/** Leave the replay and lock the controls: a live reply is arriving. */
	lock(): void {
		if (this.el.disabled) return
		this.load('')
		this.el.disabled = true
	}

	/** Leave the replay and offer this finished reply. */
	load(reply: string): void {
		this.pause()
		this.parser = null
		// A sample's chunk size of 1 would make a long reply take minutes
		if (this.source.value in SAMPLES) this.size.value = DEFAULT_SIZE
		this.source.value = 'This reply'
		this.el.disabled = false
		this.reply = reply
		this.chars = [...reply]
		this.position = this.total
		this.update()
	}

	pause(): void {
		clearInterval(this.timer)
		this.timer = undefined
		this.playButton.textContent = 'Play'
	}

	private get total(): number {
		return Math.ceil(this.chars.length / Number(this.size.value))
	}

	private play(): void {
		if (this.total === 0) return
		if (!this.parser || this.position === this.total) this.go(0)
		this.playButton.textContent = 'Pause'
		this.timer = setInterval(() => {
			this.go(this.position + 1)
			if (this.position === this.total) this.pause()
		}, TICK_MS)
	}

	private restart(): void {
		this.pause()
		this.go(0)
	}

	/** Forward writes only the new chunks. Back needs a fresh parser. */
	private go(position: number): void {
		const target = Math.min(position, this.total)
		if (!this.parser || target < this.position) {
			this.parser = this.createParser()
			this.position = 0
		}
		if (target > this.position) {
			const size = Number(this.size.value)
			for (; this.position < target; this.position++) {
				const start = this.position * size
				this.parser.write(this.chars.slice(start, start + size).join(''))
			}
			if (this.position === this.total) this.parser.flush()
		}
		this.update()
		this.onChange()
	}

	private update(): void {
		const progress = `${this.position} / ${this.total} chunks`
		this.seek.max = String(this.total)
		this.seek.value = String(this.position)
		this.seek.setAttribute('aria-valuetext', progress)
		this.progress.textContent = progress
	}
}

function button(text: string, onClick: () => void): HTMLButtonElement {
	const el = document.createElement('button')
	el.type = 'button'
	el.textContent = text
	el.addEventListener('click', onClick)
	return el
}

function select(name: string, options: string[]): HTMLSelectElement {
	const el = document.createElement('select')
	el.name = name
	el.append(...options.map((option) => new Option(option)))
	return el
}

function labelled(control: HTMLSelectElement): HTMLLabelElement {
	const el = document.createElement('label')
	el.append(`${control.name} `, control)
	return el
}
