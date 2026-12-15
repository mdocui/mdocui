import type { UseRendererReturn } from '@mdocui/react'
import type { MdocUIElement } from '@mdocui/web-components'
import type { RendererSink } from '../../src'

export const fromHook = (r: UseRendererReturn): RendererSink => r
export const fromElement = (el: MdocUIElement): RendererSink => el
